import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { NotificationsService } from '../notifications/notifications.service';

/**
 * Teacher console read endpoints (teacher role app).
 *
 * Real-or-honest-empty: only sections with a backing table return real rows.
 * Profile/classes/students/verify-queue/proof-queue/reprint-queue/corrections/
 * notifications/tickets are REAL; subjects/timetable/deadlines/social-cards
 * have NO backend table yet → honest empty (`meta.available:false`). Every
 * school-scoped query is bounded by the caller's own `client_id` (a teacher
 * never sees another school's data).
 */
@Injectable()
export class TeacherService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly notificationsService: NotificationsService,
  ) {}

  /** GET /api/teacher/profile — the teacher's own account + role. */
  async profile(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT id, full_name, email, phone, status, client_id, created_at
         FROM users
        WHERE id = $1`,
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
        // No distinct designation/employee_id column exists on users — honest null.
        designation: null,
        employeeId: null,
      },
    };
  }

  /** GET /api/teacher/classes — the teacher's assigned classes (user_classes). */
  async classes(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT c.id, c.name, c.project_id, c.class_scope, c.created_at
         FROM user_classes uc
         JOIN classes c ON c.id = uc.class_id
        WHERE uc.user_id = $1 AND c.deleted_at IS NULL
        ORDER BY c.name`,
      [user.sub],
    );
    return { data: r.rows.map((c) => ({
      id: c.id, name: c.name, projectId: c.project_id,
      classScope: c.class_scope, createdAt: c.created_at,
    })) };
  }

  /** GET /api/teacher/students — roster in the teacher's assigned classes. */
  async students(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT s.id, s.full_name, s.admission_no, s.roll_no, s.status,
              s.class_id, c.name AS class_name
         FROM students s
         JOIN user_classes uc ON uc.class_id = s.class_id
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE uc.user_id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY c.name, s.roll_no NULLS LAST`,
      [user.sub, user.client],
    );
    return { data: r.rows.map((s) => ({
      id: s.id, fullName: s.full_name, admissionNo: s.admission_no,
      rollNo: s.roll_no, status: s.status, classId: s.class_id,
      className: s.class_name,
    })) };
  }

  /** GET /api/teacher/subjects — no teacher-subject table yet → honest empty. */
  async subjects() {
    return { data: [], meta: { available: false, reason: 'no-teacher-subject-table' } };
  }

  /** GET /api/teacher/timetable — no timetable table yet → honest empty. */
  async timetable() {
    return { data: [], meta: { available: false, reason: 'no-timetable-table' } };
  }

  /** GET /api/teacher/verify-queue — proofs awaiting review (status='sent'). */
  async verifyQueue(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT p.id, p.project_id, p.version, p.status, p.watermarked_pdf_url,
              p.created_at, p.updated_at
         FROM proofs p
         JOIN projects pr ON pr.id = p.project_id
        WHERE pr.client_id = $1 AND p.status = 'sent'
        ORDER BY p.created_at DESC`,
      [user.client],
    );
    return { data: r.rows.map((p) => ({
      id: p.id, projectId: p.project_id, version: p.version, status: p.status,
      watermarkedPdfUrl: p.watermarked_pdf_url,
      createdAt: p.created_at, updatedAt: p.updated_at,
    })) };
  }

  /** GET /api/teacher/proof-queue — all in-flight proofs for the school. */
  async proofQueue(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT p.id, p.project_id, p.version, p.status, p.created_at
         FROM proofs p
         JOIN projects pr ON pr.id = p.project_id
        WHERE pr.client_id = $1 AND p.status IN ('draft','sent','changes_requested')
        ORDER BY p.created_at DESC`,
      [user.client],
    );
    return { data: r.rows.map((p) => ({
      id: p.id, projectId: p.project_id, version: p.version,
      status: p.status, createdAt: p.created_at,
    })) };
  }

  /**
   * GET /api/teacher/reprint-queue — reprint requests for the school.
   *
   * The web console titles this list "My Class — Reprint requests", so a
   * `teacher` only sees reprints whose original student sits in one of the
   * teacher's OWN classes (`user_classes` — the same scope rule as
   * `SchoolDataService.assertTeacherClassScope`). Non-teacher roles keep the
   * school-wide queue. `studentName`/`className`/`charge*` are additive fields
   * so the Charge column and the title can render truthfully; the student join
   * is LEFT so a reprint still lists when the student row is gone.
   */
  async reprintQueue(user: AuthedUser) {
    const teacherScope: string | null = user.role === 'teacher' ? user.sub : null;
    const r = await this.pool.query(
      `SELECT r.id, r.order_id, r.project_id, r.original_student_id, r.reason,
              r.quantity, r.status, r.requester_id, r.created_at,
              r.total_charge, r.billable, r.charge_responsibility,
              r.routing_target,
              s.full_name AS student_name,
              s.admission_no AS student_admission_no,
              s.class_id,
              c.name AS class_name
         FROM reprint_requests r
         JOIN projects pr ON pr.id = r.project_id
         LEFT JOIN students s ON s.id = r.original_student_id
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE pr.client_id = $1
          AND ($2::uuid IS NULL
               OR EXISTS(SELECT 1 FROM user_classes uc
                          WHERE uc.user_id = $2 AND uc.class_id = s.class_id))
        ORDER BY r.created_at DESC`,
      [user.client, teacherScope],
    );
    return { data: r.rows.map((x) => ({
      id: x.id, orderId: x.order_id, projectId: x.project_id,
      originalStudentId: x.original_student_id, reason: x.reason,
      quantity: x.quantity, status: x.status, requesterId: x.requester_id,
      createdAt: x.created_at,
      studentName: x.student_name, studentAdmissionNo: x.student_admission_no,
      classId: x.class_id, className: x.class_name,
      charge: x.total_charge, billable: x.billable,
      chargeResponsibility: x.charge_responsibility,
      printRoute: x.routing_target,
    })) };
  }

  /** GET /api/teacher/corrections — correction requests for this teacher/school. */
  async corrections(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT id, student_id, class_id, project_id, client_id, field,
              old_value, new_value, evidence_ref, raised_by, raised_by_role,
              note, teacher_id, status, created_at, teacher_approved_at
         FROM correction_requests
        WHERE teacher_id = $1 OR (client_id = $2 AND status = 'pending')
        ORDER BY created_at DESC`,
      [user.sub, user.client],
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

  /** GET /api/teacher/notifications — the teacher's in-app notifications. */
  async notifications(user: AuthedUser) {
    const r = await this.notificationsService.list(user, { limit: 50 });
    return r;
  }

  /** GET /api/teacher/tickets — complaints for the teacher's school. */
  async tickets(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT id, client_id, subject, detail, status, priority,
              category_id, raised_by, created_at, updated_at
         FROM complaints
        WHERE (client_id = $1 OR raised_by = $2) AND deleted_at IS NULL
        ORDER BY created_at DESC`,
      [user.client, user.sub],
    );
    return { data: r.rows.map((t) => ({
      id: t.id, clientId: t.client_id, subject: t.subject, detail: t.detail,
      status: t.status, priority: t.priority, categoryId: t.category_id,
      raisedBy: t.raised_by, createdAt: t.created_at, updatedAt: t.updated_at,
    })) };
  }

  /** GET /api/teacher/deadlines — no deadline table yet → honest empty. */
  async deadlines() {
    return { data: [], meta: { available: false, reason: 'no-deadline-table' } };
  }

  /** GET /api/teacher/social-cards — no social-cards table yet → honest empty. */
  async socialCards() {
    return { data: [], meta: { available: false, reason: 'no-social-cards-table' } };
  }
}
