import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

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
 * non-student (Principal/teacher/staff) may only view a student in their own
 * school via the optional `student_id` query, and a student may never view
 * another student.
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

  /** GET /api/student/timetable — no timetable table yet → honest empty. */
  async timetable() {
    return { data: [], meta: { available: false, reason: 'no-timetable-table' } };
  }

  /** GET /api/student/events — no events table yet → honest empty. */
  async events() {
    return { data: [], meta: { available: false, reason: 'no-events-table' } };
  }

  /** GET /api/student/documents — no student-documents table → honest empty. */
  async documents() {
    return { data: [], meta: { available: false, reason: 'no-student-documents-table' } };
  }

  /** GET /api/student/transport — no student-route table → honest empty. */
  async transport() {
    return { data: [], meta: { available: false, reason: 'no-student-route-table' } };
  }

  /** GET /api/student/school-extras — no school-extras table → honest empty. */
  async schoolExtras() {
    return { data: null, meta: { available: false, reason: 'no-school-extras-table' } };
  }

  /** GET /api/student/social-cards — no social-cards table → honest empty. */
  async socialCards() {
    return { data: [], meta: { available: false, reason: 'no-social-cards-table' } };
  }
}
