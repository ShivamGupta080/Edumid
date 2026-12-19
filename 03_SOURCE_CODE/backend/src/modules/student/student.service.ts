import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { clientSettingEnabled } from '../settings/settings.service';

/** P1-4 module switch (owner D3 "c"): the whole student module sits behind this
 *  key, default ON, toggled by the Principal (existing `settings` table, P1-3 helpers). */
const STUDENT_MODULE_KEY = 'student_module.enabled';

/**
 * D-88: the `?student_id=` branch of the student console is a SCHOOL-WIDE PII
 * read (profile + custom_fields incl. guardian phone, attendance, authorised
 * documents, bus/driver details), so it is limited to school-authority roles
 * that C28 already allows sensitive student fields for: Principal, Vice
 * Principal (their campus), Super Principal, plus the platform `admin`.
 * C28 EXCLUDES `school_coordinator` from sensitive student fields
 * ("coordination-scope identifiers only ... no sensitive fields by default"),
 * and end-recipient roles read only their own surface: a student -> own record
 * (users.id = students.id), a parent -> `/parent/*` (wards by phone), a teacher
 * -> `/teacher/students` (`student.view`), staff -> `/staff/*`, driver ->
 * `/transport/driver/me`. A `super_admin` token that carries a client scope
 * bypasses the gate (most super_admin accounts have no client scope and are
 * refused earlier by `if (!user?.client) return null`).
 */
const STUDENT_CROSS_READ_ROLES = [
  'school_admin',
  'super_principal',
  'admin',
  'vice_principal',
] as const;

/** UUID format guard — a garbage id must 404, never raise a PG invalid-uuid 500. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(s: string | undefined | null): boolean {
  return !!s && UUID_RE.test(s);
}

/**
 * Student console read endpoints (student role app).
 *
 * The student app (Flutter) shows profile/timetable/events/documents/
 * transport/school-extras/social-cards. Only the profile has a backing table
 * (`students.profile` JSONB); the rest have NO backend table yet, so they
 * return an honest empty payload flagged `meta.available:false` — the same
 * real-or-honest-empty principle the web consoles follow. No fabricated rows.
 *
 * PII rule: a student resolves to their OWN record (user id = student id); a
 * school-authority role that C28 allows sensitive student fields for
 * (Principal / Vice Principal / Super Principal / platform admin) may view a
 * student of their own school via the optional `student_id` query; a student
 * may never view another student, and every other client-scoped role (parent,
 * staff, driver, teacher, coordinator) is refused — they have their own
 * surfaces (/parent, /staff, /transport/driver/me, /teacher/students, and the
 * coordinator's identifiers-only roster). D-88.
 */
@Injectable()
export class StudentService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Resolve the student a caller may read, strictly within their own client. */
  private async resolveStudentId(user: AuthedUser, requested?: string): Promise<string | null> {
    if (!user?.client) return null;
    const cid = user.client;
    if (requested) {
      // A non-student may view any student in their school; a student cannot.
      if (user.role === 'student') return null;
      // D-88: the cross-student branch is a school-wide PII read — role gate
      // FIRST, so 403 outranks any id/existence probe (no id oracle).
      if (
        user.role !== 'super_admin' &&
        !(STUDENT_CROSS_READ_ROLES as readonly string[]).includes(user.role ?? '')
      ) {
        throw new ForbiddenException({
          code: 'NOT_AUTHORISED',
          message:
            'The cross-student read is limited to the Principal, Vice Principal, Super Principal or platform Admin (C28)',
        });
      }
      if (!isUuid(requested)) return null;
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

  /** GET /api/student/profile — the student's own profile (personal/admission/guardians). */
  async profile(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.roll_no, s.full_name, s.profile, s.custom_fields,
              s.status, s.class_id, c.name AS class_name
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL`,
      [studentId, user.client],
    );
    const s = r.rows[0];
    if (!s) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    return {
      data: {
        id: s.id,
        fullName: s.full_name,
        admissionNo: s.admission_no,
        rollNo: s.roll_no,
        classId: s.class_id,
        className: s.class_name,
        status: s.status,
        profile: s.profile ?? {},
        customFields: s.custom_fields ?? {},
      },
    };
  }

  /**
   * GET /api/student/timetable — the student's OWN class/section timetable.
   *
   * Real `class_timetable` rows (migration 0046), own-class isolated: the query
   * joins the student's own class and filters `ct.client_id` to the caller's
   * campus (empty-not-leak). The module switch (`student_module.enabled`,
   * default ON) gates the whole section — OFF → `module-disabled`. An empty
   * result is honest-empty, never fabricated.
   */
  async timetable(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const clientId = user.client;
    if (!clientId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    if (!(await clientSettingEnabled(this.pool, clientId, STUDENT_MODULE_KEY))) {
      return { data: [], meta: { available: false, reason: 'module-disabled' } };
    }
    const r = await this.pool.query(
      `SELECT ct.id, ct.day_of_week, ct.period, ct.start_time, ct.end_time,
              ct.subject, ct.room, u.full_name AS teacher_name
         FROM class_timetable ct
         JOIN students s ON s.class_id = ct.class_id
         LEFT JOIN users u ON u.id = ct.teacher_id
        WHERE s.id = $1 AND ct.client_id = $2
        ORDER BY ct.day_of_week, COALESCE(ct.period, -1)`,
      [studentId, clientId],
    );
    const rows = r.rows.map((x) => ({
      id: x.id,
      dayOfWeek: x.day_of_week,
      period: x.period,
      startTime: x.start_time,
      endTime: x.end_time,
      subject: x.subject,
      room: x.room,
      teacherName: x.teacher_name,
    }));
    return {
      data: rows,
      meta: rows.length
        ? { available: true, count: rows.length }
        : { available: false, reason: 'no-timetable-rows' },
    };
  }

  /** GET /api/student/events — no events table yet → honest empty. */
  async events() {
    return { data: [], meta: { available: false, reason: 'no-events-table' } };
  }

  /**
   * GET /api/student/notices — the school notices addressed to THIS student.
   *
   * Real `notices` rows (migration 0061 targeting): a notice is visible when it
   * is a full-school broadcast, OR its `target_scope='student'` names this
   * student, OR its `target_scope='class'` names the student's own class.
   * `teacher`/`staff`-scoped notices are never returned to a student. Own-record
   * only (a student resolves to their own record; `?student_id` is refused by
   * `resolveStudentId`), and tenant-bounded to the caller's own campus.
   */
  async notices(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const clientId = user.client!;
    const r = await this.pool.query(
      `SELECT n.id, n.title, n.body, n.created_at, n.read_at, n.target_scope,
              n.attachments, n.push_enabled, n.voice_call_enabled
         FROM notices n
         JOIN students s ON s.id = $2 AND s.client_id = $1 AND s.deleted_at IS NULL
        WHERE n.client_id = $1 AND n.deleted_at IS NULL
          AND (
            n.target_scope = 'full_school'
            OR (n.target_scope = 'student' AND $2::text = ANY(n.target_ids))
            OR (n.target_scope = 'class' AND s.class_id::text = ANY(n.target_ids))
          )
        ORDER BY n.created_at DESC`,
      [clientId, studentId],
    );
    const rows = r.rows.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      createdAt: n.created_at,
      readAt: n.read_at ?? null,
      targetScope: n.target_scope ?? 'full_school',
      attachments: n.attachments ?? [],
      pushEnabled: n.push_enabled ?? false,
      voiceCallEnabled: n.voice_call_enabled ?? false,
    }));
    return {
      data: rows,
      meta: rows.length
        ? { available: true, count: rows.length }
        : { available: false, reason: 'no-notices' },
    };
  }

  /**
   * GET /api/student/documents — the student's school-permissioned documents.
   *
   * Real `student_documents` rows (migration 0046), own-record isolated and
   * tenant-scoped (empty-not-leak). Only `visibility='authorised'` rows are
   * returned — Restricted (incl. Transfer Certificate, §14 K13) stays hidden
   * from the student. The ID-card digital copy is ALWAYS surfaced first, as a
   * reference to the existing card pipeline (`/api/v1/student/id-card` + pdf) —
   * not a fabricated row. Module switch OFF → `module-disabled`.
   */
  async documents(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const clientId = user.client;
    if (!clientId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    if (!(await clientSettingEnabled(this.pool, clientId, STUDENT_MODULE_KEY))) {
      return { data: [], meta: { available: false, reason: 'module-disabled' } };
    }
    const r = await this.pool.query(
      `SELECT id, doc_kind, title, visibility, file_url, created_at
         FROM student_documents
        WHERE client_id = $1 AND student_id = $2
          AND visibility = 'authorised'
          AND deleted_at IS NULL
        ORDER BY created_at DESC`,
      [clientId, studentId],
    );
    const docs = r.rows.map((x) => ({
      id: x.id,
      docKind: x.doc_kind,
      title: x.title,
      visibility: x.visibility,
      url: x.file_url,
      createdAt: x.created_at,
    }));
    // The ID-card digital copy (with QR) is served from the existing card
    // projection/PDF pipeline — always surfaced, resolved by the endpoint.
    const idCard = {
      docKind: 'id_card',
      title: 'School ID Card',
      visibility: 'authorised',
      url: `/api/v1/student/id-card?student_id=${studentId}`,
      pdfUrl: `/api/v1/student/id-card/pdf?student_id=${studentId}`,
    };
    const data = [idCard, ...docs];
    return {
      data,
      meta: { available: true, count: data.length },
    };
  }

  /**
   * GET /api/student/transport — the student's OWN bus (safeguard 8 backend half).
   * Real data from the ACTIVE student_transport_assignment: route + driver +
   * trip status. Own-record isolated (a student cannot pass ?student_id — a
   * school-authority role may read one in their school, D-88); C22 — never another school.
   * NEVER the child's own GPS coordinates (no lat/lng/ts fields). A student
   * with no assignment -> honest { data: null, meta.available:false }.
   */
  async transport(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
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
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL`,
      [studentId, user.client],
    );
    const row = r.rows[0];
    if (!row || !row.route) {
      return { data: null, meta: { available: false, reason: 'no-assignment' } };
    }
    return {
      data: {
        studentId: row.student_id,
        studentName: row.student_name,
        route: row.route,
        driverId: row.driver_id ?? null,
        driverName: row.driver_name ?? null,
        vehicle: row.vehicle ?? null,
        tripActive: !!row.trip_active,
      },
      meta: { available: true },
    };
  }

  /** GET /api/student/school-extras — no school-extras table → honest empty. */
  async schoolExtras() {
    return { data: null, meta: { available: false, reason: 'no-school-extras-table' } };
  }

  /** GET /api/student/social-cards — no social-cards table → honest empty. */
  async socialCards() {
    return { data: [], meta: { available: false, reason: 'no-social-cards-table' } };
  }

  /**
   * GET /api/student/attendance — the student's OWN attendance marks.
   *
   * Real `attendance` rows (migration 0017), tenant-scoped to the caller's own
   * client and own-record isolated (a student resolves to user id = student id;
   * a non-student may read a student in their school via ?student_id, a student
   * never another student — resolveStudentId enforces both). An empty result
   * (no marks recorded yet for this student) is honest-empty, never fabricated.
   */
  async attendance(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const r = await this.pool.query(
      `SELECT id, att_date, period, status, previous_status, override_reason,
              marked_at
         FROM attendance
        WHERE student_id = $1 AND client_id = $2 AND deleted_at IS NULL
        ORDER BY att_date DESC, COALESCE(period, -1) ASC`,
      [studentId, user.client],
    );
    const rows = r.rows.map((x) => ({
      id: x.id,
      attDate: x.att_date,
      period: x.period,
      status: x.status,
      previousStatus: x.previous_status,
      overrideReason: x.override_reason,
      markedAt: x.marked_at,
    }));
    return {
      data: rows,
      meta: rows.length
        ? { available: true, count: rows.length }
        : { available: false, reason: 'no-attendance-rows' },
    };
  }

  /**
   * GET /api/student/reprints — reprint requests raised for the student's OWN
   * ID record (original_student_id = the student, C31).
   *
   * Real `reprint_requests` rows (migration 0021) whose original_student_id is
   * the caller's own student record, tenant-scoped to the caller's client. The
   * student sees only the status/reason/quantity of their own reprint — never
   * another student's, never the vendor/school cost fields (C38/C57 stay
   * approver-side). Empty result is honest-empty.
   */
  async reprints(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const r = await this.pool.query(
      `SELECT rr.id, rr.reason, rr.quantity, rr.status, rr.reject_reason,
              rr.created_at, rr.billed_at
         FROM reprint_requests rr
        WHERE rr.original_student_id = $1
          AND EXISTS (SELECT 1 FROM students s
                       WHERE s.id = rr.original_student_id AND s.client_id = $2)
        ORDER BY rr.created_at DESC`,
      [studentId, user.client],
    );
    const rows = r.rows.map((x) => ({
      id: x.id,
      reason: x.reason,
      quantity: x.quantity,
      status: x.status,
      rejectReason: x.reject_reason,
      createdAt: x.created_at,
      billedAt: x.billed_at,
    }));
    return {
      data: rows,
      meta: rows.length
        ? { available: true, count: rows.length }
        : { available: false, reason: 'no-reprint-rows' },
    };
  }
}
