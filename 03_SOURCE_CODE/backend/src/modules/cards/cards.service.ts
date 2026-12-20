import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { mintCardToken } from '../student-identity/card-token';

/**
 * M2/M4 — ID-card generation + template provisioning (OPTION A).
 * Option A deliberately does NO server-side image composition: the backend
 * returns a render-ready structured card (background + positioned fields +
 * photo placement) that the frontend renders. Photo handling is the simple
 * store-and-mark-processed path (no real AI/face-detect).
 */
@Injectable()
export class CardsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /**
   * GET clients/:clientId/template — return the client's student_id template +
   * its latest version payload, AUTO-SEEDING a default on first call.
   */
  async getTemplate(user: AuthedUser, clientId: string) {
    this.requireVendor(user);
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    await this.assertClient(user, clientId);
    const seeded = await this.ensureDefaultTemplate(clientId);
    const v = await this.pool.query(
      `SELECT version, design_json, approved_at FROM template_versions
       WHERE template_id = $1 AND version = $2`,
      [seeded.templateId, seeded.version],
    );
    const design = v.rows[0]?.design_json ?? null;
    return {
      data: {
        template_id: seeded.templateId,
        name: seeded.name,
        product_kind: 'student_id',
        version: seeded.version,
        design,
      },
    };
  }

  /** POST clients/:clientId/students/:studentId/card — build ONE render-ready card. */
  async buildCard(user: AuthedUser, clientId: string, studentId: string) {
    this.requireVendor(user);
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    await this.assertClient(user, clientId);
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');

    const st = await this.pool.query(
      `SELECT id, admission_no, roll_no, full_name, profile, custom_fields, class_id, print_release_status
       FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [studentId, clientId],
    );
    if (!st.rows.length) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const student = st.rows[0];
    // P1-3 §20.8 / D8 — hard gate: card data reaches the vendor ONLY after a
    // school-side role sends the student for printing. Defaults to 'not_sent'
    // (nothing reaches the vendor before an explicit school release).
    if (student.print_release_status !== 'sent') {
      throw new ForbiddenException({
        code: 'NOT_SENT_FOR_PRINTING',
        message: 'This student has not been sent for printing by the school',
      });
    }

    const tpl = await this.ensureDefaultTemplate(clientId);
    const v = await this.pool.query(
      `SELECT design_json FROM template_versions WHERE template_id = $1 AND version = $2`,
      [tpl.templateId, tpl.version],
    );
    const design = v.rows[0]?.design_json ?? null;

    // Photo for this student: the asset the student POINTS AT first
    // (students.photo_asset_id — set at upload, owner ruling 2026-12-20), then
    // the legacy match_key = student id link. No review gate: approved only.
    const photo = await this.pool.query(
      `SELECT pa.id, pa.original_url, pa.processed_url FROM photo_assets pa
        JOIN students s ON s.id = $2 AND s.client_id = $1
       WHERE pa.client_id = $1
         AND (pa.id = s.photo_asset_id OR pa.match_key = s.id::text)
         AND pa.review_status = 'approved'
       ORDER BY (pa.id = s.photo_asset_id) DESC, pa.created_at DESC
       LIMIT 1`,
      [clientId, studentId],
    );
    const photoRow = photo.rows[0] ?? null;
    const photoUrl = photoRow ? (photoRow.processed_url || photoRow.original_url) : null;

    const card = this.composeCard(design, student, photoUrl, this.publicVcardLink(student.id, clientId));

    return {
      data: {
        student: {
          id: student.id,
          admission_no: student.admission_no,
          roll_no: student.roll_no,
          full_name: student.full_name,
        },
        photo_url: photoUrl,
        template: { template_id: tpl.templateId, name: tpl.name, version: tpl.version },
        card,
      },
    };
  }

  /** POST clients/:clientId/students/cards/batch — build cards for many students. */
  async buildBatch(user: AuthedUser, clientId: string, dto: BatchCardsDto) {
    this.requireVendor(user);
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    if (!Array.isArray(dto?.student_ids) || !dto.student_ids.length) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'student_ids array required' });
    }
    // D-62: reject a malformed id up front so a batch never half-runs (template
    // INSERT / client lookup) before 404ing on a later entry.
    for (const sid of dto.student_ids) this.assertUuidId(sid, 'STUDENT_NOT_FOUND');
    const cards: Array<Record<string, unknown>> = [];
    for (const sid of dto.student_ids) {
      const r = await this.buildCard(user, clientId, sid);
      cards.push(r.data);
    }
    return { data: { cards } };
  }

  /**
   * Client-scoped render-ready card bundle, reusable by the student-facing
   * identity endpoints (GET /api/student/id-card, /id-card/pdf). Unlike
   * buildCard() this performs NO vendor assertion — the caller (student
   * identity service) enforces same-client scoping instead. Returns null when
   * the student does not exist in the given client (empty-not-leak).
   */
  async getCardBundle(clientId: string, studentId: string) {
    // D-64a: defence-in-depth — an internal caller with a non-uuid id must get the
    // documented null (empty-not-leak), not a pg 22P02 500.
    if (!this.isUuid(studentId) || !this.isUuid(clientId)) return null;
    const st = await this.pool.query(
      `SELECT s.id, s.admission_no, s.roll_no, s.full_name, s.profile, s.custom_fields,
              s.class_id, c.name AS class_name
       FROM students s
       LEFT JOIN classes c ON c.id = s.class_id
      WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL`,
      [studentId, clientId],
    );
    if (!st.rows.length) return null;
    const student = st.rows[0];

    const tpl = await this.ensureDefaultTemplate(clientId);
    const v = await this.pool.query(
      `SELECT design_json FROM template_versions WHERE template_id = $1 AND version = $2`,
      [tpl.templateId, tpl.version],
    );
    const design = v.rows[0]?.design_json ?? null;

    // Photo for this student: the asset the student POINTS AT first
    // (students.photo_asset_id — set at upload, owner ruling 2026-12-20), then
    // the legacy match_key = student id link. No review gate: approved only.
    const photo = await this.pool.query(
      `SELECT pa.id, pa.original_url, pa.processed_url FROM photo_assets pa
        JOIN students s ON s.id = $2 AND s.client_id = $1
       WHERE pa.client_id = $1
         AND (pa.id = s.photo_asset_id OR pa.match_key = s.id::text)
         AND pa.review_status = 'approved'
       ORDER BY (pa.id = s.photo_asset_id) DESC, pa.created_at DESC
       LIMIT 1`,
      [clientId, studentId],
    );
    const photoRow = photo.rows[0] ?? null;
    const photoUrl = photoRow ? (photoRow.processed_url || photoRow.original_url) : null;

    return {
      student: {
        id: student.id,
        admission_no: student.admission_no,
        roll_no: student.roll_no,
        full_name: student.full_name,
      },
      photo_url: photoUrl,
      template: { template_id: tpl.templateId, name: tpl.name, version: tpl.version },
      card: this.composeCard(design, student, photoUrl, this.publicVcardLink(studentId, clientId)),
    };
  }

  /**
   * Build a render-ready card bundle with an EXPLICIT design (design_json).
   * Used by the proof-reading PDF endpoints so the batch reflects the
   * project's SELECTED design (its template_version) rather than only the
   * school's default template. Same student/photo resolution + same
   * composeCard layout as getCardBundle; returns null when the student does
   * not exist in the given client (empty-not-leak).
   */
  async getCardBundleWithDesign(
    clientId: string,
    studentId: string,
    design: any,
  ) {
    // D-64a: same defence-in-depth contract as getCardBundle.
    if (!this.isUuid(studentId) || !this.isUuid(clientId)) return null;
    const st = await this.pool.query(
      `SELECT s.id, s.admission_no, s.roll_no, s.full_name, s.profile, s.custom_fields,
              s.class_id, c.name AS class_name
       FROM students s
       LEFT JOIN classes c ON c.id = s.class_id
      WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL`,
      [studentId, clientId],
    );
    if (!st.rows.length) return null;
    const student = st.rows[0];

    // Photo for this student: the asset the student POINTS AT first
    // (students.photo_asset_id — set at upload, owner ruling 2026-12-20), then
    // the legacy match_key = student id link. No review gate: approved only.
    const photo = await this.pool.query(
      `SELECT pa.id, pa.original_url, pa.processed_url FROM photo_assets pa
        JOIN students s ON s.id = $2 AND s.client_id = $1
       WHERE pa.client_id = $1
         AND (pa.id = s.photo_asset_id OR pa.match_key = s.id::text)
         AND pa.review_status = 'approved'
       ORDER BY (pa.id = s.photo_asset_id) DESC, pa.created_at DESC
       LIMIT 1`,
      [clientId, studentId],
    );
    const photoRow = photo.rows[0] ?? null;
    const photoUrl = photoRow ? (photoRow.processed_url || photoRow.original_url) : null;

    return {
      student: {
        id: student.id,
        admission_no: student.admission_no,
        roll_no: student.roll_no,
        full_name: student.full_name,
      },
      photo_url: photoUrl,
      card: this.composeCard(design, student, photoUrl, this.publicVcardLink(studentId, clientId)),
    };
  }

  /**
   * Fields are positioned from the design's fields map, text resolved from the
   * student's own data (full_name, roll_no, admission_no, class from profile/
   * custom_fields). Photo box uses the design's photo field box; null when the
   * student has no approved photo.
   */
  private composeCard(design: any, student: any, photoUrl: string | null, qrLink: string | null) {
    // A Design-Studio catalog design (migration 0072/0073) carries the LOOK
    // (background/accent/category) and usually no `fields` layout. Rendering
    // such a design produced an EMPTY card (fields: [], photo: null) on the
    // student/parent ID-card screen. Fall back to the canonical 1050x675 field
    // layout (DEFAULT_DESIGN, the same one ensureDefaultTemplate seeds) while
    // keeping the design's own colours/size — never a blank card.
    const designFields = (design?.fields ?? {}) as Record<string, any>;
    const fieldsMap = Object.keys(designFields).length ? designFields : DEFAULT_DESIGN.fields;
    const profile = (student.profile ?? {}) as Record<string, any>;
    const custom = (student.custom_fields ?? {}) as Record<string, any>;
    // The class lives on `students.class_id` → `classes.name`, not inside the
    // profile JSONB; without it the card's class box rendered empty.
    const classLabel =
      student.class_name ?? profile.class_name ?? profile.grade ?? custom.class ?? custom.class_name ?? custom.grade ?? '';
    const values: Record<string, string> = {
      name: student.full_name ?? '',
      roll_no: student.roll_no != null ? String(student.roll_no) : '',
      admission_no: student.admission_no ?? '',
      class: String(classLabel ?? ''),
      valid_till: String(custom.valid_till ?? custom.validity ?? ''),
    };

    const fields: Array<{ key: string; x: number; y: number; size: number; text: string }> = [];
    for (const [key, cfg] of Object.entries(fieldsMap)) {
      if (key === 'logo' || key === 'photo' || key === 'qr') continue; // image placements, not text fields
      const c = (cfg ?? {}) as any;
      fields.push({ key, x: c.x ?? 0, y: c.y ?? 0, size: c.size ?? 16, text: values[key] ?? '' });
    }

    const photoBox = fieldsMap.photo as any;
    const photo = photoUrl && photoBox
      ? { x: photoBox.x ?? 0, y: photoBox.y ?? 0, w: photoBox.w ?? 0, h: photoBox.h ?? 0, url: photoUrl }
      : null;

    // QR encodes the encrypted V-card link (scannable → public digital V-card).
    const qrBox = fieldsMap.qr as any;
    const qr = qrLink && qrBox
      ? { x: qrBox.x ?? 0, y: qrBox.y ?? 0, w: qrBox.w ?? 0, h: qrBox.h ?? 0, data: qrLink }
      : null;

    return {
      width: design?.width ?? 1050,
      height: design?.height ?? 675,
      background: design?.background ?? '#1A237E',
      fields,
      photo,
      qr,
    };
  }

  /**
   * Find (or auto-seed) the client's default 'student_id' template + version 1.
   * The default design describes a 1050x675 card with named field boxes.
   */
  private async ensureDefaultTemplate(clientId: string) {
    const existing = await this.pool.query(
      `SELECT t.id, t.name, t.product_kind,
              (SELECT MAX(version) FROM template_versions tv WHERE tv.template_id = t.id) AS latest_version
       FROM templates t WHERE t.client_id = $1 AND t.product_kind = 'student_id'
       ORDER BY t.created_at DESC LIMIT 1`,
      [clientId],
    );
    if (existing.rows.length) {
      const row = existing.rows[0];
      return {
        templateId: row.id as string,
        name: row.name as string,
        version: Number(row.latest_version ?? 1),
      };
    }
    const t = await this.pool.query(
      `INSERT INTO templates (client_id, name, product_kind)
       VALUES ($1, 'Default ID Card', 'student_id') RETURNING id, name`,
      [clientId],
    );
    const templateId = t.rows[0].id as string;
    await this.pool.query(
      `INSERT INTO template_versions (template_id, version, design_json)
       VALUES ($1, 1, $2)`,
      [templateId, JSON.stringify(DEFAULT_DESIGN)],
    );
    return { templateId, name: t.rows[0].name as string, version: 1 };
  }

  private requireVendor(user: AuthedUser) {
    // D-96: `@RequireScope('vendor')` is NOT vendor-only — `ScopeGuard` resolves
    // the claim from `users.owner_vendor_id`, which every D-021-provisioned
    // school login carries as its school's owner_vendor_id. A caller holding a
    // CLIENT claim is school-side (the D-91/D-93/D-94/D-95 discriminator) and
    // must not reach the vendor console's template/card-build surface, where
    // `assertClient` would otherwise resolve to the school's OWN vendor.
    if (user?.role === 'super_admin') return;
    if (user?.client) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'This surface is vendor-side only (ID-card template + card build); school accounts use their own school endpoints',
      });
    }
    if (!user?.vendor) throw new ForbiddenException({ code: 'SCOPE', message: 'Vendor scope required' });
  }

  /**
   * D-62 (malformed-id guard class): `clients.id` / `students.id` are uuid
   * columns — a raw non-UUID path or body id reaches pg as `22P02 invalid input
   * syntax for type uuid` → HTTP 500. Reject as the entity's own 404 BEFORE any
   * query. Placed AFTER `requireVendor` so the 403 still outranks the 404.
   */
  private assertUuidId(id: string, code: string): void {
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRe.test(id)) throw new NotFoundException({ code });
  }

  /** D-64a: boolean form of the same check, for the null-returning bundle readers. */
  private isUuid(id: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  }

  /**
   * Encrypted V-card link encoded in the card's QR (PRS §15.4). The token is
   * HMAC-signed (never a raw DB id), so the link cannot be modified to read
   * another user's detail. Printed QRs must outlive a share link, so they use a
   * long-lived token (PUBLIC_VCARD_TTL_DAYS, default 1825 = 5y). Set
   * PUBLIC_VCARD_BASE to the public V-card page URL to make the QR open the
   * rich digital V-card; otherwise it falls back to the public verify endpoint.
   */
  private publicVcardLink(studentId: string, clientId: string): string {
    const ttlDays = Number(process.env.PUBLIC_VCARD_TTL_DAYS || 1825);
    const token = mintCardToken(studentId, clientId, ttlDays * 24 * 60 * 60);
    const base = (process.env.PUBLIC_VCARD_BASE || '').trim();
    if (!base) return `/api/verify-card/${token}`;
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}token=${token}`;
  }

  private async assertClient(user: AuthedUser, clientId: string) {
    const res = await this.pool.query(
      `SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [clientId, user.vendor],
    );
    if (res.rowCount !== 1) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
  }
}

export interface BatchCardsDto { student_ids?: string[]; }

/** Default ID-card design (OPTION A): 1050x675 card, named field boxes. */
export const DEFAULT_DESIGN = {
  width: 1050,
  height: 675,
  background: '#1A237E',
  fields: {
    logo: { x: 40, y: 40, w: 160, h: 60 },
    photo: { x: 40, y: 120, w: 240, h: 300 },
    name: { x: 320, y: 200, size: 36 },
    roll_no: { x: 320, y: 260, size: 24 },
    admission_no: { x: 320, y: 300, size: 20 },
    class: { x: 320, y: 340, size: 20 },
    valid_till: { x: 320, y: 400, size: 18 },
    // QR encodes the encrypted V-card link (scannable → public digital V-card).
    qr: { x: 880, y: 500, w: 130, h: 130 },
  },
};
