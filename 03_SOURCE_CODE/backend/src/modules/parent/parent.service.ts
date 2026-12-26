import { BadRequestException, Inject, Injectable, ForbiddenException, NotFoundException, Optional } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { ParentTicketDto } from './parent-ticket.dto';
import { FormSettingsService } from '../forms/form-settings.service';
import { CardEventsService } from '../school/card-events.service';
import { currentStudentPhoto } from '../photos/student-photo';
import { wardRelation, wardStatuses } from './ward-status';

const DB_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;

/** Client-facing priority (prototype form) -> DB-stored priority. */
const PRIORITY_MAP: Record<string, string> = {
  low: 'Low',
  normal: 'Medium',
  high: 'High',
};

/** Map 'low'|'normal'|'high' (undefined -> 'Medium', the column default) onto the DB value. */
function toDbPriority(p?: string): string {
  if (!p) return 'Medium';
  const db = PRIORITY_MAP[String(p).toLowerCase()];
  if (!db || !(DB_PRIORITIES as readonly string[]).includes(db)) {
    throw new BadRequestException({
      code: 'VALIDATION',
      message: 'priority must be one of low, normal, high',
    });
  }
  return db;
}

/**
 * Parent console read endpoints (parent role app).
 *
 * Real-or-honest-empty, matching the student/teacher console principle. A
 * parent's wards resolve by phone: `students.custom_fields.parent_phone` =
 * the parent user's phone, within the parent's own school (same rule as
 * GET /parent/wards in student-identity). Every query is bounded by the
 * caller's own `client_id` and the resolved ward ids — a parent never sees
 * another school's or another family's data.
 *
 * REAL: profile (users), proofs (wards' proofs via classes→projects→proofs),
 * attendance (wards' attendance), notices (school notices), id-card-status
 * (wards' photo/card availability), corrections (wards' correction requests).
 * HONEST-EMPTY: transport, calendar, fees, social-cards (no backing table).
 */
@Injectable()
export class ParentService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    /** Form Settings is the tenant's single source of truth for the card fields. */
    @Optional() private formSettings?: FormSettingsService,
    /** Global append-only card stage history (BW3) — optional for spec-friendly construction. */
    @Optional() private cardEvents?: CardEventsService,
  ) {}

  /** The Form Settings service, lazily built over the same pool (spec-friendly). */
  private get forms(): FormSettingsService {
    if (!this.formSettings) this.formSettings = new FormSettingsService(this.pool);
    return this.formSettings;
  }

  /**
   * Resolve the caller's ward ids (parent role only).
   *
   * Two accepted predicates (migration 0074): the school-managed
   * `students.parent_user_id` link, OR the legacy phone contract
   * `students.custom_fields->>'parent_phone' = users.phone`. The phone alone
   * cannot represent a parent whose mobile is already held by the child's own
   * login account (`users.phone` is UNIQUE and D-021 puts the parent mobile on
   * the student's account), which is why the parent app came up empty.
   */
  private async wardIds(user: AuthedUser): Promise<string[]> {
    if (!user?.client) throw new ForbiddenException({ code: 'SCOPE', message: 'School scope required' });
    if (user.role !== 'parent') {
      throw new ForbiddenException({ code: 'ROLE', message: 'Parent role required' });
    }
    const u = await this.pool.query(`SELECT phone FROM users WHERE id = $1`, [user.sub]);
    const phone = (u.rows[0]?.phone ?? '') as string;
    const r = await this.pool.query(
      `SELECT s.id FROM students s
        WHERE s.client_id = $1 AND s.deleted_at IS NULL
          AND (s.parent_user_id = $3
               OR ($2 <> '' AND s.custom_fields->>'parent_phone' = $2))`,
      [user.client, phone, user.sub],
    );
    return r.rows.map((x) => x.id);
  }

  /** GET /api/parent/profile — the parent's own account. */
  async profile(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT id, full_name, email, phone, status, client_id, created_at
         FROM users WHERE id = $1`,
      [user.sub],
    );
    const u = r.rows[0];
    // Owner ruling 2026-12-21 (prototype wins): the hero sub-line is
    // `relation · school` (parent_app_prototype.html:1764/:3158) and `relation`
    // was the one field the parent API never returned. It is derived from the
    // caller's OWN wards (students.profile guardian slots) — never a constant,
    // and `null` (→ "—") when no ward/guardian information exists.
    let relation: string | null = null;
    if (user.role === 'parent' && user.client) {
      const wards = await this.wardIds(user);
      if (wards.length) {
        const wr = await this.pool.query(
          `SELECT s.id, s.profile, s.custom_fields
             FROM students s
            WHERE s.id = ANY($1::uuid[]) AND s.client_id = $2 AND s.deleted_at IS NULL
            ORDER BY s.full_name`,
          [wards, user.client],
        );
        for (const row of wr.rows) {
          relation = wardRelation(u?.full_name ?? null, row.profile, row.custom_fields);
          if (relation) break;
        }
      }
    }
    return {
      data: {
        id: u?.id ?? user.sub,
        fullName: u?.full_name ?? null,
        email: u?.email ?? null,
        phone: u?.phone ?? null,
        status: u?.status ?? null,
        role: user.role ?? null,
        relation,
        clientId: u?.client_id ?? user.client ?? null,
        createdAt: u?.created_at ?? null,
      },
    };
  }

  /**
   * GET /api/parent/transport — the parent's OWN children's bus (safeguard 3).
   * Resolves the caller's wards (phone-bound) and reads each child's ACTIVE
   * student_transport_assignment (route + driver). Returns bus/route identity +
   * driver + trip status — NEVER another family's bus, NEVER another school's
   * data, and NEVER the child's own GPS coordinates (no lat/lng/ts fields).
   * A ward with no assignment shows an honest null route (not fabricated).
   */
  async transport(user: AuthedUser) {
    const wards = await this.wardIds(user);
    if (!wards.length) return { data: [] };
    const r = await this.pool.query(
      `SELECT s.id AS student_id, s.full_name AS student_name,
              sta.route, sta.driver_id,
              d.name AS driver_name, d.vehicle,
              EXISTS (SELECT 1 FROM trips t
                       WHERE t.driver_id = sta.driver_id
                         AND t.client_id = s.client_id
                         AND t.status = 'active') AS trip_active
         FROM students s
         LEFT JOIN student_transport_assignments sta
           ON sta.student_id = s.id AND sta.active = TRUE
         LEFT JOIN transport_drivers d ON d.id = sta.driver_id
        WHERE s.id = ANY($1::uuid[]) AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY s.full_name`,
      [wards, user.client],
    );
    return { data: r.rows.map((x) => ({
      studentId: x.student_id,
      studentName: x.student_name,
      route: x.route ?? null,
      driverId: x.driver_id ?? null,
      driverName: x.driver_name ?? null,
      vehicle: x.vehicle ?? null,
      tripActive: !!x.trip_active,
    })) };
  }

  /** GET /api/parent/proofs — the parent's wards' proofs (via class→project). */
  async proofs(user: AuthedUser) {
    const wards = await this.wardIds(user);
    if (!wards.length) return { data: [] };
    const r = await this.pool.query(
      `SELECT DISTINCT p.id, p.project_id, p.version, p.status, p.created_at,
              s.id AS student_id, s.full_name AS student_name
         FROM proofs p
         JOIN projects pr ON pr.id = p.project_id
         JOIN classes c ON c.project_id = pr.id
         JOIN students s ON s.class_id = c.id
        WHERE s.id = ANY($1::uuid[]) AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY p.created_at DESC`,
      [wards, user.client],
    );
    return { data: r.rows.map((p) => ({
      id: p.id, projectId: p.project_id, version: p.version, status: p.status,
      createdAt: p.created_at, studentId: p.student_id, studentName: p.student_name,
    })) };
  }

  /** GET /api/parent/attendance — the parent's wards' attendance records. */
  async attendance(user: AuthedUser, limit: number) {
    const wards = await this.wardIds(user);
    if (!wards.length) return { data: [] };
    const n = Math.min(Number(limit) || 60, 200);
    const r = await this.pool.query(
      `SELECT a.id, a.student_id, a.class_id, a.att_date, a.period, a.status,
              s.full_name AS student_name
         FROM attendance a
         JOIN students s ON s.id = a.student_id
        WHERE a.student_id = ANY($1::uuid[]) AND a.client_id = $2
        ORDER BY a.att_date DESC, s.full_name
        LIMIT ${n}`,
      [wards, user.client],
    );
    return { data: r.rows.map((a) => ({
      id: a.id, studentId: a.student_id, classId: a.class_id,
      date: a.att_date, period: a.period, status: a.status,
      studentName: a.student_name,
    })) };
  }

  /** GET /api/parent/calendar — no calendar/events table yet → honest empty. */
  async calendar() {
    return { data: [], meta: { available: false, reason: 'no-calendar-table' } };
  }

  /** GET /api/parent/notices — the school's notices addressed to this family. */
  async notices(user: AuthedUser) {
    const wards = await this.wardIds(user);
    // No ward resolved (phone not linked yet) → only full-school broadcasts, so
    // the parent still sees the school's announcements but never a
    // class/student-targeted notice that is not their family's.
    const wardList = wards.length ? wards : [];
    const r = await this.pool.query(
      `SELECT n.id, n.title, n.body, n.created_by, n.created_at, n.read_at,
              n.target_scope, n.attachments,
              n.push_enabled, n.voice_call_enabled
         FROM notices n
        WHERE n.client_id = $1 AND n.deleted_at IS NULL
          AND (
            n.target_scope = 'full_school'
            OR (n.target_scope = 'student' AND n.target_ids && $2::text[])
            OR (n.target_scope = 'class' AND EXISTS (
                  SELECT 1 FROM students s
                   WHERE s.id = ANY($2::uuid[]) AND s.client_id = $1
                     AND s.deleted_at IS NULL AND s.class_id::text = ANY(n.target_ids)))
          )
        ORDER BY n.created_at DESC`,
      [user.client, wardList],
    );
    return { data: r.rows.map((n) => ({
      id: n.id, title: n.title, body: n.body,
      createdBy: n.created_by, createdAt: n.created_at,
      // PUSH ROUND FIX (2026-12-20): the parent app needs the read state to
      // show an unread badge across sessions — `readAt` was simply missing here
      // while /school/notices already projected it.
      readAt: n.read_at ?? null,
      targetScope: n.target_scope ?? 'full_school',
      attachments: n.attachments ?? [],
      pushEnabled: n.push_enabled ?? false,
      voiceCallEnabled: n.voice_call_enabled ?? false,
    })) };
  }

  /**
   * GET /api/parent/wards/:id/profile — the child's OWN student record as the
   * parent may see it (the parent app's "Ward Dashboard → Details" table:
   * name, admission, class, roll, DOB, gender, blood group, guardian, address).
   *
   * Ward-scoped: the id MUST resolve through the same phone-bound ward set, so
   * a parent can never read another family's child (404, never 403 — no id
   * oracle) and never another school's data (client_id bound). This is the
   * parent-side replacement for `GET /student/profile?student_id=`, which D-88
   * deliberately refuses to parents.
   */
  async wardProfile(user: AuthedUser, wardId: string) {
    const wards = await this.wardIds(user);
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(wardId) || !wards.includes(wardId)) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }
    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.roll_no, s.full_name, s.profile, s.custom_fields,
              s.status, s.class_id, c.name AS class_name,
              (s.photo_asset_id IS NOT NULL) AS has_photo
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL`,
      [wardId, user.client],
    );
    const s = r.rows[0];
    if (!s) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    // Owner ruling 2026-12-20 (no review gate): the ward's CURRENT photo link.
    const photo = await currentStudentPhoto(this.pool, user.client!, wardId);
    const p = (s.profile ?? {}) as Record<string, any>;
    return {
      data: {
        id: s.id,
        fullName: s.full_name,
        admissionNo: s.admission_no,
        rollNo: s.roll_no,
        classId: s.class_id,
        // className: top-level from classes table OR profile JSONB 'class' (CSV upload)
        className: s.class_name ?? p.class ?? null,
        status: s.status,
        hasPhoto: !!s.has_photo || !!photo.id,
        photoUrl: photo.url,
        // Flat, prototype-shaped detail table (ward-dash "Details").
        dob: p.dob ?? null,
        gender: p.gender ?? null,
        bloodGroup: p.bloodGroup ?? p.blood_group ?? null,
        address: p.address ?? null,
        // CSV upload uses keys: father, mother, phone, school — fallback to prototype keys
        father: p.fatherName ?? p.father ?? p.guardian ?? null,
        mother: p.motherName ?? p.mother ?? null,
        phone: p.mobile ?? p.phone ?? null,
        school: p.school ?? null,
        validTill: (s.custom_fields ?? {}).valid_till ?? (s.custom_fields ?? {}).validity ?? null,
        profile: p,
        customFields: s.custom_fields ?? {},
      },
    };
  }

  /**
   * GET /api/parent/id-card-status — wards' photo/proof/id-card availability.
   *
   * Owner ruling 2026-12-21 (prototype wins): this row used to carry only
   * `hasPhoto`, so the parent home's "ID Card Status" summary rendered three red
   * "—" pills. Each ward now also carries the prototype's status labels
   * (`photoStatus` / `studentDataStatus` / `proofStatus` / `idCardStatus`,
   * parent_app_prototype.html:1787, :2053-2056) derived from real rows —
   * see `ward-status.ts` for the exact source of every value.
   */
  async idCardStatus(user: AuthedUser) {
    const wards = await this.wardIds(user);
    if (!wards.length) return { data: [] };
    const r = await this.pool.query(
      `SELECT s.id, s.full_name, s.admission_no, s.class_id, s.profile,
              s.custom_fields, s.print_release_status, s.photo_asset_id,
              (s.photo_asset_id IS NOT NULL) AS has_photo,
              c.name AS class_name
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.id = ANY($1::uuid[]) AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY s.full_name`,
      [wards, user.client],
    );
    const me = await this.pool.query(`SELECT full_name FROM users WHERE id = $1`, [user.sub]);
    const statuses = await wardStatuses(
      this.pool,
      user.client!,
      r.rows as any,
      this.forms,
      me.rows[0]?.full_name ?? null,
    );
    return { data: r.rows.map((w) => {
      const st = statuses.get(w.id);
      return {
        id: w.id,
        fullName: w.full_name,
        admissionNo: w.admission_no,
        className: w.class_name ?? null,
        hasPhoto: !!w.has_photo || !!st?.hasPhoto,
        photoUrl: st?.photoUrl ?? null,
        relation: st?.relation ?? null,
        photoStatus: st?.photoStatus ?? (w.has_photo ? 'Captured' : 'Pending'),
        studentDataStatus: st?.studentDataStatus ?? null,
        proofStatus: st?.proofStatus ?? null,
        proofVersion: st?.proofVersion ?? null,
        proofUpdatedAt: st?.proofUpdatedAt ?? null,
        idCardStatus: st?.idCardStatus ?? null,
        lastUpdated: st?.lastUpdated ?? null,
      };
    }) };
  }

  /**
   * GET /api/parent/corrections — wards' correction requests.
   *
   * D-89: the read is TENANT-bounded as well as ward/own-raised bounded. The
   * previous SQL (`WHERE student_id = ANY($1) OR raised_by = $2`) had no
   * `client_id` predicate, so a correction row that the caller had raised in a
   * DIFFERENT school (e.g. the user's `users.client_id` was re-pointed after a
   * transfer) was returned to them — a cross-tenant read of another school's
   * student name / field values / evidence ref.
   */
  async corrections(user: AuthedUser) {
    const wards = await this.wardIds(user);
    if (!wards.length) return { data: [] };
    const r = await this.pool.query(
      `SELECT id, student_id, class_id, project_id, field, old_value, new_value,
              evidence_ref, raised_by, raised_by_role, note, teacher_id, status,
              created_at, teacher_approved_at
         FROM correction_requests
        WHERE client_id = $3
          AND (student_id = ANY($1::uuid[]) OR raised_by = $2)
        ORDER BY created_at DESC`,
      [wards, user.sub, user.client],
    );
    return { data: r.rows.map((c) => ({
      id: c.id, studentId: c.student_id, classId: c.class_id,
      projectId: c.project_id, field: c.field, oldValue: c.old_value,
      newValue: c.new_value, evidenceRef: c.evidence_ref,
      raisedBy: c.raised_by, raisedByRole: c.raised_by_role,
      status: c.status, createdAt: c.created_at,
      teacherApprovedAt: c.teacher_approved_at,
    })) };
  }

  /** GET /api/parent/fees — no parent-fee invoice table yet → honest empty. */
  async fees() {
    return { data: [], meta: { available: false, reason: 'no-parent-fees-table' } };
  }

  /** GET /api/parent/social-cards — no social-cards table yet → honest empty. */
  async socialCards() {
    return { data: [], meta: { available: false, reason: 'no-social-cards-table' } };
  }

  /**
   * GET /api/parent/wards/:id/card-payload — the ward's ID-card payload, the
   * exact shape `GET /school/students/:id/card-payload` returns (only the Form
   * Settings `show:true` fields, the `hidden` keys, `missingRequired`, and the
   * project's selected `design`), so the parent app can render the child's card.
   *
   * Ward-scoped: the id MUST resolve through the caller's own ward set
   * (`parent_user_id` link or the phone contract), so another family's child is
   * 404 (no id oracle) and a non-parent role is 403 — never a widen.
   */
  async wardCardPayload(user: AuthedUser, wardId: string) {
    const wards = await this.wardIds(user);
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(wardId) || !wards.includes(wardId)) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }
    const r = await this.pool.query(
      `SELECT s.id, s.client_id, s.admission_no, s.roll_no, s.full_name, s.profile,
              s.custom_fields, c.name AS class_name, s.class_id
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        LIMIT 1`,
      [wardId, user.client],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    // Owner ruling 2026-12-20 (no review gate): the ward's CURRENT photo link.
    const photo = await currentStudentPhoto(this.pool, row.client_id ?? user.client!, wardId);
    const payload = await this.forms.buildStudentCardPayload(
      row.client_id ?? user.client!,
      row,
      'students',
      row.class_id ?? null,
      photo.url,
    );
    return { data: { ...payload, photoUrl: photo.url } };
  }

  /**
   * POST /api/parent/verify — the parent CONFIRMS the ward's data (the Verify
   * screen's "Approve details" / "Confirm information").
   *
   * Records WHO (parent_user_id), WHEN (created_at) and WHAT (proof_version +
   * fields snapshot) in the append-only `parent_verifications` table, then
   * appends a `parent_verified` card_events row (BW3) so the card tracker's
   * stage history shows the parent's confirmation. The LATEST row per ward is
   * the current verification state.
   *
   * Ward-scoped (same rule as wardProfile / wardCardPayload): the id MUST
   * resolve through the caller's own ward set, so another family's child is 404
   * (no id oracle) and a non-parent role is 403 — never a widen. `fields`
   * narrows the confirmation to a subset of the visible card-payload keys; when
   * omitted every `show:true` field is recorded as the confirmed snapshot.
   * `proof_version` is always read from the ward's class→project (the latest
   * proofs.version), never trusted from the body.
   */
  async verifyWard(user: AuthedUser, dto: { student_id: string; fields?: string[]; proof_version?: string; note?: string }) {
    const wards = await this.wardIds(user);
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(dto.student_id) || !wards.includes(dto.student_id)) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }
    const r = await this.pool.query(
      `SELECT s.id, s.client_id, s.admission_no, s.roll_no, s.full_name, s.profile,
              s.custom_fields, c.name AS class_name, s.class_id
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        LIMIT 1`,
      [dto.student_id, user.client],
    );
    const s = r.rows[0];
    if (!s) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    // WHAT version: the ward's class→project latest proof version (honest null).
    let proofVersion: number | null = null;
    if (s.class_id) {
      const pv = await this.pool.query(
        `SELECT MAX(p.version)::int AS v
           FROM proofs p
           JOIN classes c ON c.project_id = p.project_id
          WHERE c.id = $1`,
        [s.class_id],
      );
      proofVersion = pv.rows[0]?.v ?? null;
    }

    // WHAT fields: snapshot the visible card-payload fields (key/label/value).
    let fields: Array<{ key: string; label: string; value: unknown }> = [];
    try {
      const payload = await this.forms.buildStudentCardPayload(
        s.client_id ?? user.client!,
        s,
        'students',
        s.class_id ?? null,
      );
      fields = (payload?.fields ?? []).map((f: any) => ({ key: f.key, label: f.label, value: f.value ?? null }));
    } catch {
      fields = []; // honest-empty: form settings failed → record the confirmation without a field snapshot
    }
    if (Array.isArray(dto.fields) && dto.fields.length > 0) {
      const keys = new Set(dto.fields);
      fields = fields.filter((f) => keys.has(f.key));
    }

    const ins = await this.pool.query(
      `INSERT INTO parent_verifications (client_id, student_id, parent_user_id, proof_version, fields, note)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)
       RETURNING id, created_at`,
      [s.client_id, dto.student_id, user.sub, proofVersion, JSON.stringify(fields), dto.note ?? null],
    );
    const row = ins.rows[0];

    // BW3: the parent's confirmation is a card-stage event too (never throws).
    this.cardEvents?.recordCardEvent({
      studentId: dto.student_id,
      clientId: s.client_id,
      stage: 'parent_verified',
      status: 'verified',
      actorId: user.sub,
      note: dto.note ?? 'Parent confirmed ward details',
      meta: {
        verification_id: row.id,
        proof_version: proofVersion,
        field_keys: fields.map((f) => f.key),
      },
    });

    const who = await this.pool.query(`SELECT full_name FROM users WHERE id = $1`, [user.sub]);
    return {
      data: {
        id: row.id,
        studentId: dto.student_id,
        verified: true,
        verifiedAt: row.created_at,
        by: { id: user.sub, fullName: who.rows[0]?.full_name ?? null },
        proofVersion,
        fields,
        note: dto.note ?? null,
      },
    };
  }

  /**
   * GET /api/parent/wards/:id/verification — the ward's CURRENT verification
   * state (the LATEST `parent_verifications` row, client-bounded). A never
   * confirmed ward is an honest `{verified:false}` — not fabricated. Another
   * family's child → 404 (no id oracle).
   */
  async wardVerification(user: AuthedUser, wardId: string) {
    const wards = await this.wardIds(user);
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(wardId) || !wards.includes(wardId)) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }
    const r = await this.pool.query(
      `SELECT pv.id, pv.student_id, pv.parent_user_id, pv.proof_version, pv.fields, pv.note,
              pv.created_at, u.full_name AS parent_name
         FROM parent_verifications pv
         LEFT JOIN users u ON u.id = pv.parent_user_id
        WHERE pv.student_id = $1 AND pv.client_id = $2
        ORDER BY pv.created_at DESC, pv.id DESC
        LIMIT 1`,
      [wardId, user.client],
    );
    const v = r.rows[0];
    if (!v) {
      return {
        data: {
          verified: false,
          studentId: wardId,
          verifiedAt: null,
          by: null,
          proofVersion: null,
          fields: [],
          note: null,
        },
      };
    }
    return {
      data: {
        verified: true,
        id: v.id,
        studentId: v.student_id,
        verifiedAt: v.created_at,
        by: { id: v.parent_user_id, fullName: v.parent_name ?? null },
        proofVersion: v.proof_version,
        fields: v.fields ?? [],
        note: v.note ?? null,
      },
    };
  }

  /**
   * GET /api/parent/tickets — the caller's OWN raised tickets only, newest first.
   * `client_id = $1 AND raised_by = $2` (the token's own client + sub) guarantees
   * a parent never sees another parent's ticket.
   */
  async tickets(user: AuthedUser) {
    const clientId = user.client;
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT id, subject, detail, status, priority, created_at, updated_at
         FROM complaints
        WHERE client_id = $1 AND raised_by = $2 AND deleted_at IS NULL
        ORDER BY created_at DESC`,
      [clientId, user.sub],
    );
    return {
      data: r.rows.map((t) => ({
        id: t.id,
        subject: t.subject,
        detail: t.detail,
        status: t.status,
        priority: t.priority,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
      })),
    };
  }

  /**
   * POST /api/parent/tickets — file a ticket for the caller's OWN record.
   * `status = 'open'` is the `complaints` table's own default (migration 0016,
   * CHECK status IN ('open','resolved','closed')); priority is mapped from the
   * client-facing low/normal/high to the DB's Critical/High/Medium/Low.
   */
  async fileTicket(user: AuthedUser, dto: ParentTicketDto) {
    const clientId = user.client;
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const subject = String(dto?.subject ?? '').trim();
    if (!subject) throw new BadRequestException({ code: 'VALIDATION', message: 'subject is required' });
    if (subject.length > 200) throw new BadRequestException({ code: 'VALIDATION', message: 'subject must be at most 200 characters' });
    const detail = typeof dto.detail === 'string' ? dto.detail.trim() : null;
    if (detail !== null && detail.length > 2000) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'detail must be at most 2000 characters' });
    }
    const priority = toDbPriority(dto.priority);

    const r = await this.pool.query(
      `INSERT INTO complaints (client_id, raised_by, subject, detail, status, priority)
       VALUES ($1,$2,$3,$4,'open',$5)
       RETURNING id, subject, status, created_at`,
      [clientId, user.sub, subject, detail ?? null, priority],
    );
    const c = r.rows[0];
    return { id: c.id, subject: c.subject, status: c.status, createdAt: c.created_at };
  }
}
