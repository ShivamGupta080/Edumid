import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import {
  ATTENDANCE_STATUSES,
  AttendanceStatus,
  AttendanceSummaryQuery,
  BulkMarkDto,
  OverrideAttendanceDto,
  ScanMarkDto,
  ScanFaceDto,
  RecognizeFaceDto,
} from './attendance.dto';
import { verifyCardToken } from '../student-identity/card-token';
import { FaceRecognitionService } from './face-recognition.service';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Roles holding school-wide (Principal-level) attendance authority (C16/C34):
 * school_admin IS the campus Principal (existing convention), super_principal /
 * admin are platform oversight, vice_principal may override when delegated
 * (C88). These roles are NOT class-scoped — they see the whole school.
 */
const SCHOOL_WIDE_ROLES = new Set(['school_admin', 'super_principal', 'vice_principal', 'admin']);

/**
 * D-82: roles whose attendance READ is school-wide. `school_coordinator` belongs
 * here for READS ONLY — the coordinator app's attendance tiles are a school-wide
 * view (coordinator_screens.dart sums every class), and the coordinator holds no
 * `user_classes` rows (those are written for `teacher` only), so the
 * assigned-classes path would hand it a fabricated zero. Write authority stays
 * governed by SCHOOL_WIDE_ROLES, so the coordinator can still only mark the
 * classes it is assigned (C16/C34 unchanged).
 */
const SCHOOL_WIDE_READ_ROLES = new Set([...SCHOOL_WIDE_ROLES, 'school_coordinator']);


/**
 * D-82 (security, D-75 class): roles that hold ANY attendance surface at all.
 * The attendance reads used to be `@RequireScope('client')`-only in the
 * controller and class-filtered (never role-gated) in the service, so an
 * end-recipient token — student, parent, driver — that carries a `client` claim
 * and owns NO user_classes rows fell through to a NULL class filter and read the
 * SCHOOL-WIDE per-class present/absent/late summary. The attendance surface
 * belongs to the school office, the class/subject teacher (assigned classes) and
 * the staff member marking the gate; end recipients never read it. Own-row
 * student/parent attendance is served elsewhere, not by this module.
 */
const ATTENDANCE_READ_ROLES = new Set([
  'school_admin',
  'super_principal',
  'vice_principal',
  'admin',
  'school_coordinator',
  'teacher',
  'staff',
]);


/**
 * Attendance (C16/C34, PRS §15.3 + §17 data model).
 *
 * Rules implemented EXACTLY as approved:
 *  • Class Teacher marks DAILY attendance for ASSIGNED classes.
 *  • Subject Teacher marks only ASSIGNED SUBJECT PERIODS when period-wise is
 *    enabled.
 *  • Principal views school-wide attendance and performs AUDITED overrides.
 *  • Unassigned Teachers have NO roster / attendance access.
 *  • Every override records timestamp, previous value, new value and reason.
 *
 * ASSIGNED-CLASS SCOPING (what is actually enforced) — see resolveMarkableClasses():
 * the PRS `teacher_assignments` table does NOT exist in 04_DATABASE. The
 * approved ABAC attribute table `user_classes` (migration 0012, "which classes a
 * Teacher/Coordinator may touch") is the existing assignment mechanism, so a
 * Class Teacher is scoped by the classes assigned to them there. A caller with
 * NO `user_classes` rows (an unassigned teacher) is DENIED (C16) rather than
 * trusted. `classes` is project-scoped (no client_id column), so the school
 * tenant is resolved by joining projects.client_id.
 *
 * SUBJECT-TEACHER LIMITATION (recorded, not silently dropped): user_classes has
 * no subject/period column, so "only assigned subject periods" cannot be
 * resolved per-subject today. A period-wise mark is still class-scoped through
 * the same assignment check; the period is recorded, but subject-level narrowing
 * needs a subject dimension that is not migrated yet.
 *
 * TENANT ISOLATION: client_id always comes from the VERIFIED token (never a
 * body/query id). A foreign class_id / attendance id resolves to nothing in the
 * caller's own school and returns 404 — never another tenant's rows.
 */
@Injectable()
export class AttendanceService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly faceRecognition: FaceRecognitionService,
  ) {}

  /** Resolve the caller's own live school id (empty-not-leak if none). */
  private async resolveClient(user: AuthedUser): Promise<string | null> {
    if (!user?.client) return null;
    const r = await this.pool.query(
      `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`,
      [user.client],
    );
    return r.rows[0]?.id ?? null;
  }

  /** Whether the caller holds school-wide (Principal-level) attendance authority. */
  private isSchoolWide(user: AuthedUser): boolean {
    return SCHOOL_WIDE_ROLES.has(user?.role ?? '');
  }

  /**
   * D-82: whether the caller's attendance READ covers the whole school (adds the
   * coordinator to the write-authority set — see SCHOOL_WIDE_READ_ROLES).
   */
  private isSchoolWideRead(user: AuthedUser): boolean {
    return SCHOOL_WIDE_READ_ROLES.has(user?.role ?? '');
  }

  /**
   * D-82: deny BEFORE any query — only a role with an attendance surface may read
   * attendance (no id/existence oracle, and no school-wide fallback for a role
   * that has no markable classes). `super_admin` (platform owner) is admitted but
   * is not school-wide here: without a client claim it still gets the pre-existing
   * NO_CLIENT_SCOPE, exactly as before this fix.
   */
  private assertAttendanceReader(user: AuthedUser): void {
    if (user?.role === 'super_admin') return;
    if (!user || !ATTENDANCE_READ_ROLES.has(user.role)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only school staff roles may read attendance',
      });
    }
  }


  /**
   * Classes the caller may act on (C16/C34). School-wide roles → every class of
   * their OWN school. Everyone else → only their `user_classes` assignments;
   * an unassigned teacher gets an EMPTY set and is therefore blocked (C16).
   */
  private async resolveMarkableClasses(user: AuthedUser, clientId: string): Promise<string[]> {
    if (this.isSchoolWide(user)) {
      const r = await this.pool.query(
        `SELECT c.id FROM classes c
           JOIN projects p ON p.id = c.project_id
          WHERE p.client_id = $1 AND p.deleted_at IS NULL AND c.deleted_at IS NULL`,
        [clientId],
      );
      return r.rows.map((row) => row.id as string);
    }
    const r = await this.pool.query(
      `SELECT uc.class_id FROM user_classes uc
         JOIN classes c ON c.id = uc.class_id
         JOIN projects p ON p.id = c.project_id
        WHERE uc.user_id = $1 AND p.client_id = $2 AND p.deleted_at IS NULL AND c.deleted_at IS NULL`,
      [user.sub, clientId],
    );
    return r.rows.map((row) => row.class_id as string);
  }

  /**
   * GET /attendance/roster/:classId — the roster of ONE class the caller may
   * mark (C16/C34). School-wide roles → any class of their own school; a
   * Teacher → only classes assigned to them via user_classes (unassigned →
   * 403). C28: projection carries ONLY identification fields (id, admission_no,
   * roll_no, full_name, status) — no parent phone/address/DOB.
   */
  async classRoster(user: AuthedUser, classId: string) {
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const classRow = await this.pool.query(
      `SELECT c.id FROM classes c
         JOIN projects p ON p.id = c.project_id
        WHERE c.id = $1 AND p.client_id = $2 AND p.deleted_at IS NULL AND c.deleted_at IS NULL`,
      [classId, clientId],
    );
    if (!classRow.rows[0]) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });

    const allowed = new Set(await this.resolveMarkableClasses(user, clientId));
    if (!allowed.has(classId)) {
      throw new ForbiddenException({
        code: 'CLASS_NOT_ASSIGNED',
        message: 'You are not assigned to this class (C16)',
      });
    }

    const r = await this.pool.query(
      `SELECT id, admission_no, roll_no, full_name, status
         FROM students
        WHERE client_id = $1 AND class_id = $2 AND deleted_at IS NULL
        ORDER BY roll_no NULLS LAST, full_name`,
      [clientId, classId],
    );
    return {
      data: r.rows.map((s) => ({
        id: s.id,
        admissionNo: s.admission_no,
        rollNo: s.roll_no,
        fullName: s.full_name,
        status: s.status,
      })),
    };
  }

  /**
   * GET /attendance/records?class_id=&att_date= — per-student attendance rows
   * for ONE class + date, with the attendance record id so a school-wide caller
   * can run an audited override (C16). Scope: same as classRoster (school-wide
   * or the caller's assigned class; unassigned 403). Unmarked students appear
   * with status null (no record yet). C28 projection — no parent PII.
   */
  async records(user: AuthedUser, query: { class_id?: string; att_date?: string }) {
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (!query.class_id || !query.att_date) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'class_id and att_date are required',
      });
    }

    const classRow = await this.pool.query(
      `SELECT c.id FROM classes c
         JOIN projects p ON p.id = c.project_id
        WHERE c.id = $1 AND p.client_id = $2 AND p.deleted_at IS NULL AND c.deleted_at IS NULL`,
      [query.class_id, clientId],
    );
    if (!classRow.rows[0]) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });

    const allowed = new Set(await this.resolveMarkableClasses(user, clientId));
    if (!allowed.has(query.class_id)) {
      throw new ForbiddenException({
        code: 'CLASS_NOT_ASSIGNED',
        message: 'You are not assigned to this class (C16)',
      });
    }

    const r = await this.pool.query(
      `SELECT s.id AS student_id, s.admission_no, s.roll_no, s.full_name,
              a.id AS attendance_id, a.status, a.previous_status,
              a.overridden_by, a.overridden_at, a.override_reason
         FROM students s
         LEFT JOIN attendance a
           ON a.student_id = s.id AND a.class_id = s.class_id
          AND a.att_date = $3 AND a.deleted_at IS NULL
        WHERE s.client_id = $1 AND s.class_id = $2 AND s.deleted_at IS NULL
        ORDER BY s.roll_no NULLS LAST, s.full_name`,
      [clientId, query.class_id, query.att_date],
    );
    return {
      data: r.rows.map((row) => ({
        studentId: row.student_id,
        admissionNo: row.admission_no,
        rollNo: row.roll_no,
        fullName: row.full_name,
        status: row.status, // null = unmarked
        attendanceId: row.attendance_id, // null = no record to override yet
        previousStatus: row.previous_status,
        overriddenBy: row.overridden_by,
        overriddenAt: row.overridden_at,
        overrideReason: row.override_reason,
      })),
    };
  }

  /**
   * POST /attendance/bulk — bulk-mark a class for a date (daily) or a period.
   * Idempotent per student/date/period (upsert); marked_by is the caller.
   * C16: marks for a class the caller is not assigned to are REJECTED (404 when
   * the class is not even in the caller's school, 403 when it is in-school but
   * not assigned to them).
   */
  async bulkMark(user: AuthedUser, dto: BulkMarkDto) {
    this.assertAttendanceReader(user);
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (!Array.isArray(dto.marks) || dto.marks.length === 0) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'marks must be a non-empty array' });
    }

    // The class must exist in the caller's OWN school (project-scoped `classes`).
    const classRow = await this.pool.query(
      `SELECT c.id FROM classes c
         JOIN projects p ON p.id = c.project_id
        WHERE c.id = $1 AND p.client_id = $2 AND p.deleted_at IS NULL AND c.deleted_at IS NULL`,
      [dto.class_id, clientId],
    );
    if (!classRow.rows[0]) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });

    // C16 — server-side assigned-class enforcement (never trust body class_id).
    const allowed = new Set(await this.resolveMarkableClasses(user, clientId));
    if (!allowed.has(dto.class_id)) {
      throw new ForbiddenException({
        code: 'CLASS_NOT_ASSIGNED',
        message: 'You are not assigned to this class (C16)',
      });
    }

    // Every marked student must belong to THAT class in the caller's school.
    const studentIds = [...new Set(dto.marks.map((m) => m.student_id))];
    const owned = await this.pool.query(
      `SELECT id FROM students
        WHERE client_id = $1 AND class_id = $2 AND deleted_at IS NULL AND id = ANY($3)`,
      [clientId, dto.class_id, studentIds],
    );
    const ownedIds = new Set(owned.rows.map((r) => r.id as string));
    if (ownedIds.size !== studentIds.length) {
      throw new NotFoundException({ code: 'STUDENT_NOT_IN_CLASS' });
    }

    const period = dto.period ?? null;
    const rows = dto.marks.map((m) => ({ studentId: m.student_id, status: m.status as AttendanceStatus }));

    // Single-statement idempotent bulk upsert: a re-mark updates the status and
    // stamps marked_by/marked_at (previous_status only ever set by an override).
    const result = await this.pool.query(
      `INSERT INTO attendance
         (client_id, student_id, class_id, att_date, period, status, marked_by, marked_at)
       SELECT $1, s.id, $2, $3::date, $4, x.status, $5, now()
         FROM unnest($6::uuid[], $7::varchar[]) AS x(student_id, status)
         JOIN students s ON s.id = x.student_id
       ON CONFLICT (student_id, att_date, COALESCE(period, -1)) WHERE deleted_at IS NULL DO UPDATE
         SET status = EXCLUDED.status,
             marked_by = EXCLUDED.marked_by,
             marked_at = now(),
             updated_at = now()
       RETURNING id, student_id, status`,
      [clientId, dto.class_id, dto.att_date, period, user.sub,
        rows.map((r) => r.studentId), rows.map((r) => r.status)],
    );

    return {
      data: {
        class_id: dto.class_id,
        att_date: dto.att_date,
        period,
        marked_by: user.sub,
        marked: result.rowCount ?? 0,
        records: result.rows.map((r) => ({ id: r.id, student_id: r.student_id, status: r.status })),
      },
    };
  }

  /**
   * POST /attendance/scan — a Class Teacher QR-scans a student's digital vcard
   * / ID-card token and the attendance row is written (C16/C34). Same idempotent
   * upsert as bulkMark, single student. The token is the SAME HMAC identity token
   * minted by /student/id-card and surfaced by the vCard QR (C13/C24); it is
   * verified server-side, so a body-supplied student id is never trusted. A
   * cross-school, expired or tampered token is 400/403; a student outside the
   * caller's assigned classes is 403 (C16).
   */
  async scanMark(user: AuthedUser, dto: ScanMarkDto) {
    this.assertAttendanceReader(user);
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const payload = verifyCardToken(dto.token);
    if (!payload || payload.kind !== 'student') {
      throw new BadRequestException({
        code: 'INVALID_TOKEN',
        message: 'Invalid or expired card token',
      });
    }
    // A token minted for another school is never trusted (tenant isolation).
    if (payload.cid !== clientId) {
      throw new ForbiddenException({ code: 'OUT_OF_SCOPE', message: 'Token belongs to another school' });
    }

    const s = await this.pool.query(
      `SELECT id, class_id, admission_no, full_name FROM students
        WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [payload.sid, clientId],
    );
    const student = s.rows[0];
    if (!student) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    // C16 — server-side assigned-class enforcement (never trust the token alone).
    const allowed = new Set(await this.resolveMarkableClasses(user, clientId));
    if (!allowed.has(student.class_id)) {
      throw new ForbiddenException({
        code: 'CLASS_NOT_ASSIGNED',
        message: "You are not assigned to this student's class (C16)",
      });
    }

    const attDate = dto.att_date ?? new Date().toISOString().slice(0, 10);
    const status: AttendanceStatus = dto.status ?? 'present';
    const period = dto.period ?? null;

    // Single-statement idempotent upsert (same conflict target as bulkMark).
    const result = await this.pool.query(
      `INSERT INTO attendance
         (client_id, student_id, class_id, att_date, period, status, marked_by, marked_at)
       VALUES ($1,$2,$3,$4::date,$5,$6,$7,now())
       ON CONFLICT (student_id, att_date, COALESCE(period, -1)) WHERE deleted_at IS NULL DO UPDATE
         SET status = EXCLUDED.status,
             marked_by = EXCLUDED.marked_by,
             marked_at = now(),
             updated_at = now()
       RETURNING id, student_id, status`,
      [clientId, student.id, student.class_id, attDate, period, status, user.sub],
    );

    return {
      data: {
        accepted: true,
        student: { id: student.id, name: student.full_name, admission_no: student.admission_no },
        class_id: student.class_id,
        att_date: attDate,
        period,
        status: result.rows[0]?.status ?? status,
        marked_at: new Date().toISOString(),
      },
    };
  }

  /**
   * POST /attendance/face — face-capture attendance (C16/C34). The teacher
   * captures the student's face from the device camera; the photo (proof) is
   * written under `uploads/face/` and the attendance row is upserted present.
   * The student must be in the caller's OWN school and in a class they are
   * assigned to (C16) — the same server-side scope as scanMark.
   */
  async faceMark(user: AuthedUser, dto: ScanFaceDto) {
    this.assertAttendanceReader(user);
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const s = await this.pool.query(
      `SELECT id, class_id, admission_no, full_name FROM students
        WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [dto.student_id, clientId],
    );
    const student = s.rows[0];
    if (!student) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    const allowed = new Set(await this.resolveMarkableClasses(user, clientId));
    if (!allowed.has(student.class_id)) {
      throw new ForbiddenException({
        code: 'CLASS_NOT_ASSIGNED',
        message: "You are not assigned to this student's class (C16)",
      });
    }

    const photoUrl = await this.storeFacePhoto(dto.photo, student.id);
    const attDate = dto.att_date ?? new Date().toISOString().slice(0, 10);
    const result = await this.pool.query(
      `INSERT INTO attendance
         (client_id, student_id, class_id, att_date, period, status, marked_by, marked_at)
       VALUES ($1,$2,$3,$4::date,NULL,'present',$5,now())
       ON CONFLICT (student_id, att_date, COALESCE(period, -1)) WHERE deleted_at IS NULL DO UPDATE
         SET status = 'present',
             marked_by = EXCLUDED.marked_by,
             marked_at = now(),
             updated_at = now()
       RETURNING id, student_id, status`,
      [clientId, student.id, student.class_id, attDate, user.sub],
    );

    return {
      data: {
        accepted: true,
        student: { id: student.id, name: student.full_name, admission_no: student.admission_no },
        class_id: student.class_id,
        att_date: attDate,
        status: result.rows[0]?.status ?? 'present',
        photo_url: photoUrl,
        marked_at: new Date().toISOString(),
      },
    };
  }

  /** Writes a data-URL / base64 face photo under `uploads/face/` and returns
   * the relative URL (the same convention used by the id-card photo pipeline). */
  private async storeFacePhoto(photo: string, studentId: string): Promise<string> {
    const m = /^data:image\/([a-z0-9+]+);base64,(.+)$/i.exec(photo);
    const ext = m ? (m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase()) : 'png';
    const data = m ? m[2] : photo.replace(/^data:[^,]+,/, '');
    const dir = path.join(process.cwd(), 'uploads', 'face');
    fs.mkdirSync(dir, { recursive: true });
    const name = `${studentId}-${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(dir, name), Buffer.from(data, 'base64'));
    return `uploads/face/${name}`;
  }

  /** Decodes a data-URL / base64 photo to a Buffer. */
  private decodePhoto(photo: string): Buffer {
    const m = /^data:image\/[a-z0-9+]+;base64,(.+)$/i.exec(photo);
    return Buffer.from(m ? m[1] : photo.replace(/^data:[^,]+,/, ''), 'base64');
  }

  /** Reads a relative photo file (e.g. `uploads/face/x.png`) from cwd. */
  private readPhoto(relativeUrl: string): Buffer {
    return fs.readFileSync(path.join(process.cwd(), relativeUrl));
  }

  /**
   * POST /attendance/face-recognize — group-photo attendance (C16/C34). The
   * teacher captures the WHOLE class (1-2 photos); every face is detected,
   * embedded (128-d) and matched against the enrolled students' profile photos
   * (student_photos.processed_url) by euclidean distance (face-api). Every
   * match is upserted present. Faces without a match are reported as unmatched.
   * This is how person 1 vs person 2 (and every student) is differentiated.
   */
  async faceRecognize(user: AuthedUser, dto: RecognizeFaceDto) {
    this.assertAttendanceReader(user);
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const allowed = new Set(await this.resolveMarkableClasses(user, clientId));
    if (!allowed.size) {
      throw new ForbiddenException({
        code: 'CLASS_NOT_ASSIGNED',
        message: 'No classes assigned (C16)',
      });
    }

    const s = await this.pool.query(
      `SELECT s.id, s.class_id, s.admission_no, s.full_name,
              pa.processed_url AS photo_url
         FROM students s
         LEFT JOIN photo_assets pa
           ON pa.id = s.photo_asset_id AND pa.processed_url IS NOT NULL
        WHERE s.client_id = $1 AND s.deleted_at IS NULL
          AND s.class_id = ANY($2::uuid[])`,
      [clientId, [...allowed]],
    );
    const students = s.rows.filter((r) => r.photo_url);
    if (!students.length) {
      throw new BadRequestException({
        code: 'NO_PROFILE_PHOTOS',
        message: 'Students have no profile photos to match — add profile photos first',
      });
    }

    const candidates: Array<{ id: string; descriptor: Float32Array }> = [];
    for (const st of students) {
      try {
        const buf = this.readPhoto(String(st.photo_url));
        const desc = await this.faceRecognition.extractDescriptor(buf);
        if (desc) candidates.push({ id: st.id, descriptor: desc });
      } catch {
        /* unreadable / no face — skip this student */
      }
    }
    if (!candidates.length) {
      throw new BadRequestException({
        code: 'NO_FACE_DATA',
        message: 'Could not extract a face from any profile photo',
      });
    }

    const descriptors = await this.faceRecognition.extractDescriptors(
      this.decodePhoto(dto.photo),
    );
    if (!descriptors.length) {
      return {
        data: {
          matched: [],
          total_faces: 0,
          unmatched_faces: 0,
          message: 'No face detected in the photo',
        },
      };
    }

    const attDate = dto.att_date ?? new Date().toISOString().slice(0, 10);
    const matched: Array<Record<string, unknown>> = [];
    const seen = new Set<string>();
    for (const desc of descriptors) {
      const id = this.faceRecognition.match(desc, candidates);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const st = students.find((x) => x.id === id)!;
      await this.pool.query(
        `INSERT INTO attendance
           (client_id, student_id, class_id, att_date, period, status, marked_by, marked_at)
         VALUES ($1,$2,$3,$4::date,NULL,'present',$5,now())
         ON CONFLICT (student_id, att_date, COALESCE(period, -1)) WHERE deleted_at IS NULL DO UPDATE
           SET status = 'present',
               marked_by = EXCLUDED.marked_by,
               marked_at = now(),
               updated_at = now()`,
        [clientId, st.id, st.class_id, attDate, user.sub],
      );
      matched.push({
        id: st.id,
        name: st.full_name,
        admission_no: st.admission_no,
        class_id: st.class_id,
      });
    }

    return {
      data: {
        matched,
        total_faces: descriptors.length,
        unmatched_faces: descriptors.length - matched.length,
        att_date: attDate,
        message: `${matched.length} student(s) marked present`,
      },
    };
  }

  /**
   * GET /attendance/summary — counts present/absent/late.
   * Principal/school role → school-wide for a date or range, optionally narrowed
   * to one class. Teacher → their ASSIGNED classes only (empty when unassigned,
   * C16). A class_id filter outside the caller's scope is ignored (empty-not-leak).
   */
  async summary(user: AuthedUser, query: AttendanceSummaryQuery) {
    this.assertAttendanceReader(user);
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const markable = await this.resolveMarkableClasses(user, clientId);
    // D-82: a role WITH an attendance surface but NO markable classes (an
    // unassigned teacher, per C16) must NOT fall through to a NULL class filter —
    // that would return every class of the school. Empty set → honest-empty.
    if (!this.isSchoolWideRead(user) && markable.length === 0) {
      return { data: { scope: 'assigned_classes', att_date: query.att_date ?? null, date_from: query.date_from ?? null, date_to: query.date_to ?? null, classes: [] } };
    }
    const classFilter = query.class_id && markable.includes(query.class_id) ? query.class_id : null;

    const dateConditions: string[] = [];
    const values: unknown[] = [clientId];
    if (query.att_date) {
      values.push(query.att_date);
      dateConditions.push(`a.att_date = $${values.length}::date`);
    }
    if (query.date_from) {
      values.push(query.date_from);
      dateConditions.push(`a.att_date >= $${values.length}::date`);
    }
    if (query.date_to) {
      values.push(query.date_to);
      dateConditions.push(`a.att_date <= $${values.length}::date`);
    }
    if (classFilter) {
      values.push(classFilter);
      dateConditions.push(`a.class_id = $${values.length}`);
    } else if (!this.isSchoolWideRead(user)) {
      // D-82: a scoped caller (teacher/staff) reads ONLY the classes assigned to
      // them. Before this the NULL filter returned every class of the school — the
      // actual leak (the role gate alone would not have closed it).
      values.push(markable);
      dateConditions.push(`a.class_id = ANY($${values.length}::uuid[])`);
    }
    // Tenant guard is repeated inside the WHERE so a summary can never leak
    // another school's rows even if a class id slipped through.
    const where = [`a.client_id = $1`, `a.deleted_at IS NULL`, ...dateConditions].join(' AND ');

    const r = await this.pool.query(
      `SELECT c.id AS class_id, c.name AS class_name,
              count(*) FILTER (WHERE a.status = 'present')::int AS present,
              count(*) FILTER (WHERE a.status = 'absent')::int  AS absent,
              count(*) FILTER (WHERE a.status = 'late')::int    AS late,
              count(*)::int AS total
         FROM attendance a
         JOIN classes c ON c.id = a.class_id
        WHERE ${where}
        GROUP BY c.id, c.name
        ORDER BY c.name`,
      values,
    );

    return {
      data: {
        scope: this.isSchoolWideRead(user) ? 'school' : 'assigned_classes',
        att_date: query.att_date ?? null,
        date_from: query.date_from ?? null,
        date_to: query.date_to ?? null,
        classes: r.rows.map((row) => ({
          class_id: row.class_id,
          class_name: row.class_name,
          present: row.present,
          absent: row.absent,
          late: row.late,
          total: row.total,
        })),
      },
    };
  }

  /**
   * PATCH /attendance/:id/override — Principal audited override (C16).
   * Requires override_reason; records previous_status, the new status,
   * overridden_by and overridden_at = now(). A foreign-tenant id → 404.
   * Authorization is enforced HERE (server-side) rather than trusted from the
   * frontend: only a school-wide (Principal-level) role may override, and a
   * vice_principal must hold `attendance.override` (C88, migration 0012) or an
   * ACTIVE `attendance.override` delegation (C89/C16).
   */
  async override(user: AuthedUser, attendanceId: string, dto: OverrideAttendanceDto) {
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    if (!(await this.canOverride(user, clientId))) {
      throw new ForbiddenException({
        code: 'OVERRIDE_NOT_PERMITTED',
        message: 'Only the Principal (or a delegated/director role) may override attendance (C16)',
      });
    }

    // D-54 (malformed-`:id` guard class): a non-UUID path id passed into the
    // uuid column `attendance.id` raises pg 22P02 → HTTP 500. Reject it BEFORE
    // any query. Placed AFTER the override-authority 403 gate so an unauthorised
    // caller always gets the 403 (no id-oracle).
    this.assertUuidId(attendanceId, 'ATTENDANCE_NOT_FOUND');

    // Fetch scoped to the caller's OWN school; a foreign id is simply absent → 404.
    const cur = await this.pool.query(
      `SELECT id, status, client_id FROM attendance
        WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [attendanceId, clientId],
    );
    const row = cur.rows[0];
    if (!row) throw new NotFoundException({ code: 'ATTENDANCE_NOT_FOUND' });

    if (!dto.override_reason || !dto.override_reason.trim()) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'override_reason is required (C16)' });
    }
    if (!(ATTENDANCE_STATUSES as readonly string[]).includes(dto.status)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `status must be one of ${ATTENDANCE_STATUSES.join(', ')}` });
    }

    const previousStatus = row.status as AttendanceStatus;
    const updated = await this.pool.query(
      `UPDATE attendance
          SET previous_status = $1,
              status = $2,
              overridden_by = $3,
              override_reason = $4,
              overridden_at = now(),
              updated_at = now()
        WHERE id = $5 AND client_id = $6 AND deleted_at IS NULL
        RETURNING id, student_id, class_id, att_date, period,
                  previous_status, status, overridden_by, override_reason, overridden_at`,
      [previousStatus, dto.status, user.sub, dto.override_reason.trim(), attendanceId, clientId],
    );
    const next = updated.rows[0];

    // C16 — the override is an audited event (append-only audit_events, MR-6).
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1,'attendance.override',$2,$3,$4)`,
      [user.sub, `attendance:${attendanceId}`, `client:${clientId}`,
        JSON.stringify({
          previous_status: previousStatus,
          new_status: dto.status,
          override_reason: dto.override_reason.trim(),
          class_id: next?.class_id ?? null,
          att_date: next?.att_date ?? null,
          period: next?.period ?? null,
        })],
    );

    return { data: this.projectAttendance(next) };
  }

  /**
   * D-54: reject a malformed (non-UUID) path id BEFORE it reaches a uuid column
   * (pg `22P02 invalid input syntax for type uuid` surfaces as HTTP 500).
   * Byte-identical regex to the sibling module guards (malformed-id guard class).
   */
  private assertUuidId(id: string, code: string): void {
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRe.test(String(id ?? ''))) throw new NotFoundException({ code });
  }

  /**
   * Override authority (C16/C88/C89): a school-wide Principal-level role, or a
   * vice_principal holding `attendance.override` / an ACTIVE delegation of it.
   * Everything is resolved from SERVER relationships at request time.
   */
  private async canOverride(user: AuthedUser, clientId: string): Promise<boolean> {
    // TASK-1 (owner permission spec 2026-12-14) + matrix §4.7: attendance
    // override is a Principal / Super Principal / Owner power ONLY. Vice
    // Principal / Coordinator have NO override (previously reachable via the
    // attendance.override permission or a delegation).
    return user.role === 'school_admin' || user.role === 'super_principal' || user.role === 'admin';
  }

  /** Attendance projection (snake_case, matching the rest of the API). */
  private projectAttendance(row: any) {
    return {
      id: row.id,
      student_id: row.student_id,
      class_id: row.class_id,
      att_date: row.att_date,
      period: row.period ?? null,
      previous_status: row.previous_status ?? null,
      status: row.status,
      overridden_by: row.overridden_by ?? null,
      override_reason: row.override_reason ?? null,
      overridden_at: row.overridden_at ?? null,
    };
  }
}

export { ATTENDANCE_STATUSES };
export type { AttendanceStatus };
export {
  AttendanceMarkDto,
  BulkMarkDto,
  AttendanceSummaryQuery,
  OverrideAttendanceDto,
} from './attendance.dto';
