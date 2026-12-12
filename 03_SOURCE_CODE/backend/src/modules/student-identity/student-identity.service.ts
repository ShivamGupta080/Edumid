import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { CardsService } from '../cards/cards.service';
import { buildIdCardPdf, buildIdCardBatchPdf, buildIdCardClassesPdf, IdCardBatchCard } from './id-card.pdf';
import { CardTokenKind, mintCardToken, mintIdentityToken, tokenHash, verifyCardToken } from './card-token';

/** UUID format guard — a garbage id must 404, never raise a PG invalid-uuid 500. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(s: string | undefined | null): boolean {
  return !!s && UUID_RE.test(s);
}

/**
 * M-release — Student identity (PRS §15.3 "Student ID" + §15.4). Read-only.
 *
 *  GET /api/student/id-card        render-ready digital ID (auth: student/Principal)
 *  GET /api/student/id-card/pdf    watermarked "Digital Copy" PDF
 *  GET /api/student/vcard          .vcf download (institution + helpline + ID)
 *  GET /api/verify-card/:token     PUBLIC, read-only QR/share verification
 *
 * PII rules (C28 / §15.4): server-side DTO projections withhold parent phone,
 * address and DOB. The PUBLIC verification endpoint returns only the approved
 * public fields (enrolment status, name, admission number, photo, class /
 * academic year) — never DOB or parent contact. vCard includes the institution
 * contact + emergency helpline + essential student identification, and does NOT
 * include parent phone (flagged for privacy review in §15.4).
 */
@Injectable()
export class StudentIdentityService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly cards: CardsService,
  ) {}

  /** Resolve the student a caller may view, strictly within their own client. */
  private async resolveStudentId(user: AuthedUser, requested?: string): Promise<string | null> {
    if (!user?.client) return null;
    const cid = user.client;
    if (requested) {
      // A non-student (Principal/teacher/staff) may view any student in their school.
      if (user.role === 'student') return null; // a student cannot view another student
      if (!isUuid(requested)) return null; // garbage id → 404, never a PG 500
      const r = await this.pool.query(
        `SELECT id FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
        [requested, cid],
      );
      return r.rows[0]?.id ?? null;
    }
    // No id requested: a student resolves to their OWN record (user id = student id).
    if (user.role === 'student') {
      const r = await this.pool.query(
        `SELECT id FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
        [user.sub, cid],
      );
      return r.rows[0]?.id ?? null;
    }
    return null;
  }

  private async clientName(clientId: string): Promise<string> {
    const r = await this.pool.query(`SELECT name FROM clients WHERE id = $1`, [clientId]);
    return r.rows[0]?.name ?? 'Institution';
  }

  /** GET /api/student/id-card */
  async getIdCard(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const bundle = await this.cards.getCardBundle(user.client!, studentId);
    if (!bundle) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const token = mintCardToken(studentId, user.client!);
    return {
      data: {
        ...bundle,
        // Time-limited, HMAC-signed verification link payload (§15.4 share).
        verification_token: token,
        verify_url: `/api/verify-card/${token}`,
      },
    };
  }

  /** GET /api/student/id-card/pdf — watermarked digital copy. */
  async getIdCardPdf(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const bundle = await this.cards.getCardBundle(user.client!, studentId);
    if (!bundle) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const institution = await this.clientName(user.client!);
    const card = bundle.card as { fields: Array<{ key: string; text: string }> };
    const byKey = Object.fromEntries(card.fields.map((f) => [f.key, f.text]));
    const pdf = buildIdCardPdf({
      institution,
      name: bundle.student.full_name,
      admissionNo: bundle.student.admission_no ?? '',
      classLabel: byKey['class'] ?? '',
      validTill: byKey['valid_till'] ?? '',
    });
    return { pdf, filename: `id-card-${bundle.student.admission_no ?? studentId}.pdf` };
  }

  /** Principal / school-lead roles allowed to download any class ID cards. */
  private isPrincipal(user: AuthedUser): boolean {
    const roles = new Set(['school_admin', 'super_principal', 'vice_principal']);
    return !!user && roles.has(user.role);
  }

  /** The class row (name + project) if it belongs to the caller's school. */
  private async classInSchool(clientId: string, classId: string) {
    if (!isUuid(classId)) return null; // garbage id → 404, never a PG 500
    const r = await this.pool.query(
      `SELECT c.id, c.name FROM classes c
         JOIN projects p ON p.id = c.project_id
        WHERE c.id = $1 AND p.client_id = $2 AND c.deleted_at IS NULL`,
      [classId, clientId],
    );
    return r.rows[0] ?? null;
  }

  /**
   * The SELECTED design for a class's project: its latest design instance's
   * template_version design_json (the design the principal picked), else null.
   */
  private async selectedClassDesign(clientId: string, classId: string): Promise<any | null> {
    const r = await this.pool.query(
      `SELECT tv.design_json
         FROM classes c
         JOIN projects p ON p.id = c.project_id
         JOIN project_design_instances pdi ON pdi.project_id = p.id
         JOIN template_versions tv ON tv.id = pdi.template_version_id
        WHERE c.id = $1 AND p.client_id = $2 AND c.deleted_at IS NULL
        ORDER BY pdi.created_at DESC
        LIMIT 1`,
      [classId, clientId],
    );
    return r.rows[0]?.design_json ?? null;
  }

  /** The school's default student_id template design (fallback when no design is selected). */
  private async defaultTemplateDesign(clientId: string): Promise<any | null> {
    const r = await this.pool.query(
      `SELECT tv.design_json
         FROM templates t JOIN template_versions tv ON tv.template_id = t.id
        WHERE t.client_id = $1 AND t.product_kind = 'student_id'
        ORDER BY t.created_at DESC, tv.version DESC
        LIMIT 1`,
      [clientId],
    );
    return r.rows[0]?.design_json ?? null;
  }

  /**
   * Build the proof-reading card list for one class (active students, ordered
   * by roll). Cards are composed from the given design (selected design or the
   * school default). Returns { className, cards }.
   */
  private async buildClassCards(
    clientId: string,
    classId: string,
    className: string,
    design: any | null,
  ): Promise<{ className: string; cards: IdCardBatchCard[] }> {
    const st = await this.pool.query(
      `SELECT id, admission_no, roll_no, full_name FROM students
        WHERE class_id = $1 AND client_id = $2 AND deleted_at IS NULL AND status = 'active'
        ORDER BY roll_no NULLS LAST, full_name`,
      [classId, clientId],
    );
    const cards: IdCardBatchCard[] = [];
    for (const s of st.rows) {
      const bundle = design
        ? await this.cards.getCardBundleWithDesign(clientId, s.id, design)
        : await this.cards.getCardBundle(clientId, s.id);
      if (!bundle) continue;
      const card = bundle.card as { fields: Array<{ key: string; text: string }> };
      const byKey = Object.fromEntries((card.fields ?? []).map((f) => [f.key, f.text]));
      cards.push({
        name: bundle.student.full_name ?? '',
        admissionNo: bundle.student.admission_no ?? '',
        classLabel: byKey['class'] ?? '',
        rollNo: bundle.student.roll_no != null ? String(bundle.student.roll_no) : '',
        validTill: byKey['valid_till'] ?? '',
      });
    }
    return { className, cards };
  }

  /**
   * GET /api/id-cards/class-pdf?class_id= — proof-reading PDF of ONE class.
   * Teacher: only their own assigned class (user_classes). Principal: any class.
   */
  async getClassIdCardPdf(user: AuthedUser, classId: string) {
    if (!user?.client) throw new ForbiddenException({ code: 'SCOPE', message: 'School scope required' });
    const cls = await this.classInSchool(user.client, classId);
    if (!cls) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });
    if (!this.isPrincipal(user)) {
      if (user.role !== 'teacher') {
        throw new ForbiddenException({ code: 'ROLE', message: 'Only a teacher or principal may download a class ID-card PDF' });
      }
      const owned = await this.pool.query(
        `SELECT 1 FROM user_classes WHERE user_id = $1 AND class_id = $2`,
        [user.sub, classId],
      );
      if (owned.rowCount !== 1) {
        throw new ForbiddenException({ code: 'NOT_ASSIGNED', message: 'This class is not assigned to you' });
      }
    }
    const design = (await this.selectedClassDesign(user.client, classId)) ?? (await this.defaultTemplateDesign(user.client));
    const section = await this.buildClassCards(user.client, classId, cls.name, design);
    const institution = await this.clientName(user.client);
    const pdf = buildIdCardBatchPdf({ institution, className: section.className, cards: section.cards });
    const slug = (section.className || 'class').replace(/[^A-Za-z0-9]+/g, '_');
    return { pdf, filename: `id-cards-${slug}.pdf` };
  }

  /**
   * GET /api/id-cards/classes-pdf — proof-reading PDF of ALL classes, class-wise.
   * Principal only. Each class's cards start on a fresh page with its header.
   */
  async getAllClassesIdCardPdf(user: AuthedUser) {
    if (!user?.client) throw new ForbiddenException({ code: 'SCOPE', message: 'School scope required' });
    if (!this.isPrincipal(user)) {
      throw new ForbiddenException({ code: 'ROLE', message: 'Only a principal may download all-class ID-card PDFs' });
    }
    const classes = await this.pool.query(
      `SELECT c.id, c.name FROM classes c
         JOIN projects p ON p.id = c.project_id
        WHERE p.client_id = $1 AND c.deleted_at IS NULL
        ORDER BY c.name`,
      [user.client],
    );
    const defaultDesign = await this.defaultTemplateDesign(user.client);
    const sections: Array<{ className: string; cards: IdCardBatchCard[] }> = [];
    for (const c of classes.rows) {
      const design = (await this.selectedClassDesign(user.client, c.id)) ?? defaultDesign;
      const sec = await this.buildClassCards(user.client, c.id, c.name, design);
      if (sec.cards.length) sections.push(sec);
    }
    const institution = await this.clientName(user.client);
    const pdf = buildIdCardClassesPdf({ institution, sections });
    return { pdf, filename: 'id-cards-all-classes.pdf' };
  }

  /**
   * GET /api/parent/wards — the signed-in PARENT's wards, resolved by phone:
   * students in the parent's own school whose `custom_fields.parent_phone`
   * matches the parent user's phone. Parent role only (403 otherwise). Real
   * student ids make the ward ID-card PDF download work end-to-end.
   */
  async getParentWards(user: AuthedUser) {
    if (!user?.client) throw new ForbiddenException({ code: 'SCOPE', message: 'School scope required' });
    if (user.role !== 'parent') {
      throw new ForbiddenException({ code: 'ROLE', message: 'Parent role required' });
    }
    const u = await this.pool.query(`SELECT phone FROM users WHERE id = $1`, [user.sub]);
    const phone = (u.rows[0]?.phone ?? '') as string;
    if (!phone) return { data: { wards: [] } };
    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.roll_no, s.full_name, s.status,
              c.name AS class_name, s.class_id
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE s.client_id = $1 AND s.deleted_at IS NULL
          AND s.custom_fields->>'parent_phone' = $2
        ORDER BY s.full_name`,
      [user.client, phone],
    );
    return {
      data: {
        wards: r.rows.map((w) => ({
          id: w.id,
          admission_no: w.admission_no,
          roll_no: w.roll_no,
          full_name: w.full_name,
          status: w.status,
          class_name: w.class_name,
          class_id: w.class_id,
        })),
      },
    };
  }

  /** GET /api/student/vcard — .vcf (C28: no parent phone/address/DOB). */
  async getVcard(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const s = await this.pool.query(
      `SELECT id, admission_no, roll_no, full_name, profile, custom_fields
       FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [studentId, user.client!],
    );
    if (!s.rows.length) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const st = s.rows[0];
    const institution = await this.clientName(user.client!);
    const profile = (st.profile ?? {}) as Record<string, any>;
    const classLabel = profile.class_name ?? profile.grade ?? '';
    // Deliberately NO parent phone / address / DOB here (C28, §15.4 privacy review).
    const vcard = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N:${st.full_name ?? ''};;;;`,
      `FN:${st.full_name ?? ''}`,
      `ORG:${institution}`,
      `TITLE:Student`,
      `X-ADMISSION-NO:${st.admission_no ?? ''}`,
      `X-ROLL-NO:${st.roll_no ?? ''}`,
      `X-CLASS:${classLabel}`,
      `NOTE:Institution:${institution}`,
      'X-EMERGENCY-HELPLINE:+91-1800-000-000',
      'END:VCARD',
    ].join('\r\n');
    return { vcard, filename: `${(st.full_name ?? 'student').replace(/[^A-Za-z0-9]+/g, '_')}.vcf` };
  }

  /**
   * GET /api/verify-card/:token — PUBLIC, read-only. Returns ONLY the approved
   * public projection (no DOB, no parent contact — C28/§15.4). Invalid or
   * expired token → null (controller maps to 401).
   */
  async verifyCard(token: string) {
    const payload = verifyCardToken(token);
    if (!payload) return null;
    if (await this.isTokenRevoked(token)) return null;
    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.full_name, s.status, s.profile, s.custom_fields,
              c.name AS client_name, pa.processed_url AS photo_url, pa.original_url AS photo_orig
         FROM students s
         JOIN clients c ON c.id = s.client_id
         LEFT JOIN photo_assets pa ON pa.match_key = s.id::text AND pa.review_status = 'approved'
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY pa.created_at DESC NULLS LAST
        LIMIT 1`,
      [payload.sid, payload.cid],
    );
    const st = r.rows[0];
    if (!st) return null;
    const profile = (st.profile ?? {}) as Record<string, any>;
    return {
      valid: true,
      data: {
        // Public fields only (PRS §15.4: "the exact public fields need privacy
        // approval" — we expose the minimum: status, name, admission, photo, class).
        name: st.full_name,
        admission_no: st.admission_no,
        enrolment_status: st.status,
        class: profile.class_name ?? profile.grade ?? null,
        academic_year: profile.academic_year ?? profile.year ?? null,
        institution: st.client_name,
        photo_url: st.photo_url ?? st.photo_orig ?? null,
      },
    };
  }

  /**
   * GET /api/identity/vcard/:token — PUBLIC, read-only V-card for a scanned QR.
   * Verifies the HMAC token, resolves the person (student or staff), and returns
   * the form-settings-allowed fields (the same set the printed card carries) +
   * school branding. Invalid/expired token → null (controller maps to 401).
   */
  async getPublicVcard(token: string): Promise<Record<string, unknown> | null> {
    const payload = verifyCardToken(token);
    if (!payload) return null;
    if (await this.isTokenRevoked(token)) return null;
    const kind = payload.kind ?? 'student';
    return kind === 'staff'
      ? this.getStaffVcard(payload.sid, payload.cid, token)
      : this.getStudentVcard(payload.sid, payload.cid, token);
  }

  /** GET /api/identity/vcard/:token (Accept: text/html) — a self-contained
   *  visual page that renders the digital V-card for a browser. The card is
   *  built server-side from the SAME live data as the JSON endpoint, styled
   *  with the school's selected V-card design (vcard_profile). No external
   *  assets/fonts — offline-safe. */
  async publicVcardPage(token: string): Promise<string> {
    const result = await this.getPublicVcard(token);
    if (!result) {
      return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>V-Card · Invalid link</title></head>
<body style="margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#f3f4f6;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px">
<div style="max-width:420px;width:100%;background:#fff;border-radius:20px;box-shadow:0 10px 40px rgba(0,0,0,.08);padding:40px 28px;text-align:center">
<div style="font-size:44px">🔗</div>
<h1 style="font-size:20px;margin:12px 0 8px;color:#111827">Link invalid or expired</h1>
<p style="color:#6b7280;font-size:14px;line-height:1.6;margin:0">This digital V-card link is no longer valid. Ask the school for a fresh link, or scan the card's QR again.</p>
</div></body></html>`;
    }
    const d = (result as any)?.data ?? result;
    const person = (d.person ?? {}) as Record<string, unknown>;
    const school = (d.school ?? {}) as Record<string, unknown>;
    const fields = (d.fields ?? []) as Array<{ key: string; text: string }>;
    const kind = (d.kind as string) ?? 'student';
    const verificationUrl = (d.verification_url as string) ?? '';
    const name = String(person.name ?? '');
    const role = String(person.role ?? (kind === 'student' ? 'Student' : 'Staff'));
    const sub = kind === 'student'
      ? String(person.admission_no ?? '') || `Roll ${String(person.roll_no ?? '')}`
      : String(person.staff_id ?? '') || String(person.email ?? '');
    const logo = String(school.logo_url ?? '');
    const schoolName = String(school.name ?? 'Institution');
    const photo = String(person.photo_url ?? '');

    // Design theme (school's vcard_profile) — defensively extracted.
    let profile: Record<string, unknown> = {};
    try {
      const p = (school as any)?.profile;
      profile = typeof p === 'string' ? JSON.parse(p) : (p ?? {});
    } catch { profile = {}; }
    const theme = (profile.theme ?? profile) as Record<string, unknown>;
    const primary = String(theme?.primary ?? profile.brandColor ?? school.primary_color ?? '#4F5BFF');
    const accent = /^#?[0-9a-fA-F]{6}$/.test(primary.trim())
      ? `#${primary.trim().replace(/^#/, '')}` : '#4F5BFF';
    const hero = String(profile.hero ?? '');
    const tagline = String(profile.tagline ?? '');
    const about = String(profile.about ?? '');
    // Full-form V-card fields (logoData/principalSign/social/gallery/fee/…) the
    // school admin filled in the V-Card setup — rendered so the public card page
    // shows exactly what the school configured.
    const logoData = String(profile.logoData ?? '');
    const sign = String(profile.principalSign ?? '');
    const socialArr = Array.isArray(profile.social) ? profile.social : [];
    const galleryArr = Array.isArray(profile.gallery) ? profile.gallery : [];
    const youtubeUrl = String(profile.youtube ?? '');
    const heroVideo = String(profile.heroVideo ?? '');
    const feeQr = String(profile.feeQr ?? '');
    const upiId = String(profile.upiId ?? '');
    const feeAmount = String(profile.feeAmount ?? '');
    const paymentLink = String(profile.paymentLink ?? '');

    const socialHtml = socialArr
      .map((s: unknown) => {
        const row = Array.isArray(s) ? s : [];
        const label = String(row[1] ?? '');
        const href = String(row[2] ?? '');
        if (!href) return '';
        const icon = String(row[0] ?? '');
        const glyph = icon === 'yt' ? '▶' : icon === 'ig' ? '◉' : icon === 'fb' ? 'f' : icon === 'wa' ? '✆' : icon === 'web' ? '🌐' : '↗';
        return `<a href="${this.esc(href)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;background:${accent}14;color:${accent};border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;text-decoration:none">${glyph} ${this.esc(label || icon)}</a>`;
      })
      .join('');

    const mediaHtml = (youtubeUrl || heroVideo)
      ? `<div style="margin:14px 0;padding:12px;border:1px dashed ${accent}44;border-radius:12px;font-size:13px;color:#4b5563">${heroVideo ? `🎬 Hero video: <a href="${this.esc(heroVideo)}" target="_blank" rel="noopener" style="color:${accent};font-weight:700">watch</a>` : ''}${heroVideo && youtubeUrl ? ' · ' : ''}${youtubeUrl ? `📺 YouTube: <a href="${this.esc(youtubeUrl)}" target="_blank" rel="noopener" style="color:${accent};font-weight:700">channel</a>` : ''}</div>`
      : '';

    const galleryHtml = galleryArr.length
      ? `<div style="margin:6px 0 2px"><div style="font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px">School gallery</div><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px">${galleryArr
          .map((g: unknown) => {
            const row = Array.isArray(g) ? g : [];
            const icon = String(row[0] ?? '');
            const title = String(row[1] ?? '');
            const desc = String(row[2] ?? '');
            return `<div style="background:#f9fafb;border-radius:12px;padding:10px"><div style="font-size:22px">${icon || '🏫'}</div><div style="font-size:13px;font-weight:700;color:#111827;margin-top:4px">${this.esc(title)}</div>${desc ? `<div style="font-size:11px;color:#6b7280">${this.esc(desc)}</div>` : ''}</div>`;
          })
          .join('')}</div></div>`
      : '';

    const feeHtml = (feeQr || upiId || feeAmount || paymentLink)
      ? `<div style="margin:14px 0;padding:14px;background:${accent}0d;border:1px solid ${accent}22;border-radius:14px"><div style="font-size:12px;color:${accent};font-weight:800;text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px">Fee info</div><div style="display:flex;gap:14px;align-items:center">${feeQr ? `<img src="${this.esc(feeQr)}" alt="fee QR" style="width:84px;height:84px;border-radius:10px;background:#fff;padding:4px;border:1px solid #e5e7eb">` : ''}<div style="font-size:13px;color:#374151;line-height:1.7">${upiId ? `<div>UPI: <b>${this.esc(upiId)}</b></div>` : ''}${feeAmount ? `<div>Fee: <b>₹${this.esc(feeAmount)}</b></div>` : ''}${paymentLink ? `<a href="${this.esc(paymentLink)}" target="_blank" rel="noopener" style="color:${accent};font-weight:700;text-decoration:none">Pay online →</a>` : ''}</div></div></div>`
      : '';

    const signHtml = sign
      ? `<div style="margin-top:16px;text-align:right"><img src="${this.esc(sign)}" alt="signature" style="height:56px;opacity:.85"><div style="font-size:11px;color:#9ca3af;margin-top:2px">Principal signature</div></div>`
      : '';

    const fieldRows = fields
      .filter((f) => f?.text)
      .map((f) => `<tr><td style="padding:6px 0;color:#6b7280;font-size:12px;text-transform:uppercase;letter-spacing:.04em">${this.esc(f.key.replace(/_/g, ' '))}</td><td style="padding:6px 0 6px 16px;font-size:15px;font-weight:600;color:#111827">${this.esc(f.text)}</td></tr>`)
      .join('');

    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${this.esc(schoolName)} · Digital V-Card</title></head>
<body style="margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#f3f4f6;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px">
<div style="max-width:520px;width:100%;background:#fff;border-radius:24px;box-shadow:0 16px 50px rgba(0,0,0,.10);overflow:hidden">
  <div style="background:linear-gradient(135deg,${accent},${accent}cc);padding:28px 24px;color:#fff">
    <div style="display:flex;align-items:center;gap:14px">
      ${(logo || logoData) ? `<img src="${this.esc(logo || logoData)}" alt="" style="width:52px;height:52px;border-radius:14px;background:rgba(255,255,255,.2);object-fit:cover;padding:4px">` : `<div style="width:52px;height:52px;border-radius:14px;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;font-size:24px">🏫</div>`}
      <div>
        <div style="font-size:13px;opacity:.85">${this.esc(schoolName)}</div>
        <div style="font-size:22px;font-weight:800;letter-spacing:-.01em">${this.esc(name || '—')}</div>
      </div>
    </div>
    ${hero ? `<div style="margin-top:16px;font-size:14px;opacity:.92;line-height:1.5">${this.esc(hero)}</div>` : ''}
    <div style="margin-top:14px;display:inline-block;background:rgba(255,255,255,.18);border-radius:999px;padding:5px 14px;font-size:12px;font-weight:700;letter-spacing:.05em;text-transform:uppercase">${this.esc(role)}</div>
    ${sub ? `<div style="margin-top:8px;font-size:13px;opacity:.92">${this.esc(sub)}</div>` : ''}
  </div>
  <div style="padding:22px 24px 24px">
    ${photo ? `<div style="text-align:center;margin-bottom:14px"><img src="${this.esc(photo)}" alt="photo" style="width:88px;height:88px;border-radius:50%;object-fit:cover;border:3px solid ${accent}22"></div>` : ''}
    ${tagline ? `<div style="font-size:14px;color:#4b5563;text-align:center;margin-bottom:12px">${this.esc(tagline)}</div>` : ''}
    ${about ? `<p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 12px">${this.esc(about)}</p>` : ''}
    ${socialHtml ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px">${socialHtml}</div>` : ''}
    ${mediaHtml}
    ${fieldRows ? `<table style="width:100%;border-collapse:collapse">${fieldRows}</table>` : ''}
    ${galleryHtml}
    ${feeHtml}
    ${verificationUrl ? `<a href="${this.esc(verificationUrl)}" style="display:block;text-align:center;margin-top:18px;background:${accent};color:#fff;text-decoration:none;border-radius:12px;padding:12px;font-weight:700;font-size:14px">Verify this card · Scan QR</a>` : ''}
    ${signHtml}
    <div style="margin-top:14px;text-align:center;font-size:12px;color:#9ca3af">Signed digital identity · link is expiring & time-limited</div>
  </div>
</div>
</body></html>`;
  }

  /** HTML-escape a value for safe interpolation into a public page. */
  private esc(v: string): string {
    return String(v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /** POST /api/identity/vcard/:token/revoke — blacklist a printed card's QR token.
   *  The caller must belong to the token's client (school) so a school can only
   *  revoke its own cards. Idempotent: revoking an already-revoked token is a no-op.
   *  Returns false when the token is invalid/expired OR belongs to another client. */
  async revokeCardToken(user: AuthedUser, token: string): Promise<boolean> {
    const payload = verifyCardToken(token);
    if (!payload) return false;
    if (user.client !== payload.cid) return false;
    await this.pool.query(
      `INSERT INTO card_token_revocations (token_hash, sid, cid, reason)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (token_hash) DO NOTHING`,
      [tokenHash(token), payload.sid, payload.cid, 'explicit revoke'],
    );
    return true;
  }

  /** True when the token is blacklisted (lost/compromised printed card). */
  private async isTokenRevoked(token: string): Promise<boolean> {
    const r = await this.pool.query(
      `SELECT 1 FROM card_token_revocations WHERE token_hash = $1`,
      [tokenHash(token)],
    );
    return r.rowCount === 1;
  }

  /** Student V-card: the render-ready card bundle (form-settings-allowed fields). */
  private async getStudentVcard(studentId: string, clientId: string, token: string): Promise<Record<string, unknown> | null> {
    // Status gate: an inactive/left student's printed card stops working (revocation).
    const st = await this.pool.query(
      `SELECT 1 FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL AND status = 'active'`,
      [studentId, clientId],
    );
    if (st.rowCount !== 1) return null;
    const bundle = await this.cards.getCardBundle(clientId, studentId);
    if (!bundle) return null;
    return {
      data: {
        kind: 'student',
        person: {
          id: bundle.student.id,
          name: bundle.student.full_name,
          admission_no: bundle.student.admission_no,
          roll_no: bundle.student.roll_no,
          photo_url: bundle.photo_url,
        },
        // Same fields as the printed card (template design's field set = form-settings allowed).
        fields: (bundle.card?.fields ?? []).map((f: { key: string; text: string }) => ({ key: f.key, text: f.text })),
        card_meta: {
          width: bundle.card?.width ?? 1050,
          height: bundle.card?.height ?? 675,
          background: bundle.card?.background ?? null,
          photo: bundle.card?.photo ?? null,
        },
        template: bundle.template,
        school: await this.schoolBranding(clientId),
        verification_url: `/api/v1/verify-card/${token}`,
      },
    };
  }

  /** Staff/teacher V-card: identification projection (role/designation + photo). */
  private async getStaffVcard(userId: string, clientId: string, token: string): Promise<Record<string, unknown> | null> {
    const u = await this.pool.query(
      `SELECT u.id, u.full_name, u.email, u.status,
              (SELECT r.key FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                WHERE ur.user_id = u.id LIMIT 1) AS role_key
         FROM users u
        WHERE u.id = $1 AND u.client_id = $2 AND u.status = 'active'`,
      [userId, clientId],
    );
    const row = u.rows[0];
    if (!row) return null;
    return {
      data: {
        kind: 'staff',
        person: {
          id: row.id,
          name: row.full_name,
          role: row.role_key ?? null,
          staff_id: row.id,
          photo_url: null,
          email: row.email,
        },
        fields: [
          { key: 'name', text: row.full_name ?? '' },
          { key: 'role', text: row.role_key ?? '' },
          { key: 'staff_id', text: row.id },
        ],
        school: await this.schoolBranding(clientId),
        verification_url: `/api/v1/identity/vcard/${token}`,
      },
    };
  }

  /**
   * GET /api/identity/my-vcard — the CALLER's own digital V-card (student OR
   * staff). Mints a fresh card token for the caller and returns the person's
   * LIVE data + school branding (the school's selected design from
   * `vcard_profile`) + the encrypted share URL. Any authenticated role can call
   * it: a student resolves to their own record (user.sub = student id), every
   * other role (teacher/principal/staff/…) resolves as kind='staff'.
   */
  async getMyVcard(user: AuthedUser): Promise<Record<string, unknown>> {
    const cid = user.client;
    if (!cid) throw new NotFoundException({ code: 'NO_SCOPE', message: 'No tenant scope' });
    const kind: CardTokenKind = user.role === 'student' ? 'student' : 'staff';
    const token = mintIdentityToken(user.sub, cid, kind);
    let person: Record<string, unknown>;
    if (kind === 'student') {
      const r = await this.pool.query(
        `SELECT id, full_name, admission_no, roll_no, profile
           FROM students
          WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL AND status = 'active'`,
        [user.sub, cid],
      );
      if (!r.rows.length) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
      const st = r.rows[0];
      const prof = (st.profile ?? {}) as Record<string, unknown>;
      person = {
        id: st.id,
        name: st.full_name ?? '',
        admission_no: st.admission_no ?? '',
        roll_no: st.roll_no ?? 0,
        role: 'student',
        photo_url: (prof.photo_url as string) ?? null,
      };
    } else {
      const u = await this.pool.query(
        `SELECT u.id, u.full_name, u.email,
                (SELECT r.key FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                  WHERE ur.user_id = u.id LIMIT 1) AS role_key
           FROM users u
          WHERE u.id = $1 AND u.client_id = $2 AND u.status = 'active'`,
        [user.sub, cid],
      );
      if (!u.rows.length) throw new NotFoundException({ code: 'USER_NOT_FOUND' });
      const row = u.rows[0];
      person = {
        id: row.id,
        name: row.full_name ?? '',
        role: row.role_key ?? user.role,
        staff_id: row.id,
        email: row.email ?? null,
        photo_url: null,
      };
    }
    return {
      data: {
        kind,
        token,
        url: `/api/v1/identity/vcard/${token}`,
        person,
        school: await this.schoolBranding(cid),
      },
    };
  }

  /** School branding for the V-card (name + theme/logo when present). */
  private async schoolBranding(clientId: string): Promise<Record<string, unknown>> {
    const r = await this.pool.query(`SELECT * FROM clients WHERE id = $1`, [clientId]);
    const c = r.rows[0];
    const base: Record<string, unknown> = c
      ? {
          name: c.name ?? 'Institution',
          logo_url: c.logo_url ?? c.logo ?? null,
          primary_color: c.primary_color ?? c.theme_color ?? null,
        }
      : { name: 'Institution' };
    // School-configurable V-card extras (fee QR / UPI ID / fee amount / payment link / hero video / YouTube),
    // persisted by the school via PUT /settings/client { key: 'vcard_extras', value: {...} }.
    const extras = await this.pool.query(
      `SELECT value FROM settings
        WHERE scope = 'client'
          AND scope_id IS NOT DISTINCT FROM $1::uuid
          AND key = 'vcard_extras'`,
      [clientId],
    );
    // Full School Profile & V-Card config (name/tagline/contact/hero/about/
    // theme/design) saved by the school admin via PUT /school/vcard-profile.
    // The public student V-card page renders from `profile` when present.
    const profile = await this.pool.query(
      `SELECT value FROM settings
        WHERE scope = 'client'
          AND scope_id IS NOT DISTINCT FROM $1::uuid
          AND role_key IS NULL
          AND key = 'vcard_profile'`,
      [clientId],
    );
    return {
      ...base,
      extras: extras.rows[0]?.value ?? null,
      profile: profile.rows[0]?.value ?? null,
    };
  }
}
