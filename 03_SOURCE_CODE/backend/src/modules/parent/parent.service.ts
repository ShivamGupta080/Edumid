import { Inject, Injectable, ForbiddenException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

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
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Resolve the caller's ward ids by phone (parent role only). */
  private async wardIds(user: AuthedUser): Promise<string[]> {
    if (!user?.client) throw new ForbiddenException({ code: 'SCOPE', message: 'School scope required' });
    if (user.role !== 'parent') {
      throw new ForbiddenException({ code: 'ROLE', message: 'Parent role required' });
    }
    const u = await this.pool.query(`SELECT phone FROM users WHERE id = $1`, [user.sub]);
    const phone = (u.rows[0]?.phone ?? '') as string;
    if (!phone) return [];
    const r = await this.pool.query(
      `SELECT s.id FROM students s
        WHERE s.client_id = $1 AND s.deleted_at IS NULL
          AND s.custom_fields->>'parent_phone' = $2`,
      [user.client, phone],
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
    return {
      data: {
        id: u?.id ?? user.sub,
        fullName: u?.full_name ?? null,
        email: u?.email ?? null,
        phone: u?.phone ?? null,
        status: u?.status ?? null,
        role: user.role ?? null,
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

  /** GET /api/parent/notices — the school's notices, PR21-scoped to the parent's wards. */
  async notices(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT id, title, body, created_by, created_at, target_scope, target_ids
         FROM notices
        WHERE client_id = $1 AND deleted_at IS NULL
        ORDER BY created_at DESC`,
      [user.client],
    );
    // PR21: a parent sees full-school notices + notices targeting their wards
    // (student-scope) or a ward's class (class-scope).
    const w = await this.pool.query(
      `SELECT s.id, s.class_id
         FROM students s
        WHERE s.custom_fields->>'parent_phone' = (SELECT phone FROM users WHERE id = $1)
          AND s.deleted_at IS NULL`,
      [user.sub],
    );
    const wardIds = w.rows.map((r) => String(r.id));
    const classIds = w.rows.map((r) => r.class_id).filter(Boolean).map(String);
    const data = r.rows.filter((n) => {
      const scope = n.target_scope ?? 'full_school';
      const ids = (n.target_ids ?? []).map(String);
      if (scope === 'full_school') return true;
      if (scope === 'student') return wardIds.some((s) => ids.includes(s));
      if (scope === 'class') return classIds.some((c) => ids.includes(c));
      // teacher/staff-targeted notices are not for parents.
      return false;
    }).map((n) => ({
      id: n.id, title: n.title, body: n.body,
      createdBy: n.created_by, createdAt: n.created_at,
      targetScope: n.target_scope ?? 'full_school',
      targetIds: n.target_ids ?? [],
    }));
    return { data };
  }

  /** GET /api/parent/id-card-status — wards' photo/card availability. */
  async idCardStatus(user: AuthedUser) {
    const wards = await this.wardIds(user);
    if (!wards.length) return { data: [] };
    const r = await this.pool.query(
      `SELECT s.id, s.full_name, s.admission_no,
              (s.photo_asset_id IS NOT NULL) AS has_photo
         FROM students s
        WHERE s.id = ANY($1::uuid[]) AND s.client_id = $2 AND s.deleted_at IS NULL`,
      [wards, user.client],
    );
    return { data: r.rows.map((w) => ({
      id: w.id, fullName: w.full_name, admissionNo: w.admission_no,
      hasPhoto: w.has_photo,
    })) };
  }

  /** GET /api/parent/corrections — wards' correction requests. */
  async corrections(user: AuthedUser) {
    const wards = await this.wardIds(user);
    if (!wards.length) return { data: [] };
    const r = await this.pool.query(
      `SELECT id, student_id, class_id, project_id, field, old_value, new_value,
              evidence_ref, raised_by, raised_by_role, note, teacher_id, status,
              created_at, teacher_approved_at
         FROM correction_requests
        WHERE student_id = ANY($1::uuid[]) OR raised_by = $2
        ORDER BY created_at DESC`,
      [wards, user.sub],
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
}
