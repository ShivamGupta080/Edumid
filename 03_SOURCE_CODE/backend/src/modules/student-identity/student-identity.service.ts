import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { CardsService } from '../cards/cards.service';
import { FormSettingsService } from '../forms/form-settings.service';
import { buildIdCardPdf, buildIdCardBatchPdf, buildIdCardClassesPdf, IdCardBatchCard } from './id-card.pdf';
import { CardTokenKind, mintCardToken, mintIdentityToken, tokenHash, verifyCardToken } from './card-token';
import { buildVcardPage, INVALID_LINK_PAGE } from './vcard-page';
import { wardStatuses } from '../parent/ward-status';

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

  /**
   * FORM SETTINGS — the tenant's single source of truth for which card fields
   * are visible (owner ruling 2026-12-19). Built lazily over the same pool so
   * the specs that construct this service with two arguments keep working (no
   * constructor ripple — same pattern as SchoolDataService).
   */
  private formSettings?: FormSettingsService;

  private get forms(): FormSettingsService {
    if (!this.formSettings) this.formSettings = new FormSettingsService(this.pool);
    return this.formSettings;
  }

  /**
   * Roles that may read ANOTHER student's ID card / PDF / .vcf by id (C28).
   * A parent is NOT in this set — a parent is limited to their own wards.
   *
   * NOTE: `admin` / `super_admin` are listed for parity with the D-88 gate in
   * `student/student.service.ts`, but they are inert here: every route on this
   * module resolves through `resolveClient()` and `resolveStudentId()` returns
   * null when the caller has no client, so a platform user gets 404. Do not
   * "fix" that by dropping the client guard — it would open a cross-school read.
   */
  private static readonly CROSS_READ_ROLES = [
    'school_admin',
    'super_principal',
    'admin',
    'vice_principal',
  ];

  /** Resolve the student a caller may view, strictly within their own client. */
  private async resolveStudentId(user: AuthedUser, requested?: string): Promise<string | null> {
    if (!user?.client) return null;
    const cid = user.client;
    if (requested) {
      // D-90: this branch authorises a read of SOMEONE ELSE's record, so the
      // caller's ROLE decides — tenant membership alone is not authority.
      //  • a student → only their own record (never another student);
      //  • a parent   → only their own wards (phone match on
      //    `students.custom_fields->>'parent_phone'`, the same predicate
      //    `parent/wards` uses — the ONLY parent↔child link in the schema);
      //  • school authority roles → any student of their own school;
      //  • everyone else (teacher / staff / driver / coordinator) → 403,
      //    thrown BEFORE the id-format guard and any query so a refused role
      //    cannot probe id existence (no id oracle).
      if (user.role === 'student') return null; // a student cannot view another student
      if (user.role === 'parent') {
        if (!isUuid(requested)) return null; // garbage id → 404, never a PG 500
        const w = await this.pool.query(
          `SELECT s.id FROM students s
             JOIN users u ON u.id = $3
            WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
              AND (s.parent_user_id = u.id
                   OR (NULLIF(u.phone, '') IS NOT NULL
                       AND s.custom_fields->>'parent_phone' = u.phone))`,
          [requested, cid, user.sub],
        );
        return w.rows[0]?.id ?? null;
      }
      if (
        user.role !== 'super_admin' &&
        !StudentIdentityService.CROSS_READ_ROLES.includes(user.role ?? '')
      ) {
        throw new ForbiddenException({
          code: 'NOT_AUTHORISED',
          message:
            'Reading another student\'s ID card is limited to the Principal, Vice Principal, Super Principal or platform Admin (C28)',
        });
      }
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

  /** GET /api/student/id-card/pdf — watermarked digital copy (real card layout). */
  async getIdCardPdf(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const bundle = await this.cards.getCardBundle(user.client!, studentId);
    if (!bundle) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const institution = await this.clientName(user.client!);
    const card = bundle.card as {
      background?: string | null;
      qr?: { data?: string | null } | null;
      fields?: Array<{ key: string; text: string }>;
    };
    const byKey = Object.fromEntries((card.fields ?? []).map((f) => [f.key, f.text]));

    // The Form Settings `show:true` set — the SAME payload the in-app card
    // preview and the print order consume, so the PDF cannot drift from them.
    const st = await this.pool.query(
      `SELECT s.id, s.admission_no, s.full_name, s.roll_no, s.class_id,
              s.profile, s.custom_fields, c.name AS class_name
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        LIMIT 1`,
      [studentId, user.client!],
    );
    const row = st.rows[0];
    const payload = row
      ? await this.forms.buildStudentCardPayload(user.client!, row, 'students', row.class_id ?? null)
      : { fields: [] as Array<{ key: string; label: string; value: unknown }> };
    // Payload values (the live student data) win over the card-design text —
    // a design field with no data holds a literal '-' which must not print.
    const payloadByKey: Record<string, string> = Object.fromEntries(
      payload.fields.map((f) => [f.key, f.value === null || f.value === undefined ? '' : String(f.value)]),
    );
    const designClass = byKey['class'] && byKey['class'] !== '-' ? byKey['class'] : '';

    // Photo: embedded only when it resolves to a JPEG we can carry in the PDF;
    // otherwise the page shows the honest PHOTO / MISSING box (never a blank).
    const photo = bundle.photo_url ? await this.readPhoto(String(bundle.photo_url)) : null;

    const pdf = buildIdCardPdf({
      institution,
      name: bundle.student.full_name,
      admissionNo: bundle.student.admission_no ?? '',
      classLabel: payloadByKey['cls'] || (row?.class_name as string | undefined) || designClass,
      validTill: byKey['valid_till']
        ?? String((row?.custom_fields as Record<string, unknown> | undefined)?.valid_till ?? ''),
      designName: bundle.template?.name ?? null,
      designColor: card.background ?? null,
      fields: payload.fields.map((f) => ({
        key: f.key,
        label: f.label,
        value: f.value === null || f.value === undefined ? null : String(f.value),
      })),
      photo,
      qrData: card.qr?.data ?? null,
    });
    return { pdf, filename: `id-card-${bundle.student.admission_no ?? studentId}.pdf` };
  }

  /** Resolve a stored photo reference to bytes (data-URI / local file). */
  private async readPhoto(p: string): Promise<Buffer | null> {
    if (!p) return null;
    if (p.startsWith('data:') && p.includes('base64,')) {
      try { return Buffer.from(p.split('base64,')[1], 'base64'); } catch { return null; }
    }
    if (/^https?:\/\//.test(p)) return null; // remote fetch not done → PHOTO MISSING
    try {
      const fs = await import('fs');
      const path = await import('path');
      // `local://demo/abc.jpg` → uploads/demo/abc.jpg
      let rel = p.replace(/^local:\/\//, '');
      rel = rel.replace(/^demo\//, '');
      const abs = path.isAbsolute(p) ? p : path.join(process.cwd(), 'uploads', rel);
      if (fs.existsSync(abs)) return fs.readFileSync(abs);
    } catch { /* fall through */ }
    return null;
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
    const u = await this.pool.query(`SELECT phone, full_name FROM users WHERE id = $1`, [user.sub]);
    const phone = (u.rows[0]?.phone ?? '') as string;
    const parentName = (u.rows[0]?.full_name ?? null) as string | null;
    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.roll_no, s.full_name, s.status,
              c.name AS class_name, s.class_id, s.profile, s.custom_fields,
              s.print_release_status, s.photo_asset_id
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE s.client_id = $1 AND s.deleted_at IS NULL
          AND (s.parent_user_id = $3
               OR ($2 <> '' AND s.custom_fields->>'parent_phone' = $2))
        ORDER BY s.full_name`,
      [user.client, phone, user.sub],
    );
    // Owner ruling 2026-12-21 (prototype wins): the parent ward list also
    // carries the prototype's `relation` + per-ward photo/proof/id-card status
    // labels (parent_app_prototype.html:1764, :1787, :2053) — derived from real
    // rows, never a sample. See `parent/ward-status.ts`.
    const statuses = await wardStatuses(
      this.pool,
      user.client,
      r.rows as any,
      this.forms,
      parentName,
    );
    return {
      data: {
        wards: r.rows.map((w) => {
          const st = statuses.get(w.id);
          return {
            id: w.id,
            admission_no: w.admission_no,
            roll_no: w.roll_no,
            full_name: w.full_name,
            status: w.status,
            class_name: w.class_name,
            class_id: w.class_id,
            relation: st?.relation ?? null,
            hasPhoto: st?.hasPhoto ?? false,
            photoUrl: st?.photoUrl ?? null,
            photoStatus: st?.photoStatus ?? null,
            studentDataStatus: st?.studentDataStatus ?? null,
            proofStatus: st?.proofStatus ?? null,
            proofVersion: st?.proofVersion ?? null,
            proofUpdatedAt: st?.proofUpdatedAt ?? null,
            idCardStatus: st?.idCardStatus ?? null,
            lastUpdated: st?.lastUpdated ?? null,
          };
        }),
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
         -- Owner ruling 2026-12-20: the photo the student POINTS AT first
         -- (students.photo_asset_id, set at upload), then the legacy match_key
         -- links (student id / admission number).
         LEFT JOIN photo_assets pa
                ON (pa.id = s.photo_asset_id
                    OR pa.match_key = s.id::text
                    OR pa.match_key = s.admission_no)
               AND pa.review_status = 'approved'
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY (pa.id = s.photo_asset_id) DESC, pa.created_at DESC NULLS LAST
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
  async publicVcardPage(token: string, baseUrl?: string): Promise<string> {
    const result = await this.getPublicVcard(token);
    if (!result) return INVALID_LINK_PAGE;
    return buildVcardPage(result as never, baseUrl ? { baseUrl } : undefined);
  }

  /** POST /api/identity/vcard/:token/revoke  /** POST /api/identity/vcard/:token/revoke — blacklist a printed card's QR token.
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

  /**
   * GET /public/parent-profile/:token — BW3 item 3, PUBLIC read-only parent
   * profile page behind the tracker's "Editable Parent Profile Link".
   *
   * Same HMAC token + revocation mechanism as the vCard link (kind='parent',
   * sid = students.id). PII-safe projection: ONLY the parent's own contact
   * fields (name / mobile / WhatsApp / email / address) plus the child's
   * name + admission no + class for context. Never Aadhaar, RFID, DOB, blood
   * group or a sibling's data. A revoked / expired / foreign token → null
   * (the controller answers 401 INVALID_CARD_TOKEN).
   */
  async getPublicParentProfile(token: string): Promise<Record<string, unknown> | null> {
    const payload = verifyCardToken(token);
    if (!payload) return null;
    if (payload.kind !== 'parent') return null;
    if (await this.isTokenRevoked(token)) return null;
    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.full_name, s.profile, c.name AS class_name,
              cl.name AS school_name
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
         JOIN clients cl ON cl.id = s.client_id
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        LIMIT 1`,
      [payload.sid, payload.cid],
    );
    const row = r.rows[0];
    if (!row) return null;
    const p = (row.profile ?? {}) as Record<string, unknown>;
    const str = (k: string): string | null => (p[k] === undefined || p[k] === null || p[k] === '' ? null : String(p[k]));
    // Saved share-sheet caption (PATCH /school/students/:id/parent-link, table
    // `parent_links` from migration 0070). ONE row per student, so the read
    // resolves the student's live record — NOT only a row whose token_hash is
    // set: a label/note-only save legitimately leaves token_hash NULL. A row
    // that already carries a DIFFERENT token_hash means this token was
    // re-minted away → the old link no longer resolves (invalid). A DB without
    // 0070 must not break this public page — degrade to "no caption".
    let saved: { url?: string | null; label?: string | null; note?: string | null; updated_at?: string | null } | null = null;
    try {
      const pl = await this.pool.query(
        `SELECT token_hash, url, label, note, updated_at FROM parent_links
          WHERE student_id = $1 AND client_id = $2 LIMIT 1`,
        [payload.sid, payload.cid],
      );
      const plRow = (pl.rows[0] ?? null) as
        | { token_hash?: string | null; url?: string | null; label?: string | null; note?: string | null; updated_at?: string | null }
        | null;
      if (plRow && plRow.token_hash && plRow.token_hash !== tokenHash(token)) return null;
      saved = plRow;
    } catch {
      saved = null;
    }
    return {
      data: {
        kind: 'parent-profile',
        readOnly: true,
        school: { name: row.school_name },
        student: {
          name: row.full_name,
          admissionNo: row.admission_no,
          className: row.class_name ?? null,
        },
        // The caption the school saved for THIS link (null when never saved).
        label: saved?.label ?? null,
        note: saved?.note ?? null,
        link: {
          label: saved?.label ?? null,
          note: saved?.note ?? null,
          url: saved?.url ?? null,
          savedAt: saved?.updated_at ?? null,
        },
        parent: {
          fatherName: str('fatherName'),
          fatherMobile: str('parentMobile') ?? str('fatherWhatsapp'),
          fatherWhatsapp: str('fatherWhatsapp'),
          motherName: str('motherName'),
          motherMobile: str('motherMobile'),
          motherWhatsapp: str('motherWhatsapp'),
          email: str('email'),
          address: str('address'),
        },
        meta: { expiresAt: new Date(payload.exp * 1000).toISOString() },
      },
    };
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
