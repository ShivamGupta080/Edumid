import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { clientSettingEnabled } from '../settings/settings.service';
import { FormSettingsService } from '../forms/form-settings.service';
import { CardEventsService } from '../school/card-events.service';
import { currentStudentPhoto } from '../photos/student-photo';
import { computeNextStopEtaSeconds } from '../transport/transport-live.util';
import { StudentTicketDto } from './student-ticket.dto';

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

/** Stored priority values the `complaints` table accepts (migration 0016: CHECK priority IN ('Critical','High','Medium','Low')). */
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
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    /** Form Settings is the tenant's single source of truth for the card fields. */
    @Optional() private formSettings?: FormSettingsService,
    /** Append-only card history (optional so the unit specs can build the service bare). */
    @Optional() private cardEventsSvc?: CardEventsService,
  ) {}

  /** The Form Settings service, lazily built over the same pool (spec-friendly). */
  private get forms(): FormSettingsService {
    if (!this.formSettings) this.formSettings = new FormSettingsService(this.pool);
    return this.formSettings;
  }

  /** The card-history service, lazily built over the same pool. */
  private get cardHistory(): CardEventsService {
    if (!this.cardEventsSvc) this.cardEventsSvc = new CardEventsService(this.pool);
    return this.cardEventsSvc;
  }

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
    // Owner ruling 2026-12-20 (no review gate): the student's CURRENT photo link.
    const photo = await currentStudentPhoto(this.pool, user.client!, studentId);
    return {
      data: {
        id: s.id,
        fullName: s.full_name,
        admissionNo: s.admission_no,
        rollNo: s.roll_no,
        classId: s.class_id,
        className: s.class_name,
        status: s.status,
        hasPhoto: !!photo.id,
        photoUrl: photo.url,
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
      // `attachments` / `push_enabled` / `voice_call_enabled` arrived with the
      // push/notice migrations; on a campus whose `notices` table predates them
      // a plain column reference 500s the whole screen. `to_jsonb(n)` answers
      // NULL for an absent column, so the same row shape works on both schemas.
      `SELECT n.id, n.title, n.body, n.created_at, n.read_at, n.target_scope,
              to_jsonb(n) -> 'attachments'          AS attachments,
              to_jsonb(n) ->> 'push_enabled'        AS push_enabled,
              to_jsonb(n) ->> 'voice_call_enabled'  AS voice_call_enabled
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
      pushEnabled: n.push_enabled === true || n.push_enabled === 'true',
      voiceCallEnabled: n.voice_call_enabled === true || n.voice_call_enabled === 'true',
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
   * GET /api/student/tickets — the caller's OWN raised tickets only, newest first.
   * `client_id = $1 AND raised_by = $2` (the token's own client + sub) guarantees
   * a student never sees another student's ticket.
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
   * POST /api/student/tickets — file a ticket for the caller's OWN record.
   * `status = 'open'` is the `complaints` table's own default (migration 0016,
   * CHECK status IN ('open','resolved','closed')); priority is mapped from the
   * client-facing low/normal/high to the DB's Critical/High/Medium/Low.
   */
  async fileTicket(user: AuthedUser, dto: StudentTicketDto) {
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

  /**
   * GET /api/student/attendance — the student's OWN attendance marks.
   *
   * Real `attendance` rows (migration 0017), tenant-scoped to the caller's own
   * client and own-record isolated (a student resolves to user id = student id;
   * a non-student may read a student in their school via ?student_id, a student
   * never another student — resolveStudentId enforces both). An empty result
   * (no marks recorded yet for this student) is honest-empty, never fabricated.
   */
  async attendance(user: AuthedUser, requestedStudentId?: string, month?: string) {
    // Optional month filter (YYYY-MM) — the prototype's month chips. A
    // malformed value is a 400 BEFORE any lookup (no DB work, no id probe).
    const m = (month ?? '').trim();
    if (m && !/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'month must be YYYY-MM (e.g. 2026-12)',
      });
    }
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const r = await this.pool.query(
      `SELECT id, att_date, period, status, previous_status, override_reason,
              marked_at
         FROM attendance
        WHERE student_id = $1 AND client_id = $2 AND deleted_at IS NULL
          AND ($3::text IS NULL OR to_char(att_date, 'YYYY-MM') = $3)
        ORDER BY att_date DESC, COALESCE(period, -1) ASC`,
      [studentId, user.client, m || null],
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
    const summary = await this.attendanceSummary(studentId, user.client!);
    return {
      data: rows,
      meta: {
        available: rows.length > 0,
        count: rows.length,
        month: m || null,
        months: summary.months,
        term: summary.term,
        leaveSupported: false,
        reason: rows.length ? undefined : m ? 'no-attendance-rows-for-month' : 'no-attendance-rows',
      },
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

  /**
   * GET /api/student/home — the student app's ONE dashboard read (prototype
   * `student_app_hermes.html` → `screenStudent()`): hero identity, ID-card
   * status flow, attendance summary (term ring + monthly bars), the latest
   * notices, upcoming events, achievements count, the own-bus card and today's
   * timetable periods.
   *
   * Every block is REAL-or-honest-empty from the same tables the section
   * endpoints use — no sample data. A block with no backing row returns null /
   * an empty list with its own `available` flag; the client renders `—`.
   */
  async home(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const clientId = user.client!;

    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.roll_no, s.full_name, s.status, s.class_id,
              s.profile, c.name AS class_name, cl.name AS school_name,
              cl.school_code
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
         LEFT JOIN clients cl ON cl.id = s.client_id
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        LIMIT 1`,
      [studentId, clientId],
    );
    const s = r.rows[0];
    if (!s) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    const photo = await currentStudentPhoto(this.pool, clientId, studentId);
    const attendance = await this.attendanceSummary(studentId, clientId);
    const idCard = await this.idCardStatus(studentId, clientId, !!photo.id);

    // Notices: the caller's own addressed notices (same query as /student/notices).
    const noticesRes = await this.notices(user, requestedStudentId);
    const notices = noticesRes.data.slice(0, 3).map((n: any) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      createdAt: n.createdAt,
      readAt: n.readAt,
      targetScope: n.targetScope,
    }));
    const unread = noticesRes.data.filter((n: any) => !n.readAt).length;

    const transportRes = await this.transport(user, requestedStudentId);
    const timetable = await this.todayTimetable(studentId, clientId);
    const fees = await this.feeConfig(clientId);

    return {
      data: {
        student: {
          id: s.id,
          fullName: s.full_name,
          admissionNo: s.admission_no,
          rollNo: s.roll_no,
          classId: s.class_id,
          className: s.class_name,
          status: s.status,
          schoolName: s.school_name,
          schoolCode: s.school_code,
          hasPhoto: !!photo.id,
          photoUrl: photo.url,
        },
        idCard,
        attendance,
        notices: {
          items: notices,
          unread,
          total: noticesRes.data.length,
        },
        events: { items: [], available: false, reason: 'no-events-table' },
        achievements: { count: 0, shared: 0, available: false, reason: 'no-social-cards-table' },
        transport: transportRes.data ?? null,
        timetable,
        fees,
      },
      meta: { available: true, generatedAt: new Date().toISOString() },
    };
  }

  /**
   * The student's attendance roll-up: per-month totals (the prototype's month
   * chips + 4 stat tiles) and the term figure behind the home ring.
   *
   * `attendance.status` is CHECK-limited to present|absent|late (migration
   * 0017) — there is no 'leave' state in the schema, so `leave` is reported as
   * 0 with `leaveSupported:false` instead of inventing rows.
   */
  private async attendanceSummary(studentId: string, clientId: string) {
    const r = await this.pool.query(
      `SELECT to_char(att_date, 'YYYY-MM') AS month,
              COUNT(*) FILTER (WHERE status = 'present') AS present,
              COUNT(*) FILTER (WHERE status = 'absent')  AS absent,
              COUNT(*) FILTER (WHERE status = 'late')    AS late,
              COUNT(DISTINCT att_date)                   AS working_days
         FROM attendance
        WHERE student_id = $1 AND client_id = $2 AND deleted_at IS NULL
        GROUP BY 1
        ORDER BY 1 DESC`,
      [studentId, clientId],
    );
    const months = r.rows.map((x) => {
      const present = Number(x.present);
      const absent = Number(x.absent);
      const late = Number(x.late);
      const marks = present + absent + late;
      return {
        month: x.month,
        present,
        absent,
        late,
        leave: 0,
        workingDays: Number(x.working_days),
        marks,
        percent: marks ? Math.round((present / marks) * 100) : null,
      };
    });
    const totals = months.reduce(
      (a, m) => ({
        present: a.present + m.present,
        absent: a.absent + m.absent,
        late: a.late + m.late,
        marks: a.marks + m.marks,
      }),
      { present: 0, absent: 0, late: 0, marks: 0 },
    );
    return {
      months,
      term: {
        present: totals.present,
        absent: totals.absent,
        late: totals.late,
        leave: 0,
        marks: totals.marks,
        workingDays: months.reduce((a, m) => a + m.workingDays, 0),
        percent: totals.marks ? Math.round((totals.present / totals.marks) * 100) : null,
      },
      leaveSupported: false,
      available: months.length > 0,
      reason: months.length ? undefined : 'no-attendance-rows',
    };
  }

  /**
   * The ID-card status flow shown on the student home + Digital ID screen.
   * The prototype's five steps are Photo Pending → Proof Pending → Approved →
   * Printing → Delivered; the CURRENT step is derived from the append-only
   * `card_events` history (latest stage) and, when no event exists yet, from
   * whether an approved photo is on file. `pendingReprints` counts the
   * student's own `reprint_requests` still in `pending`.
   */
  private async idCardStatus(studentId: string, clientId: string, hasPhoto: boolean) {
    const STEPS = ['photo', 'proof', 'approved', 'printing', 'delivered'] as const;
    const LABELS: Record<string, string> = {
      photo: 'Photo Pending',
      proof: 'Proof Pending',
      approved: 'Approved',
      printing: 'Printing',
      delivered: 'Delivered',
    };
    const ev = await this.pool.query(
      `SELECT stage, status, note, created_at
         FROM card_events
        WHERE student_id = $1 AND client_id = $2
        ORDER BY created_at DESC
        LIMIT 1`,
      [studentId, clientId],
    );
    const latest = ev.rows[0] ?? null;
    const stage = mapCardStage(latest?.stage ?? null, hasPhoto);

    const rp = await this.pool.query(
      `SELECT COUNT(*) FILTER (WHERE status = 'pending') AS pending
         FROM reprint_requests
        WHERE original_student_id = $1
          AND EXISTS (SELECT 1 FROM students s
                       WHERE s.id = reprint_requests.original_student_id
                         AND s.client_id = $2)`,
      [studentId, clientId],
    );

    const idx = STEPS.indexOf(stage as (typeof STEPS)[number]);
    return {
      stage,
      stageLabel: LABELS[stage] ?? '—',
      status: latest?.status ?? null,
      hasPhoto,
      pendingReprints: Number(rp.rows[0]?.pending ?? 0),
      lastEventAt: latest?.created_at ?? null,
      steps: STEPS.map((k, i) => ({
        key: k,
        label: LABELS[k],
        state: i < idx ? 'done' : i === idx ? 'current' : 'todo',
      })),
      available: !!latest || hasPhoto,
      reason: !latest && !hasPhoto ? 'no-card-events' : undefined,
    };
  }

  /** Today's class periods (class_timetable, 0=Sun..6=Sat per migration 0046). */
  private async todayTimetable(studentId: string, clientId: string) {
    const r = await this.pool.query(
      `SELECT ct.period, ct.start_time, ct.end_time, ct.subject, ct.room,
              u.full_name AS teacher_name
         FROM class_timetable ct
         JOIN students s ON s.class_id = ct.class_id
         LEFT JOIN users u ON u.id = ct.teacher_id
        WHERE s.id = $1 AND ct.client_id = $2
          AND ct.day_of_week = EXTRACT(DOW FROM CURRENT_DATE)::int
        ORDER BY COALESCE(ct.period, -1)`,
      [studentId, clientId],
    );
    const periods = r.rows.map((x) => ({
      period: x.period,
      startTime: x.start_time,
      endTime: x.end_time,
      subject: x.subject,
      room: x.room,
      teacherName: x.teacher_name,
    }));
    return {
      today: periods,
      dayOfWeek: new Date().getDay(),
      available: periods.length > 0,
      reason: periods.length ? undefined : 'no-timetable-rows',
    };
  }

  /** The school's own fee-payment block (UPI id / amount / QR / pay link). */
  private async feeConfig(clientId: string) {
    const r = await this.pool.query(
      `SELECT key, value FROM settings
        WHERE scope = 'client'
          AND scope_id IS NOT DISTINCT FROM $1::uuid
          AND role_key IS NULL
          AND key IN ('vcard_profile', 'vcard_extras')`,
      [clientId],
    );
    const byKey: Record<string, any> = {};
    for (const row of r.rows) byKey[row.key] = row.value ?? {};
    // vcard_profile is canonical; vcard_extras is the legacy mirror.
    const v = byKey.vcard_profile ?? byKey.vcard_extras ?? {};
    const upiId = String(v.upiId ?? '').trim();
    const feeAmount = String(v.feeAmount ?? '').trim();
    const paymentLink = String(v.paymentLink ?? '').trim();
    const feeQr = String(v.feeQr ?? '').trim();
    const configured = !!(upiId || feeAmount || paymentLink || feeQr);
    let upiLink: string | null = null;
    if (upiId) {
      const amt = feeAmount.replace(/[^0-9.]/g, '');
      upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&cu=INR${amt ? `&am=${amt}` : ''}`;
    }
    return { upiId, feeAmount, paymentLink, feeQr, upiLink, configured };
  }

  /**
   * GET /api/student/fees — the student's fee surface.
   *
   * The prototype renders a SCHOOL-level fee block (UPI id / amount / QR / pay
   * link, from the school's configured V-Card extras) — that part is real. A
   * per-student fee ledger does NOT exist in the schema (`payments` is the
   * ID-card print-order ledger, never a school fee), so `dues`, `ledger` and
   * `payments` are honest-empty rather than fabricated amounts.
   */
  async fees(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const clientId = user.client!;
    const config = await this.feeConfig(clientId);
    return {
      data: {
        studentId,
        school: config,
        dues: null,
        ledger: [],
        payments: [],
      },
      meta: {
        available: false,
        reason: 'no-fee-ledger',
        paymentConfigAvailable: config.configured,
      },
    };
  }

  /**
   * GET /api/student/results — marks/results view.
   *
   * There is NO exam/marks/results table in the schema (checked against
   * migrations 0001..0081), so this is honest-empty — the screen renders `—`
   * and the gap stays a backend task. Never a fabricated grade.
   */
  async results(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    return { data: [], meta: { available: false, reason: 'no-exam-results-table' } };
  }

  /**
   * GET /api/student/bus — the student app's Live-tracking screen data
   * (prototype `screenBus()`): route/vehicle/driver, honest trip status
   * (active|stale|no_signal), the last REAL GPS fix (null unless fresh),
   * ordered route stops when the school recorded them, and the ETA.
   *
   * Deliberately self-contained (no `clients.lat/lng`, no `route_stops` hard
   * dependency): a campus whose schema predates migration 0081 still answers
   * honestly with `stops: []` + `etaSeconds: null` instead of a 500.
   */
  async bus(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const clientId = user.client!;
    const r = await this.pool.query(
      `SELECT s.id AS student_id, s.full_name AS student_name,
              sta.route, sta.driver_id,
              d.name AS driver_name, d.mobile AS driver_mobile, d.vehicle,
              l.lat, l.lng, l.speed, l.heading, l.ts,
              EXTRACT(EPOCH FROM (now() - l.ts)) AS age_seconds,
              EXISTS (SELECT 1 FROM trips t
                       WHERE t.driver_id = sta.driver_id
                         AND t.client_id = s.client_id
                         AND t.status = 'active') AS trip_active
         FROM students s
         LEFT JOIN student_transport_assignments sta
           ON sta.student_id = s.id AND sta.active = TRUE
         LEFT JOIN transport_drivers d ON d.id = sta.driver_id
         LEFT JOIN driver_locations l ON l.driver_id = d.id
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        LIMIT 1`,
      [studentId, clientId],
    );
    const row = r.rows[0];
    if (!row || !row.route) {
      return { data: null, meta: { available: false, reason: 'no-assignment' } };
    }
    const STALE_SECONDS = 120;
    const age = row.age_seconds != null ? Number(row.age_seconds) : null;
    const tripActive = !!row.trip_active;
    let status: 'active' | 'stale' | 'no_signal' = 'no_signal';
    if (tripActive && row.ts != null && age !== null && age <= STALE_SECONDS) status = 'active';
    else if (tripActive && row.ts != null && age !== null) status = 'stale';

    // Route stops are an additive table (migration 0081) — only read when present.
    let stops: any[] = [];
    const hasStops = await this.pool.query(`SELECT to_regclass('public.route_stops') AS t`);
    if (hasStops.rows[0]?.t) {
      const sr = await this.pool.query(
        `SELECT name, lat, lng, pickup, drop_time FROM route_stops
          WHERE client_id = $1 AND route = $2 ORDER BY stop_order`,
        [clientId, row.route],
      );
      stops = sr.rows;
    }
    const etaSeconds =
      status === 'active'
        ? computeNextStopEtaSeconds(
            Number(row.lat),
            Number(row.lng),
            row.speed != null ? Number(row.speed) : null,
            stops,
          )
        : null;

    return {
      data: {
        studentId: row.student_id,
        studentName: row.student_name,
        route: row.route,
        vehicle: row.vehicle ?? null,
        driverId: row.driver_id ?? null,
        driverName: row.driver_name ?? null,
        driverMobile: row.driver_mobile ?? null,
        status,
        tripActive,
        lastFixAt: row.ts ?? null,
        fix:
          status === 'active'
            ? {
                lat: Number(row.lat),
                lng: Number(row.lng),
                speed: row.speed != null ? Number(row.speed) : null,
                heading: row.heading != null ? Number(row.heading) : null,
                recordedAt: row.ts ?? null,
                ageSeconds: age,
              }
            : null,
        stops: stops.map((x) => ({
          name: x.name,
          lat: x.lat,
          lng: x.lng,
          pickup: x.pickup ?? null,
          dropTime: x.drop_time ?? null,
        })),
        etaSeconds,
      },
      meta: {
        available: true,
        stopsAvailable: stops.length > 0,
        reason: stops.length ? undefined : 'no-route-stops',
      },
    };
  }

  // ────────────── ID-card self-service (student role, own record only) ──────────────

  /**
   * The caller's OWN student row (with its class) — the ONE resolver the card
   * self-service routes use. A student user is linked to `students` either by
   * `students.id = users.id` (D-021 provisioning) or by the newer
   * `students.user_id` column (migration 0074); both are accepted so a
   * re-provisioned login still resolves. Tenant-bounded to the token campus.
   */
  private async ownStudentRow(
    user: AuthedUser,
  ): Promise<{ id: string; client_id: string; class_id: string | null } | null> {
    if (!user?.client || !user?.sub) return null;
    const r = await this.pool.query(
      `SELECT s.id, s.client_id, s.class_id
         FROM students s
        WHERE (s.id = $1 OR s.user_id = $1) AND s.client_id = $2 AND s.deleted_at IS NULL
        LIMIT 1`,
      [user.sub, user.client],
    );
    return r.rows[0] ?? null;
  }

  /**
   * Resolve the student a STUDENT caller may read for the card payload/history:
   * always their OWN record. `requested` (an optional `?student_id=`) is
   * accepted only when it names that same record — any other id is a hard 403
   * (`NOT_AUTHORISED`), thrown before any existence lookup so a student cannot
   * probe other ids. Non-student roles are refused here: they have their own
   * scoped surfaces (`/school/students/:id/card-payload`, `/parent/wards/:id/...`).
   */
  private async resolveOwnCardStudent(user: AuthedUser, requested?: string) {
    if (user?.role !== 'student') {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'This surface serves the student\'s own ID card; use /school/students/:id/card-payload or /parent/wards/:id/card-payload',
      });
    }
    const own = await this.ownStudentRow(user);
    if (!own) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    if (requested && requested !== own.id && requested !== user.sub) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'A student may only read their own ID card',
      });
    }
    return own;
  }

  /**
   * GET /api/student/id-card/payload — the SAME payload
   * `GET /school/students/:id/card-payload` serves, resolved from the token:
   * ONLY the school's Form Settings `show:true` fields (+ `hidden` keys, the
   * `missingRequired` list, and the project's selected `design`). Owner rule
   * 2026-12-19: the tenant Form Settings document is the single source of
   * truth — a field switched off there never reaches the card.
   */
  async cardPayload(user: AuthedUser, requestedStudentId?: string) {
    const own = await this.resolveOwnCardStudent(user, requestedStudentId);
    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.roll_no, s.full_name, s.profile, s.custom_fields,
              c.name AS class_name, s.class_id
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        LIMIT 1`,
      [own.id, own.client_id],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    // Owner ruling 2026-12-20 (no review gate): the student's CURRENT photo link.
    const photo = await currentStudentPhoto(this.pool, own.client_id, own.id);
    const payload = await this.forms.buildStudentCardPayload(
      own.client_id,
      row,
      'students',
      row.class_id ?? own.class_id ?? null,
      photo.url,
    );
    return { data: { ...payload, photoUrl: photo.url } };
  }

  /**
   * GET /api/student/id-card/events — the caller's OWN card stage history, the
   * student-scoped mirror of `GET /school/students/:id/card-events` (same row
   * shape). The staff identity of an actor is NOT exposed to an end recipient:
   * `actorId`/`actorName` are null here, stage/status/note/time are real rows.
   */
  async cardEvents(user: AuthedUser, requestedStudentId?: string) {
    const own = await this.resolveOwnCardStudent(user, requestedStudentId);
    const rows = await this.cardHistory.listForStudent(own.id, own.client_id);
    return { data: rows, meta: { count: rows.length } };
  }

  /**
   * POST /api/student/id-card/reprint — the prototype's "New reprint request"
   * (student_app_prototype.html → Reprint Requests → reason + quantity +
   * optional note). It reuses the EXISTING reprint pipeline
   * (`reprint_requests` + `reprint_audit`, C31/C38) with
   * `request_channel='app'` and `requester_role='student'`, so the request lands
   * in the school's own reprint ledger for the Principal to endorse/approve.
   * `card_events` records `reprint / reprint_requested` for the tracker.
   *
   * The prototype's reason list maps to the schema's canonical codes
   * (lost_damaged | changed_photo | school_data_error | other); the student's
   * own words are kept verbatim in `sub_reason`.
   */
  async requestReprint(user: AuthedUser, dto: StudentReprintDto) {
    const own = await this.resolveOwnCardStudent(user);
    const reason = String(dto?.reason ?? '').trim();
    if (reason.length < 5) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'reason is required (min 5 characters) — e.g. "Damaged card"',
      });
    }
    const quantity = dto?.quantity === undefined || dto?.quantity === null ? 1 : Number(dto.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'quantity must be an integer 1..5' });
    }
    const note = typeof dto?.note === 'string' && dto.note.trim() ? dto.note.trim() : null;

    // The originating print order, when the student's class project has one.
    // An order-less request is legitimate (the card may not be in an order yet);
    // reprint_requests.order_id is nullable for that case (migration 0075).
    const ord = await this.pool.query(
      `SELECT po.id AS order_id, po.project_id
         FROM students s
         JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
         JOIN print_orders po ON po.project_id = c.project_id
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY po.created_at DESC
        LIMIT 1`,
      [own.id, own.client_id],
    );
    const order = ord.rows[0] ?? null;
    const cls = await this.pool.query(
      `SELECT c.project_id FROM students s
         JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        LIMIT 1`,
      [own.id, own.client_id],
    );
    const projectId =
      order?.project_id ??
      cls.rows[0]?.project_id ??
      // No class/project on the record: fall back to the caller's own school's
      // newest project so the request still lands in that school's ledger
      // (reprint_requests.project_id + the ledger's project→client scope).
      (
        await this.pool.query(
          `SELECT id FROM projects WHERE client_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1`,
          [own.client_id],
        )
      ).rows[0]?.id ??
      null;
    const canonical = canonicalReprintReason(reason);

    const insert = async (withRole: boolean) =>
      this.pool.query(
        withRole
          ? `INSERT INTO reprint_requests
               (order_id, project_id, original_student_id, reason, quantity, requester_id, status,
                request_channel, sub_reason, requester_role)
             VALUES ($1,$2,$3,$4,$5,$6,'pending','app',$7,'student')
             RETURNING id, order_id, project_id, reason, quantity, status, sub_reason, created_at`
          : `INSERT INTO reprint_requests
               (order_id, project_id, original_student_id, reason, quantity, requester_id, status,
                request_channel, sub_reason)
             VALUES ($1,$2,$3,$4,$5,$6,'pending','app',$7)
             RETURNING id, order_id, project_id, reason, quantity, status, sub_reason, created_at`,
        [order?.order_id ?? null, projectId, own.id, canonical, quantity, user.sub, note ?? reason],
      );
    let row: any;
    try {
      row = (await insert(true)).rows[0];
    } catch {
      // Pre-0075 database (no requester_role column): keep the request, drop the role.
      row = (await insert(false)).rows[0];
    }

    await this.pool.query(
      `INSERT INTO reprint_audit (reprint_id, action, actor_id, from_status, to_status, detail)
       VALUES ($1,'create',$2,NULL,'pending',$3::jsonb)`,
      [row.id, user.sub, JSON.stringify({ reason: canonical, quantity, channel: 'app', requester_role: 'student', note })],
    );
    await this.cardHistory.recordCardEvent({
      studentId: own.id,
      clientId: own.client_id,
      stage: 'reprint',
      status: 'reprint_requested',
      actorId: user.sub,
      note: `${reason} ×${quantity}`,
    });

    return {
      data: {
        id: row.id,
        orderId: row.order_id ?? null,
        projectId: row.project_id ?? null,
        originalStudentId: own.id,
        reason: row.reason,
        reasonText: reason,
        quantity: row.quantity,
        status: row.status,
        requestChannel: 'app',
        requesterRole: 'student',
        note: row.sub_reason ?? null,
        createdAt: row.created_at,
      },
    };
  }
}

/** POST /student/id-card/reprint body (prototype: reason + quantity + note). */
export interface StudentReprintDto {
  reason?: string;
  quantity?: number;
  note?: string;
}

/**
 * The prototype's free-text reason → the schema's canonical reprint reason
 * (reprint_requests.reason CHECK). Never invents a code the DB rejects.
 */
export function canonicalReprintReason(reason: string): string {
  const r = reason.toLowerCase();
  if (r.includes('damag') || r.includes('lost') || r.includes('torn')) return 'lost_damaged';
  if (r.includes('photo')) return 'changed_photo';
  if (r.includes('name') || r.includes('correct') || r.includes('detail') || r.includes('data') || r.includes('wrong')) {
    return 'school_data_error';
  }
  return 'other';
}

/**
 * Map the append-only `card_events` stage text onto the prototype's five-step
 * card flow (Photo Pending → Proof Pending → Approved → Printing → Delivered).
 * With no event at all the step is derived from the photo on file — an
 * approved photo means the card is at least past "Photo Pending".
 */
export function mapCardStage(stage: string | null, hasPhoto: boolean): string {
  const s = (stage ?? '').toLowerCase();
  if (s.includes('deliver')) return 'delivered';
  if (s.includes('print') || s.includes('dispatch')) return 'printing';
  if (s.includes('approv') || s.includes('proof')) return s.includes('proof') ? 'proof' : 'approved';
  if (s.includes('photo')) return 'photo';
  if (s.includes('reprint') || s.includes('sent')) return 'proof';
  return hasPhoto ? 'proof' : 'photo';
}
