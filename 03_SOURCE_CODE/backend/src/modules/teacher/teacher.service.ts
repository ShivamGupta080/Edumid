import { Inject, Injectable, ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { NotificationsService } from '../notifications/notifications.service';

/** Profile JSONB keys the teacher data-verification screen scores (BR-045). */
const VERIFY_FIELDS = ['dob', 'gender', 'address', 'guardian', 'parentMobile', 'bloodGroup'];

/**
 * Teacher console read/write endpoints (teacher role app).
 *
 * Real-or-honest-empty: only sections with a backing table return real rows.
 * Profile/classes/students/verify-queue/proof-queue/reprint-queue/corrections/
 * notifications/tickets/timetable/reports are REAL; subjects/deadlines/
 * social-cards have NO backend table yet → honest empty (`meta.available:false`).
 * Every school-scoped query is bounded by the caller's own `client_id` and —
 * wherever a class exists — by the caller's `user_classes` assignment, so a
 * teacher never reads or writes another class/school (C24 · BR-046/047).
 */
@Injectable()
export class TeacherService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly notificationsService: NotificationsService,
  ) {}

  /** The caller's assigned, non-deleted class ids (C24 scope primitive). */
  private async assignedClassIds(user: AuthedUser): Promise<string[]> {
    const r = await this.pool.query(
      `SELECT uc.class_id
         FROM user_classes uc
         JOIN classes c ON c.id = uc.class_id
        WHERE uc.user_id = $1 AND c.deleted_at IS NULL`,
      [user.sub],
    );
    return r.rows.map((x: any) => x.class_id);
  }

  /** 403 when the caller is not assigned to the class (C24 · BR-046). */
  private async assertAssigned(user: AuthedUser, classId: string) {
    const r = await this.pool.query(
      `SELECT 1 FROM user_classes WHERE user_id = $1 AND class_id = $2`,
      [user.sub, classId],
    );
    if (r.rows.length === 0) {
      throw new ForbiddenException({
        code: 'NOT_ASSIGNED_TO_CLASS',
        message: 'This teacher is not assigned to that class (C24)',
      });
    }
  }

  /**
   * Load ONE student strictly inside the caller's assigned classes.
   * Foreign / soft-deleted / unknown id → 404 (no cross-class oracle).
   */
  private async scopedStudent(user: AuthedUser, studentId: string) {
    const r = await this.pool.query(
      `SELECT s.id, s.full_name, s.admission_no, s.roll_no, s.status,
              s.class_id, s.profile, s.photo_asset_id, s.verified_at,
              c.name AS class_name
         FROM students s
         JOIN user_classes uc ON uc.class_id = s.class_id
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE s.id = $1 AND uc.user_id = $2 AND s.client_id = $3
          AND s.deleted_at IS NULL
        LIMIT 1`,
      [studentId, user.sub, user.client],
    );
    if (r.rows.length === 0) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }
    return r.rows[0];
  }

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

  /**
   * GET /api/teacher/classes — the teacher's assigned classes (user_classes),
   * enriched with the per-class workflow numbers the prototype tile shows:
   * students, photo coverage, data verification, proof status and today's
   * attendance. Every count is a real aggregate over the assigned class.
   */
  async classes(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT c.id, c.name, c.project_id, c.class_scope, c.created_at,
              (SELECT count(*)::int FROM students s
                WHERE s.class_id = c.id AND s.deleted_at IS NULL) AS students,
              (SELECT count(*)::int FROM students s
                WHERE s.class_id = c.id AND s.deleted_at IS NULL
                  AND s.photo_asset_id IS NOT NULL) AS with_photo,
              (SELECT count(*)::int FROM students s
                WHERE s.class_id = c.id AND s.deleted_at IS NULL
                  AND s.verified_at IS NOT NULL) AS verified,
              (SELECT count(*)::int FROM attendance a
                WHERE a.class_id = c.id AND a.deleted_at IS NULL
                  AND a.att_date = CURRENT_DATE) AS marked_today,
              (SELECT p.status FROM proofs p
                WHERE p.project_id = c.project_id
                ORDER BY p.version DESC LIMIT 1) AS proof_status,
              (SELECT u.full_name FROM user_classes uc2
                 JOIN users u ON u.id = uc2.user_id
                WHERE uc2.class_id = c.id
                ORDER BY u.full_name LIMIT 1) AS class_teacher
         FROM user_classes uc
         JOIN classes c ON c.id = uc.class_id
        WHERE uc.user_id = $1 AND c.deleted_at IS NULL
        ORDER BY c.name`,
      [user.sub],
    );
    return {
      data: r.rows.map((c: any) => {
        const total = Number(c.students) || 0;
        const photos = Number(c.with_photo) || 0;
        const verified = Number(c.verified) || 0;
        return {
          id: c.id,
          name: c.name,
          projectId: c.project_id,
          classScope: c.class_scope,
          createdAt: c.created_at,
          total,
          photos: total === 0 ? '\u2014' : photos === total ? 'Complete' : `${photos}/${total}`,
          verification:
            total === 0 ? '\u2014' : verified === total ? 'Complete' : `${verified}/${total}`,
          proof: c.proof_status ?? '\u2014',
          attendance: Number(c.marked_today) > 0 ? 'Completed' : 'Pending',
          classTeacher: c.class_teacher ?? null,
          subjectTeacher: null,
        };
      }),
    };
  }

  /** GET /api/teacher/students — roster in the teacher's assigned classes. */
  async students(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT s.id, s.full_name, s.admission_no, s.roll_no, s.status,
              s.class_id, s.profile, s.photo_asset_id, s.verified_at,
              c.name AS class_name
         FROM students s
         JOIN user_classes uc ON uc.class_id = s.class_id
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE uc.user_id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY c.name, s.roll_no NULLS LAST`,
      [user.sub, user.client],
    );
    return { data: r.rows.map((s: any) => this.rosterRow(s)) };
  }

  /** One roster row in the shape the teacher app renders (honest nulls). */
  private rosterRow(s: any) {
    const p = s.profile ?? {};
    return {
      id: s.id,
      name: s.full_name,
      fullName: s.full_name,
      admissionNo: s.admission_no,
      adm: s.admission_no,
      rollNo: s.roll_no,
      roll: s.roll_no,
      status: s.status,
      classId: s.class_id,
      className: s.class_name,
      cls: s.class_name,
      dob: p.dob ?? null,
      gender: p.gender ?? null,
      bloodGroup: p.bloodGroup ?? null,
      guardian: p.guardian ?? null,
      address: p.address ?? null,
      parentMobile: p.parentMobile ?? null,
      photo: s.photo_asset_id ? 'Available' : 'Pending',
      verifiedAt: s.verified_at ?? null,
      dataStatus: s.verified_at ? 'Verified' : 'Pending',
    };
  }

  /** GET /api/teacher/subjects — no teacher-subject table yet → honest empty. */
  async subjects() {
    return { data: [], meta: { available: false, reason: 'no-teacher-subject-table' } };
  }

  /**
   * GET /api/teacher/timetable — the caller's OWN week from `class_timetable`
   * (rows of their assigned classes, or rows addressed to them as teacher).
   * No rows configured → honest empty with the reason, never a sample week.
   */
  async timetable(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT t.id, t.day_of_week, t.period, t.start_time, t.end_time,
              t.subject, t.room, t.class_id, c.name AS class_name
         FROM class_timetable t
         JOIN classes c ON c.id = t.class_id
         JOIN user_classes uc ON uc.class_id = t.class_id
        WHERE uc.user_id = $1 AND t.client_id = $2 AND c.deleted_at IS NULL
          AND (t.teacher_id IS NULL OR t.teacher_id = $1)
        ORDER BY t.day_of_week, t.period NULLS LAST, t.start_time NULLS LAST`,
      [user.sub, user.client],
    );
    return {
      data: r.rows.map((t: any) => ({
        id: t.id,
        dayOfWeek: t.day_of_week,
        period: t.period,
        startTime: t.start_time,
        endTime: t.end_time,
        subject: t.subject,
        room: t.room,
        classId: t.class_id,
        className: t.class_name,
      })),
      meta: r.rows.length
        ? { available: true, count: r.rows.length }
        : { available: false, reason: 'no-timetable-rows' },
    };
  }

  /**
   * GET /api/teacher/verify-queue — the DATA-verification queue: students in
   * the caller's assigned classes that are not verified yet, with a real
   * completeness score over the profile fields the school collects (BR-045).
   * `verifiedAt != null` drops a student out of the queue.
   */
  async verifyQueue(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT s.id, s.full_name, s.admission_no, s.roll_no, s.class_id,
              s.profile, s.photo_asset_id, s.verified_at, c.name AS class_name
         FROM students s
         JOIN user_classes uc ON uc.class_id = s.class_id
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE uc.user_id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
          AND s.verified_at IS NULL
        ORDER BY c.name, s.roll_no NULLS LAST`,
      [user.sub, user.client],
    );
    return {
      data: r.rows.map((s: any) => {
        const row = this.rosterRow(s);
        return {
          ...row,
          completeness: this.completeness(row, s.photo_asset_id),
          queueStatus: 'Pending',
        };
      }),
    };
  }

  /** % of the collected student fields that are actually filled (real). */
  private completeness(row: any, photoAssetId: string | null): number {
    let have = 0;
    const checks = [
      !!row.name,
      !!row.admissionNo,
      row.rollNo !== null && row.rollNo !== undefined,
      ...VERIFY_FIELDS.map((k) => !!row[k]),
      !!photoAssetId,
    ];
    for (const ok of checks) if (ok) have++;
    return Math.round((have / checks.length) * 100);
  }

  /**
   * POST /api/teacher/students/:id/verify — record the class teacher's data
   * verification (`students.verified_at`). Class-scoped: a student outside the
   * caller's classes 404s before any write. Idempotent (re-verify refreshes).
   */
  async verifyStudent(user: AuthedUser, studentId: string) {
    const s = await this.scopedStudent(user, studentId);
    const r = await this.pool.query(
      `UPDATE students SET verified_at = now(), updated_at = now()
        WHERE id = $1 RETURNING id, full_name, verified_at`,
      [s.id],
    );
    return { data: r.rows[0] };
  }

  /**
   * GET /api/teacher/proof-queue — in-flight proofs of the projects the
   * caller's classes belong to (classes.project_id), i.e. class-scoped.
   */
  async proofQueue(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT p.id, p.project_id, p.version, p.status, p.created_at,
              pr.name AS project_name,
              (SELECT string_agg(c.name, ', ' ORDER BY c.name) FROM classes c
                WHERE c.project_id = p.project_id AND c.deleted_at IS NULL) AS class_names
         FROM proofs p
         JOIN projects pr ON pr.id = p.project_id
        WHERE pr.client_id = $1
          AND p.status IN ('draft','sent','changes_requested')
          AND EXISTS (SELECT 1 FROM classes c
                        JOIN user_classes uc ON uc.class_id = c.id
                       WHERE c.project_id = p.project_id AND uc.user_id = $2
                         AND c.deleted_at IS NULL)
        ORDER BY p.created_at DESC`,
      [user.client, user.sub],
    );
    return {
      data: r.rows.map((p: any) => ({
        id: p.id,
        projectId: p.project_id,
        projectName: p.project_name,
        version: `v${p.version}`,
        status: p.status,
        classes: p.class_names,
        createdAt: p.created_at,
      })),
    };
  }

  /** The proof, only when its project carries one of the caller's classes. */
  private async scopedProof(user: AuthedUser, proofId: string) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(proofId)) {
      throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    }
    const r = await this.pool.query(
      `SELECT p.id, p.project_id, p.version, p.status, p.watermarked_pdf_url,
              p.created_at, p.updated_at, pr.name AS project_name
         FROM proofs p
         JOIN projects pr ON pr.id = p.project_id
        WHERE p.id = $1 AND pr.client_id = $2
          AND EXISTS (SELECT 1 FROM classes c
                        JOIN user_classes uc ON uc.class_id = c.id
                       WHERE c.project_id = p.project_id AND uc.user_id = $3
                         AND c.deleted_at IS NULL)`,
      [proofId, user.client, user.sub],
    );
    if (r.rows.length === 0) throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    return r.rows[0];
  }

  /** GET /api/teacher/proofs/:id — one class-scoped proof + its review trail. */
  async proofDetail(user: AuthedUser, proofId: string) {
    const p = await this.scopedProof(user, proofId);
    const rev = await this.pool.query(
      `SELECT r.id, r.decision, r.remarks, r.reviewer_id, r.created_at,
              u.full_name AS reviewer_name
         FROM proof_reviews r
         LEFT JOIN users u ON u.id = r.reviewer_id
        WHERE r.proof_id = $1
        ORDER BY r.created_at DESC`,
      [proofId],
    );
    const cls = await this.pool.query(
      `SELECT c.id, c.name FROM classes c
        WHERE c.project_id = $1 AND c.deleted_at IS NULL ORDER BY c.name`,
      [p.project_id],
    );
    return {
      data: {
        id: p.id,
        projectId: p.project_id,
        projectName: p.project_name,
        version: `v${p.version}`,
        status: p.status,
        watermarkedPdfUrl: p.watermarked_pdf_url,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
        classes: cls.rows,
        reviews: rev.rows,
      },
    };
  }

  /**
   * POST /api/teacher/proofs/:id/review `{decision:'approve'|'reject', note?}`
   * — the CLASS-SCOPED teacher proof review (C24/C36). The decision is recorded
   * in `proof_reviews` (append-only, audited) as `approved` /
   * `changes_requested`. It does NOT move the proof's own status: final
   * approval remains the Principal's / a delegated approver's (C36/C88/C89),
   * which the response states explicitly instead of faking a sign-off.
   */
  async reviewProof(
    user: AuthedUser,
    proofId: string,
    dto: { decision?: string; note?: string },
  ) {
    const decision = dto?.decision;
    if (decision !== 'approve' && decision !== 'reject') {
      throw new BadRequestException({
        code: 'INVALID_DECISION',
        message: "decision must be 'approve' or 'reject'",
      });
    }
    const p = await this.scopedProof(user, proofId);
    const row = await this.pool.query(
      `INSERT INTO proof_reviews (proof_id, reviewer_id, decision, remarks)
       VALUES ($1, $2, $3, $4)
       RETURNING id, proof_id, reviewer_id, decision, remarks, created_at`,
      [p.id, user.sub, decision === 'approve' ? 'approved' : 'changes_requested', dto?.note ?? null],
    );
    return {
      data: {
        id: row.rows[0].id,
        proofId: p.id,
        decision: row.rows[0].decision,
        note: row.rows[0].remarks,
        reviewerId: user.sub,
        createdAt: row.rows[0].created_at,
        // Honest: the review is recorded, the final sign-off is NOT the teacher's.
        finalApproval: false,
        finalApprovalBy: 'principal_or_delegated_approver',
      },
    };
  }

  /** GET /api/teacher/reprint-queue — class-scoped reprint requests (C25). */
  async reprintQueue(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT r.id, r.order_id, r.project_id, r.original_student_id, r.reason,
              r.quantity, r.status, r.requester_id, r.created_at,
              s.full_name, s.admission_no, s.class_id, c.name AS class_name
         FROM reprint_requests r
         JOIN projects pr ON pr.id = r.project_id
         LEFT JOIN students s ON s.id = r.original_student_id
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE pr.client_id = $1
          AND (s.class_id IS NULL OR EXISTS (
                SELECT 1 FROM user_classes uc
                 WHERE uc.user_id = $2 AND uc.class_id = s.class_id))
        ORDER BY r.created_at DESC`,
      [user.client, user.sub],
    );
    return {
      data: r.rows.map((x: any) => ({
        id: x.id,
        orderId: x.order_id,
        projectId: x.project_id,
        originalStudentId: x.original_student_id,
        reason: x.reason,
        quantity: x.quantity,
        status: x.status,
        requesterId: x.requester_id,
        createdAt: x.created_at,
        studentName: x.full_name,
        admissionNo: x.admission_no,
        className: x.class_name,
      })),
    };
  }

  /** GET /api/teacher/corrections — corrections in the caller's classes (C24). */
  async corrections(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT cr.id, cr.student_id, cr.class_id, cr.project_id, cr.client_id,
              cr.field, cr.old_value, cr.new_value, cr.evidence_ref, cr.raised_by,
              cr.raised_by_role, cr.note, cr.teacher_id, cr.status, cr.created_at,
              cr.teacher_approved_at, cr.fault_party,
              s.full_name, s.admission_no, c.name AS class_name
         FROM correction_requests cr
         LEFT JOIN students s ON s.id = cr.student_id
         LEFT JOIN classes c ON c.id = cr.class_id
        WHERE cr.client_id = $1
          AND (cr.teacher_id = $2
               OR EXISTS (SELECT 1 FROM user_classes uc
                           WHERE uc.user_id = $2 AND uc.class_id = cr.class_id))
        ORDER BY cr.created_at DESC`,
      [user.client, user.sub],
    );
    return {
      data: r.rows.map((c: any) => ({
        id: c.id,
        studentId: c.student_id,
        studentName: c.full_name,
        admissionNo: c.admission_no,
        className: c.class_name,
        classId: c.class_id,
        projectId: c.project_id,
        field: c.field,
        oldValue: c.old_value,
        newValue: c.new_value,
        evidenceRef: c.evidence_ref,
        raisedBy: c.raised_by,
        raisedByRole: c.raised_by_role,
        note: c.note,
        status: c.status,
        faultParty: c.fault_party,
        createdAt: c.created_at,
        teacherApprovedAt: c.teacher_approved_at,
      })),
    };
  }

  /**
   * GET /api/teacher/reports — the Reports screen's real class aggregates:
   * students in scope, missing photos, unverified data, pending proofs,
   * pending corrections and per-class completeness. No fabricated zero: a
   * count with no backing rows is 0, and the empty case is stated in `meta`.
   */
  async reports(user: AuthedUser) {
    const classIds = await this.assignedClassIds(user);
    const base = await this.pool.query(
      `SELECT s.id, s.class_id, s.photo_asset_id, s.verified_at, c.name AS class_name
         FROM students s
         JOIN user_classes uc ON uc.class_id = s.class_id
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE uc.user_id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL`,
      [user.sub, user.client],
    );
    const rows = base.rows as any[];
    const perClass = new Map<string, { classId: string; name: string; students: number; verified: number }>();
    for (const s of rows) {
      const key = s.class_id;
      const cur = perClass.get(key) ?? {
        classId: key,
        name: s.class_name ?? '\u2014',
        students: 0,
        verified: 0,
      };
      cur.students++;
      if (s.verified_at) cur.verified++;
      perClass.set(key, cur);
    }
    const proof = await this.pool.query(
      `SELECT count(*)::int AS n FROM proofs p
         JOIN projects pr ON pr.id = p.project_id
        WHERE pr.client_id = $1 AND p.status = 'sent'
          AND EXISTS (SELECT 1 FROM classes c JOIN user_classes uc ON uc.class_id = c.id
                       WHERE c.project_id = p.project_id AND uc.user_id = $2)`,
      [user.client, user.sub],
    );
    const corr = classIds.length
      ? await this.pool.query(
          `SELECT count(*)::int AS n FROM correction_requests
            WHERE client_id = $1 AND class_id = ANY($2::uuid[])
              AND status IN ('pending','in_review')`,
          [user.client, classIds],
        )
      : { rows: [{ n: 0 }] };
    return {
      data: {
        studentsInScope: rows.length,
        missingPhotos: rows.filter((s) => !s.photo_asset_id).length,
        unverified: rows.filter((s) => !s.verified_at).length,
        proofsPending: Number((proof.rows[0] as any)?.n ?? 0),
        correctionsPending: Number((corr.rows[0] as any)?.n ?? 0),
        perClass: [...perClass.values()].map((c) => ({
          ...c,
          completeness: c.students ? Math.round((c.verified / c.students) * 100) : 0,
        })),
        // No project-deadline table exists → honest empty list, never a fake one.
        deadlines: [],
      },
      meta: {
        available: rows.length > 0,
        classes: classIds.length,
        deadlinesAvailable: false,
        deadlinesReason: 'no-deadline-table',
      },
    };
  }

  /**
   * GET /api/teacher/students/:id/card-events — the ID-card stage history of
   * ONE student inside the caller's classes (BW3 `card_events`).
   */
  async cardEvents(user: AuthedUser, studentId: string) {
    const s = await this.scopedStudent(user, studentId);
    const r = await this.pool.query(
      `SELECT id, stage, status, note, actor_id, created_at
         FROM card_events
        WHERE student_id = $1 AND client_id = $2
        ORDER BY created_at DESC`,
      [s.id, user.client],
    );
    return { data: r.rows };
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
    return { data: r.rows.map((t: any) => ({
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
