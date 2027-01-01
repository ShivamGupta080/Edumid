import { Inject, Injectable, ForbiddenException, NotFoundException, BadRequestException, NotImplementedException, ConflictException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { NotificationsService } from '../notifications/notifications.service';
import { AttendanceService, BulkMarkDto } from '../attendance/attendance.service';
import { FormSettingsService } from '../forms/form-settings.service';
import { mediaPhotoUrl } from '../photos/media-url';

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
    private readonly attendance: AttendanceService,
    private readonly formSettings: FormSettingsService,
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
              s.profile_locked_at, c.name AS class_name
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
      `SELECT id, full_name, email, phone, status, client_id, profile, created_at
         FROM users
        WHERE id = $1`,
      [user.sub],
    );
    const u = r.rows[0];
    // Real employment data from users.profile (migration 0053): `designation`
    // and `memberId` (Employee ID) — the same keys createRoleUser/roleUsers
    // store and read. Honest null when the profile is unset; never hardcoded.
    const prof = (u?.profile ?? {}) as Record<string, any>;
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
        designation: prof.designation ?? null,
        employeeId: prof.memberId ?? null,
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

  /** GET /api/teacher/attendance/classes — the caller's assigned classes that
   * can be marked today, with today's mark status per class. Empty array when
   * the teacher is not assigned to any class (never leaks other classes). */
  async attendanceClasses(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT c.id, c.name, c.project_id,
              (SELECT count(*)::int FROM students s
                WHERE s.class_id = c.id AND s.deleted_at IS NULL) AS students,
              (SELECT count(*)::int FROM attendance a
                WHERE a.class_id = c.id AND a.deleted_at IS NULL
                  AND a.att_date = CURRENT_DATE) AS marked_today
         FROM user_classes uc
         JOIN classes c ON c.id = uc.class_id
        WHERE uc.user_id = $1 AND c.deleted_at IS NULL
        ORDER BY c.name`,
      [user.sub],
    );
    return {
      data: r.rows.map((c: any) => ({
        id: c.id,
        name: c.name,
        projectId: c.project_id,
        students: Number(c.students) || 0,
        markedToday: Number(c.marked_today) > 0,
        status: Number(c.marked_today) > 0 ? 'Completed' : 'Pending',
      })),
    };
  }

  /** GET /api/teacher/students — roster in the teacher's assigned classes.
   * `class_id` optionally restricts the roster to one of the caller's assigned
   * classes (classdetail screen). A class the caller is not assigned to → 403;
   * a malformed class_id → 400. Honest empty (`data: []`) when nothing matches. */
  async students(user: AuthedUser, classId?: string) {
    const params: any[] = [user.sub, user.client];
    let classFilter = '';
    if (classId) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(classId)) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'class_id must be a valid class UUID' });
      }
      const a = await this.pool.query(
        `SELECT 1 FROM user_classes WHERE user_id = $1 AND class_id = $2`,
        [user.sub, classId],
      );
      if (a.rows.length === 0) {
        throw new ForbiddenException({ code: 'NOT_ASSIGNED_TO_CLASS', message: 'This teacher is not assigned to that class (C24)' });
      }
      classFilter = 'AND s.class_id = $3';
      params.push(classId);
    }
    const r = await this.pool.query(
      `SELECT s.id, s.full_name, s.admission_no, s.roll_no, s.status,
              s.class_id, s.profile, s.custom_fields, s.photo_asset_id, s.verified_at,
              s.print_release_status,
              c.name AS class_name,
              pa.thumbnail_url AS photo_thumb, pa.processed_url AS photo_url,
              EXISTS(SELECT 1 FROM photo_assets px
                      WHERE px.client_id = s.client_id
                        AND (px.id = s.photo_asset_id OR px.match_key = s.id::text)
                        AND px.review_status = 'approved') AS photo_uploaded,
              (SELECT COALESCE(px.processed_url, px.original_url)
                 FROM photo_assets px
                WHERE px.client_id = s.client_id
                  AND (px.id = s.photo_asset_id OR px.match_key = s.id::text)
                  AND px.review_status = 'approved'
                ORDER BY (px.id = s.photo_asset_id) DESC, px.created_at DESC
                LIMIT 1) AS photo_url_resolved,
              (SELECT px.id
                 FROM photo_assets px
                WHERE px.client_id = s.client_id
                  AND (px.id = s.photo_asset_id OR px.match_key = s.id::text)
                  AND px.review_status = 'approved'
                ORDER BY (px.id = s.photo_asset_id) DESC, px.created_at DESC
                LIMIT 1) AS photo_asset_key,
              EXISTS(SELECT 1 FROM design_proof_revisions dpr
                      JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
                     WHERE pdi.project_id = c.project_id
                       AND dpr.status IN ('locked','printed')) AS proof_approved,
              EXISTS(SELECT 1 FROM shipments sh
                      JOIN print_orders po ON po.id = sh.print_order_id
                     WHERE po.project_id = c.project_id
                       AND (sh.student_id IS NULL OR sh.student_id = s.id)
                       AND (sh.status IN ('delivered','closed')
                            OR sh.distributed_qty > 0
                            OR sh.received_qty > 0)) AS delivered_to_school,
              EXISTS(SELECT 1 FROM shipments sh
                      JOIN print_orders po ON po.id = sh.print_order_id
                     WHERE po.project_id = c.project_id
                       AND (sh.student_id IS NULL OR sh.student_id = s.id)
                       AND (sh.received_qty > 0 OR sh.distributed_qty > 0
                            OR EXISTS(SELECT 1 FROM delivery_receipts dr
                                       WHERE dr.shipment_id = sh.id
                                         AND dr.action IN ('confirm_full','confirm_partial','distribute')))) AS school_receipt_confirmed
         FROM students s
         JOIN user_classes uc ON uc.class_id = s.class_id
         LEFT JOIN classes c ON c.id = s.class_id
         LEFT JOIN photo_assets pa ON pa.id = s.photo_asset_id
        WHERE uc.user_id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL ${classFilter}
        ORDER BY c.name, s.roll_no NULLS LAST`,
      params,
    );
    return {
      data: r.rows.map((s: any) => this.rosterRow(s)),
      meta: { classId: classId ?? null, available: r.rows.length > 0 },
    };
  }

  /** One roster row in the shape the teacher app renders (honest nulls). */
  private rosterRow(s: any) {
    const p = s.profile ?? {};
    const cf = s.custom_fields ?? {};
    return {
      // Raw profile + custom CSV keys so the Form Settings field keys
      // (`admno`, `pphone`, `blood`, `father`, `mother`, `religion`, ...)
      // resolve against the same object the teacher app reads.
      ...p,
      ...cf,
      id: s.id,
      name: s.full_name,
      fullName: s.full_name,
      admissionNo: s.admission_no,
      adm: s.admission_no,
      admno: s.admission_no,
      rollNo: s.roll_no ?? p.rollNo ?? p.roll_number ?? null,
      roll: s.roll_no ?? p.rollNo ?? p.roll_number ?? null,
      status: s.status,
      classId: s.class_id,
      className: s.class_name,
      cls: s.class_name,
      dob: p.dob ?? p.dateOfBirth ?? p.date_of_birth ?? null,
      dateOfBirth: p.dob ?? p.dateOfBirth ?? p.date_of_birth ?? null,
      gender: p.gender ?? null,
      bloodGroup: p.bloodGroup ?? p.blood_group ?? null,
      blood: p.blood ?? p.bloodGroup ?? p.blood_group ?? null,
      guardian: p.father ?? p.mother ?? p.guardian ?? null,
      father: p.father ?? p.fatherName ?? p.guardian ?? null,
      mother: p.mother ?? p.motherName ?? null,
      address: p.address ?? null,
      parentMobile: p.phone ?? p.parentMobile ?? p.mobile ?? p.pphone ?? null,
      pphone: p.phone ?? p.pphone ?? p.parentMobile ?? p.mobile ?? null,
      photo: s.photo_asset_id ? 'Available' : 'Pending',
      photoUrl: mediaPhotoUrl(
          s.photo_url_resolved ?? s.photo_url ?? s.photo_thumb ?? null,
          s.photo_asset_key ?? s.photo_asset_id ?? null),
      verifiedAt: s.verified_at ?? null,
      dataStatus: s.verified_at ? 'Verified' : 'Pending',
      // Same per-student card-stage flags the school roster (PR5/PR8) uses —
      // the shared ID-card tracker reads `cardStage` for stage / missing.
      cardStage: {
        dataComplete: !!(s.full_name && s.roll_no != null && s.admission_no),
        photoUploaded: s.photo_uploaded === true,
        photoUrl: mediaPhotoUrl(
            s.photo_url_resolved ?? s.photo_url ?? s.photo_thumb ?? null,
            s.photo_asset_key ?? s.photo_asset_id ?? null),
        sentForPrinting: s.print_release_status === 'sent',
        proofApproved: s.proof_approved === true,
        deliveredToSchool: s.delivered_to_school === true,
        schoolReceiptConfirmed: s.school_receipt_confirmed === true,
      },
    };
  }

  /** PATCH /api/teacher/students/:id — persist the edit-profile changes (T26).
   * Writes only whitelisted fields (full_name + whitelisted profile JSONB keys);
   * refuses locked records (RECORD_LOCKED, 409). Out-of-scope students already
   * 404 via scopedStudent before any write. */
  async updateStudentProfile(user: AuthedUser, studentId: string, body: any) {
    const s = await this.scopedStudent(user, studentId);
    if (s.profile_locked_at) {
      throw new ConflictException({
        code: 'RECORD_LOCKED',
        message: 'This profile is locked — the card is already in the print pipeline.',
      });
    }
    const sets: string[] = ['updated_at = now()'];
    const params: any[] = [studentId];
    let p = 2;

    if (body.full_name != null) {
      const name = String(body.full_name).trim();
      if (name === '') {
        throw new BadRequestException({ code: 'VALIDATION', message: 'name must not be empty' });
      }
      sets.push(`full_name = $${p}`);
      params.push(name);
      p++;
    }

    const profile: Record<string, any> = {};
    const pick = (targetKey: string, sourceKeys: string[]) => {
      for (const k of sourceKeys) {
        if (body[k] != null && body[k] !== '') { profile[targetKey] = body[k]; return; }
      }
    };
    pick('father', ['fatherName', 'father', 'guardian']);      // Father name
    pick('parentMobile', ['parentMobile', 'parentWhatsApp']);  // Parent WhatsApp
    pick('phone', ['phone']);
    pick('section', ['section', 'sec']);                       // Section (dropdown A/B/C)
    pick('transportMode', ['transportMode', 'transport']);     // Transport mode
    pick('allergies', ['allergies']);
    pick('notes', ['notes']);

    if (Object.keys(profile).length > 0) {
      sets.push(`profile = profile || $${p}::jsonb`);
      params.push(profile);
      p++;
    }

    if (sets.length === 1) {
      // Nothing whitelisted to write → return the current row honestly.
      return { data: this.rosterRow({ ...s, class_name: s.class_name }) };
    }

    params.push(user.client);
    const r = await this.pool.query(
      `UPDATE students SET ${sets.join(', ')}
         WHERE id = $1 AND client_id = $${p} AND deleted_at IS NULL
         RETURNING id, full_name, admission_no, roll_no, status, class_id,
                   profile, photo_asset_id, verified_at`,
      params,
    );
    const updated = r.rows[0];
    return { data: this.rosterRow({ ...updated, class_name: s.class_name }) };
  }

  /** GET /api/teacher/forms/students — Form Settings document for students (T26).
   * Reads the school's single form_settings row; when the school has saved
   * nothing, the documented prototype defaults apply — honest defaults, never
   * a device-local or fake form. */
  async getStudentFormSettings(user: AuthedUser) {
    const { doc, updatedAt } = await this.formSettings.entityDoc(user.client ?? '', 'students');
    return {
      data: doc,
      meta: { source: 'form_settings', entity: 'students', updatedAt },
    };
  }

  /** GET /api/teacher/subjects — no teacher-subject table yet → honest empty. */
  async subjects() {
    return { data: [], meta: { available: false, reason: 'no-teacher-subject-table' } };
  }

  /**
   * GET /api/teacher/products — the published EdumID product catalogue (T21/T22).
   * Products are published by the Super Admin (Main Vendor) and are NOT
   * school-specific, so the list is a real global catalogue read from the
   * `products` table. Empty = honest (`meta.available:false`), never a sample
   * catalogue.
   */
  async products() {
    const r = await this.pool.query(
      `SELECT id, name, price, description, features, emoji, is_new, expiry
         FROM products
        WHERE published = TRUE
        ORDER BY id`,
    );
    return {
      data: r.rows.map((p: any) => ({
        id: p.id,
        name: p.name,
        productName: p.name,
        price: p.price,
        desc: p.description,
        description: p.description,
        features: p.features ?? [],
        emoji: p.emoji,
        isNew: p.is_new,
        isNewFlag: p.is_new,
        expiry: p.expiry,
      })),
      meta: { available: r.rows.length > 0, count: r.rows.length, source: 'products' },
    };
  }

  /** GET /api/teacher/products/:id — ONE published product by id (detail).
   * Real catalogue row: name, price, spec (features), description, image.
   * Unknown or unpublished id → honest NotFound (PRODUCT_NOT_FOUND), never a
   * sample product. Called only after the route's permission guard, so an
   * unauthorized caller is 403 before this guard runs. */
  async productDetail(productId: string) {
    const id = Number(productId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
    }
    const r = await this.pool.query(
      `SELECT id, name, price, description, features, emoji, is_new, expiry
         FROM products
        WHERE id = $1 AND published = TRUE`,
      [id],
    );
    if (r.rows.length === 0) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
    }
    const p = r.rows[0];
    const features = p.features ?? [];
    return {
      data: {
        id: p.id,
        name: p.name,
        productName: p.name,
        price: p.price,
        desc: p.description,
        description: p.description,
        spec: features,
        features,
        emoji: p.emoji,
        isNew: p.is_new,
        isNewFlag: p.is_new,
        expiry: p.expiry,
        // No image column exists on `products` yet — honest null, never a
        // placeholder URL.
        image: null,
      },
      meta: { available: true, source: 'products' },
    };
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
   * verification verdict (`verified` | `needs_fix` | `rejected`) + optional note.
   * A MISSING verdict defaults to `verified` — the teacher app's one-tap Verify
   * button sends an empty body (api.dart `teacherVerifyStudent`), so that real
   * call persists; an explicit invalid verdict is still rejected.
   * Class-scoped: a student outside the caller's assigned classes 404s before
   * any write (no cross-class oracle). Idempotent (re-verify refreshes).
   * `verified_at` is set only when verdict = 'verified', so the verify-queue
   * (students where verified_at IS NULL) keeps showing needs_fix/rejected
   * students until the class teacher marks them verified.
   */
  async verifyStudent(
    user: AuthedUser,
    studentId: string,
    dto: { verdict?: string; note?: string } = {},
  ) {
    // The teacher app's one-tap "Verify" (api.dart teacherVerifyStudent) sends an
    // EMPTY body — the button means "mark verified". Default a missing verdict to
    // 'verified' so that real call persists; an explicit INVALID verdict is still
    // rejected (never silently coerced to something the teacher did not choose).
    const verdict = dto?.verdict ?? 'verified';
    if (!['verified', 'needs_fix', 'rejected'].includes(verdict)) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: "verdict must be 'verified' | 'needs_fix' | 'rejected'",
      });
    }
    const note = dto?.note ?? null;
    if (note != null && String(note).length > 1000) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'note must be 1000 characters or fewer',
      });
    }
    const s = await this.scopedStudent(user, studentId); // 404 if foreign / deleted / unknown
    const r = await this.pool.query(
      `UPDATE students
         SET verification_verdict = $2,
             verification_note = $3,
             verification_by = $4,
             verified_at = CASE WHEN $5 = 'verified' THEN now() ELSE verified_at END,
             updated_at = now()
       WHERE id = $1 AND client_id = $6 AND deleted_at IS NULL
       RETURNING id, full_name, admission_no, roll_no, verified_at,
                 verification_verdict, verification_note, verification_by`,
      [studentId, verdict, note, user.sub, verdict, user.client],
    );
    if (r.rows.length === 0) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }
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

  /**
   * POST /api/teacher/proofs/:id/flag — record a proof defect (audited).
   * Body: `{reason (required, <=60), note? (<=1000)}`. Records the defect in
   * the append-only `proof_reviews` audit trail and flips the proof to
   * `changes_requested`. Class-scoped via scopedProof (foreign proof -> 404).
   */
  async flagProof(
    user: AuthedUser,
    proofId: string,
    dto: { reason?: string; note?: string },
  ) {
    const reason = String(dto?.reason ?? '').trim();
    if (!reason) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'reason is required',
      });
    }
    if (reason.length > 60) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'reason must be 60 characters or fewer',
      });
    }
    const note = dto?.note ?? null;
    if (note != null && String(note).length > 1000) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'note must be 1000 characters or fewer',
      });
    }

    const p = await this.scopedProof(user, proofId);

    // Append-only, audited record of the defect (proof_reviews is the audit trail).
    await this.pool.query(
      `INSERT INTO proof_reviews (proof_id, reviewer_id, decision, tags, remarks)
       VALUES ($1, $2, $3, $4, $5)`,
      [p.id, user.sub, 'changes_requested', JSON.stringify({ flag: true, reason }), note],
    );

    // Flagging a defect means the proof needs changes.
    const upd = await this.pool.query(
      `UPDATE proofs
        SET status = 'changes_requested', updated_at = now()
       WHERE id = $1
       RETURNING id, project_id, version, status, updated_at`,
      [p.id],
    );
    return { data: { ...upd.rows[0], proofId: p.id, flagged: true } };
  }

  /**
   * POST /api/teacher/proofs/:id/correction — raise a Type-2 data correction (audited).
   * Body: `{field (required), old_value?, new_value (required), evidence_ref?, student_id?}`.
   * Creates a `correction_requests` row (status `pending`) scoped to the proof's
   * project + one of the caller's assigned classes (C24), audited in
   * `correction_audit`.
   */
  async submitTeacherCorrection(
    user: AuthedUser,
    proofId: string,
    dto: {
      field?: string;
      old_value?: string;
      new_value?: string;
      evidence_ref?: string;
      student_id?: string;
    },
  ) {
    const field = String(dto?.field ?? '').trim();
    if (!field) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'field is required',
      });
    }
    const newValue = dto?.new_value ?? null;
    if (newValue == null || String(newValue).trim() === '') {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'new_value is required',
      });
    }
    const studentId = dto?.student_id ?? null;
    if (!studentId) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'student_id is required',
      });
    }

    const p = await this.scopedProof(user, proofId);

    // The corrected student must be in one of the caller's assigned classes
    // within this proof's project, same school (C24 scope).
    const s = await this.pool.query(
      `SELECT s.id, s.class_id, s.full_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         JOIN user_classes uc ON uc.class_id = c.id
        WHERE s.id = $1
          AND c.project_id = $2
          AND uc.user_id = $3
          AND s.client_id = $4
          AND s.deleted_at IS NULL
          AND c.deleted_at IS NULL
        LIMIT 1`,
      [studentId, p.project_id, user.sub, user.client],
    );
    if (s.rows.length === 0) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }

    // ON-RECORD old value re-read server-side where the field maps to a known column.
    const oldValue =
      field === 'full_name' || field === 'name'
        ? (s.rows[0].full_name ?? null)
        : (dto?.old_value ?? null);

    const cr = await this.pool.query(
      `INSERT INTO correction_requests
         (student_id, class_id, project_id, client_id, field, old_value,
          new_value, evidence_ref, raised_by, raised_by_role, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'teacher','pending')
       RETURNING id, student_id, class_id, project_id, client_id, field,
                 old_value, new_value, evidence_ref, raised_by, raised_by_role,
                 status, created_at`,
      [
        studentId,
        s.rows[0].class_id,
        p.project_id,
        user.client,
        field,
        oldValue,
        newValue,
        dto?.evidence_ref ?? null,
        user.sub,
      ],
    );

    // Audited: append-only correction audit trail.
    await this.pool.query(
      `INSERT INTO correction_audit (correction_id, action, actor_id, from_status, to_status, detail)
       VALUES ($1,'create',$2,NULL,'pending',$3)`,
      [
        cr.rows[0].id,
        user.sub,
        JSON.stringify({
          field,
          old_value: oldValue,
          new_value: newValue,
          raised_by_role: 'teacher',
        }),
      ],
    );

    return { data: cr.rows[0] };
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

  /**
   * GET /api/teacher/home — the teacher dashboard (prototype A. Dashboard).
   * Every tile is a real aggregate over the caller's ASSIGNED classes; a tile
   * with no backing table (project deadline) is honest null + a reason in
   * `meta`, never a sample number.
   *
   * dayProgress = classes whose attendance is marked today / assigned classes
   * (the prototype's "3/5 classes · 2 attendance pending" strip).
   */
  async home(user: AuthedUser) {
    const [profile, cls, rep, tt, notif] = await Promise.all([
      this.profile(user),
      this.classes(user),
      this.reports(user),
      this.timetable(user),
      this.notifications(user),
    ]);
    const classRows = (cls.data ?? []) as any[];
    const total = classRows.length;
    const pending = classRows.filter((c) => c.attendance === 'Pending');
    const done = total - pending.length;
    // class_timetable.day_of_week is a smallint 0=Sun..6=Sat (Postgres EXTRACT(DOW)
    // semantics — the student service reads the same). An empty table yields 0
    // today with a reason. NOTE: no `|| 7` here — that would map Sunday to 7 and
    // never match the stored 0, hiding the Sunday timetable (student side reads 0).
    const todayDow = new Date().getDay();
    const ttRows = (tt.data ?? []) as any[];
    const todayRows = ttRows.filter((t) => Number(t.dayOfWeek) === todayDow);
    const notifList = ((notif as any)?.data?.notifications ?? []) as any[];
    const stats = (rep.data ?? {}) as any;
    return {
      data: {
        teacher: profile.data,
        dayProgress: {
          done,
          total,
          pct: total ? Math.round((done / total) * 100) : 0,
          attendancePending: pending.length,
        },
        stats: {
          todayClasses: todayRows.length,
          assignedStudents: stats.studentsInScope ?? 0,
          attendancePending: pending.length,
          unverified: stats.unverified ?? 0,
          missingPhotos: stats.missingPhotos ?? 0,
          correctionRequests: stats.correctionsPending ?? 0,
          proofsPending: stats.proofsPending ?? 0,
          projectDeadlineDays: null,
        },
        classes: classRows,
        timetableToday: todayRows.map((t) => ({
          id: t.id,
          period: t.period,
          startTime: t.startTime,
          endTime: t.endTime,
          subject: t.subject,
          room: t.room,
          classId: t.classId,
          className: t.className,
        })),
        notifications: notifList.slice(0, 3),
      },
      meta: {
        available: total > 0,
        unread: ((notif as any)?.data?.unread ?? 0) as number,
        timetableAvailable: todayRows.length > 0,
        timetableReason: ttRows.length === 0 ? 'no-timetable-rows' : todayRows.length === 0 ? 'no-classes-today' : null,
        deadlineAvailable: false,
        deadlineReason: 'no-deadline-table',
      },
    };
  }

  /**
   * GET /api/teacher/wards — the students the teacher is linked to through
   * their ASSIGNED classes (attendance/marks context). This is the teacher's
   * mirror of the parent "wards" list: same class-scoped roster as
   * /teacher/students, exposed under the name the teacher app asks for.
   */
  async wards(user: AuthedUser) {
    const roster = await this.students(user);
    return {
      data: roster.data,
      meta: { available: roster.data.length > 0, source: 'assigned-classes', aliasOf: '/teacher/students' },
    };
  }

  /**
   * GET /api/teacher/notices — school notices the teacher may see: full-school
   * broadcasts + class-targeted notices of the teacher's OWN classes. A notice
   * targeted at another class/student is never returned (C24 scope).
   */
  async notices(user: AuthedUser) {
    // The `notices` table carries no per-class target columns (only
    // client_id/title/body/created_by/read_at), so the teacher's broadcast is
    // every non-deleted notice of the caller's own school (C24 · own-school
    // scope). The old query referenced n.target_scope / n.target_ids, which do
    // not exist → Postgres "column does not exist" → 500. Real schema only.
    const r = await this.pool.query(
      `SELECT n.id, n.title, n.body, n.created_by, n.created_at, n.read_at
         FROM notices n
        WHERE n.client_id = $1 AND n.deleted_at IS NULL
        ORDER BY n.created_at DESC`,
      [user.client],
    );
    return {
      data: r.rows.map((n: any) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        createdBy: n.created_by,
        createdAt: n.created_at,
        readAt: n.read_at ?? null,
        targetScope: 'full_school',
        targetIds: [],
      })),
      meta: { available: r.rows.length > 0, scope: 'own-school-broadcast' },
    };
  }

  /**
   * POST /api/teacher/attendance — the teacher app's "Submit attendance".
   *
   * Accepts the prototype's payload (`{class_id, date, attendance:{studentId:
   * 'P'|'A'|'Lt'|...}}`) as well as the canonical bulk DTO
   * (`{class_id, att_date, marks:[{student_id, status}]}`) and delegates to the
   * ONE audited write path, `AttendanceService.bulkMark`, which re-checks the
   * caller's assignment server-side (C16) and upserts marked_by = caller.
   *
   * Statuses the schema actually stores: present | absent | late (DB check
   * constraint). The prototype's "Leave" is therefore rejected with a named
   * code instead of being silently stored as something it is not.
   */
  async markAttendance(user: AuthedUser, body: any) {
    const classId: string | undefined = body?.class_id ?? body?.classId;
    const attDate: string | undefined = body?.att_date ?? body?.date;
    const period = body?.period ?? null;
    if (!classId) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'class_id is required' });
    }
    if (!attDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(attDate))) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'date must be YYYY-MM-DD' });
    }

    // Accept either an explicit marks[] or the prototype's student→status map.
    let raw: { student_id: any; status: any }[] = [];
    if (Array.isArray(body?.marks)) {
      raw = body.marks.map((m: any) => ({ student_id: m?.student_id ?? m?.studentId, status: m?.status }));
    } else if (body?.attendance && typeof body.attendance === 'object') {
      raw = Object.entries(body.attendance).map(([studentId, status]) => ({ student_id: studentId, status }));
    }
    if (raw.length === 0) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'attendance map (or marks[]) must contain at least one student',
      });
    }

    const dto: BulkMarkDto = {
      class_id: classId,
      att_date: String(attDate),
      period: period === null || period === undefined ? null : Number(period),
      marks: raw.map((m) => ({
        student_id: String(m.student_id),
        status: this.normalizeAttendanceStatus(m.status),
      })),
    } as BulkMarkDto;

    const res = await this.attendance.bulkMark(user, dto);
    return { ...res, meta: { source: 'teacher.attendance', statuses: ['present', 'absent', 'late'] } };
  }

  /** Prototype short codes → the three stored attendance states. */
  private normalizeAttendanceStatus(value: any): 'present' | 'absent' | 'late' {
    const v = String(value ?? '').trim().toLowerCase();
    if (['p', 'present', 'on', '1'].includes(v)) return 'present';
    if (['a', 'absent', 'off', '0'].includes(v)) return 'absent';
    if (['lt', 'late'].includes(v)) return 'late';
    if (['l', 'leave', 'lv'].includes(v)) {
      // The prototype offers Leave, but attendance.status only stores
      // present|absent|late (DB check constraint) — never relabel a leave as
      // late/absent and store it.
      throw new BadRequestException({
        code: 'ATTENDANCE_STATUS_UNSUPPORTED',
        message:
          "'leave' is not a stored attendance state yet (schema allows present | absent | late). " +
          'Mark absent, or request a schema change to add leave.',
      });
    }
    throw new BadRequestException({
      code: 'INVALID_ATTENDANCE_STATUS',
      message: `Unknown attendance status '${value}'. Stored states: present | absent | late.`,
    });
  }

  /**
   * POST /api/teacher/marks — marks/exam entry.
   *
   * HONEST GAP: the schema has NO marks/exam/result table (checked:
   * information_schema has no table matching mark|grade|exam|result|subject),
   * and the teacher prototype has no marks screen either. Nothing is written —
   * the route answers 501 with the reason instead of faking a save. Enabling it
   * needs an additive `exam_marks` migration (owner approval) first.
   */
  async saveMarks(_user: AuthedUser, _body: any) {
    throw new NotImplementedException({
      code: 'MARKS_NOT_CONFIGURED',
      message:
        'Marks entry has no backing table in the EdumID schema yet; nothing was written. ' +
        'Add an exam_marks migration (owner approval) to enable this endpoint.',
    });
  }

  /** GET /api/teacher/deadlines — no deadline table yet → honest empty. */
  async deadlines() {
    return { data: [], meta: { available: false, reason: 'no-deadline-table' } };
  }

  /**
   * GET /api/teacher/social-cards — the caller's school recognition cards
   * (T23). Real rows from `social_cards`, client-scoped (the caller's own
   * school, C24); empty = honest (`meta.available:false`), never a sample.
   */
  async socialCards(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT id, card_type, title, who, sub, emoji, created_at
         FROM social_cards
        WHERE client_id = $1
        ORDER BY created_at DESC`,
      [user.client],
    );
    return {
      data: r.rows.map((c: any) => ({
        id: c.id,
        cardType: c.card_type,
        title: c.title,
        who: c.who,
        sub: c.sub,
        emoji: c.emoji,
        createdAt: c.created_at,
      })),
      meta: { available: r.rows.length > 0, count: r.rows.length, source: 'social_cards' },
    };
  }

  /**
   * POST /api/teacher/reprint-requests/:id/decision `{decision:'approve'|'reject', note?}`
   * — the CLASS-SCOPED teacher reprint decision (C25, prototype line 3627).
   *
   * The prototype (teacher_app_hermes.html T_screenReprint / T_screenReprintDetail)
   * shows an active Approve / Reject pair for a Pending reprint, and its
   * conn-banner names exactly this route. The teacher decides ONLY a reprint
   * whose student sits in one of the caller's assigned classes (C24/BR-046) —
   * a reprint outside that set 404s before any write (no cross-class oracle).
   *
   * Approve records the school-side decision (school_approved_by/at) and moves
   * the status to `approved`; the C38/C57 vendor `resolve` (a different role)
   * still assigns liability + price afterwards. Reject moves it to `rejected`
   * with the reason. Both are appended to `reprint_audit` (C25 audit trail).
   * An already-decided reprint (status !== 'pending') answers 409/400
   * ALREADY_DECIDED — never a silent re-decision.
   */
  async decideReprint(
    user: AuthedUser,
    id: string,
    dto: { decision?: string; note?: string } = {},
  ) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code: 'REPRINT_NOT_FOUND' });
    }
    const decision = dto?.decision;
    if (decision !== 'approve' && decision !== 'reject') {
      throw new BadRequestException({
        code: 'INVALID_DECISION',
        message: "decision must be 'approve' or 'reject'",
      });
    }
    // Class-scoped load: the reprint's student must be in one of the caller's
    // assigned classes (C24 · BR-046). Foreign / unassigned → 404.
    const rr = await this.pool.query(
      `SELECT r.id, r.project_id, r.original_student_id, r.status, r.reason,
              r.quantity, r.request_channel, r.created_at
         FROM reprint_requests r
         JOIN projects pr ON pr.id = r.project_id
         JOIN students s ON s.id = r.original_student_id
         JOIN user_classes uc ON uc.class_id = s.class_id
        WHERE r.id = $1 AND pr.client_id = $2 AND uc.user_id = $3
        LIMIT 1`,
      [id, user.client, user.sub],
    );
    const row = rr.rows[0];
    if (!row) throw new NotFoundException({ code: 'REPRINT_NOT_FOUND' });
    if (row.status !== 'pending') {
      throw new BadRequestException({
        code: 'ALREADY_DECIDED',
        message: 'This reprint is already decided (C25)',
      });
    }
    const note = dto?.note ?? null;
    let upd;
    if (decision === 'approve') {
      upd = await this.pool.query(
        `UPDATE reprint_requests
            SET status = 'approved', school_approved_by = $1, school_approved_at = now()
          WHERE id = $2 RETURNING *`,
        [user.sub, id],
      );
    } else {
      const reason =
        note != null && String(note).trim() !== '' ? String(note).trim() : 'Rejected by class teacher';
      upd = await this.pool.query(
        `UPDATE reprint_requests
            SET status = 'rejected', reject_reason = $1, school_approved_by = $2,
                school_approved_at = now()
          WHERE id = $3 RETURNING *`,
        [reason, user.sub, id],
      );
    }
    // Append-only C25 audit trail (mirrors reprint_audit.action vocabulary).
    await this.pool.query(
      `INSERT INTO reprint_audit (reprint_id, action, actor_id, from_status, to_status, detail)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        id,
        'teacher.decision',
        user.sub,
        row.status,
        decision === 'approve' ? 'approved' : 'rejected',
        JSON.stringify({ decision, note }),
      ],
    );
    return {
      data: {
        id: upd.rows[0].id,
        status: upd.rows[0].status,
        schoolApprovedBy: upd.rows[0].school_approved_by ?? null,
        schoolApprovedAt: upd.rows[0].school_approved_at ?? null,
        rejectReason: upd.rows[0].reject_reason ?? null,
        decision,
        note,
      },
    };
  }

  /**
   * GET /api/teacher/card-deliveries — the per-student card delivery state for
   * the caller's assigned classes (prototype "Receive cards", C26). Derived
   * honestly from the append-only `card_events` (send_print / receipt-received),
   * never fabricated: a student with no send_print event is `not_sent`. The
   * list is bounded by the caller's `user_classes` + own `client_id`.
   */
  async cardDeliveries(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT s.id, s.full_name, s.admission_no, s.roll_no, s.class_id,
              c.name AS class_name,
              (SELECT MAX(ce.created_at) FROM card_events ce
                WHERE ce.student_id = s.id AND ce.stage = 'send_print') AS sent_at,
              (SELECT MAX(ce.created_at) FROM card_events ce
                WHERE ce.student_id = s.id AND ce.stage = 'receipt'
                  AND ce.status = 'received') AS received_at
         FROM students s
         JOIN user_classes uc ON uc.class_id = s.class_id
         LEFT JOIN classes c ON c.id = s.class_id
        WHERE uc.user_id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY c.name, s.roll_no NULLS LAST`,
      [user.sub, user.client],
    );
    return {
      data: r.rows.map((x: any) => {
        const sentAt = x.sent_at ?? null;
        const receivedAt = x.received_at ?? null;
        return {
          id: x.id,
          name: x.full_name,
          admissionNo: x.admission_no,
          rollNo: x.roll_no,
          className: x.class_name,
          sentAt,
          receivedAt,
          deliveryStatus: receivedAt ? 'received' : sentAt ? 'sent' : 'not_sent',
        };
      }),
      meta: {
        available: r.rows.length > 0,
        count: r.rows.length,
        source: 'card_events',
      },
    };
  }
}
