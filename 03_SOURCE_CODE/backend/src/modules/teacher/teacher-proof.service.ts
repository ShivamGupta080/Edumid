import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Teacher Phase-1 proof REVIEW (ID-card) — the three WRITE/READ routes the
 * teacher proof screen needs on top of the existing `GET /teacher/proof-queue`:
 *
 *   GET  /teacher/proofs/:id             proof detail for review (read)
 *   POST /teacher/proofs/:id/flag        flag a defect  (proof_reviews + proofs.status)
 *   POST /teacher/proofs/:id/correction  raise a data correction (correction_requests)
 *
 * Deliberately a SEPARATE file from `TeacherService`: that file carries the
 * owner's uncommitted WIP and must not be reformatted/overwritten.
 *
 * Authority model (mirrors the rest of the teacher console):
 *   • RBAC — `proof.review` (GET/flag) and `student.edit` (correction). Both are
 *     keys the `teacher` role ALREADY holds (migrations_chain/0010 §role_permissions),
 *     so no new key and no grant migration.
 *   • A permission key is not a role gate: the Principal (`school_admin`) holds
 *     `proof.review` too, but a teacher-only surface must not be reachable by a
 *     school-authority token — final proof approval is `POST /school/proofs/:id/sign-off`
 *     (C36). So the ROLE is asserted first, before any row lookup (403 outranks 404).
 *   • CLASS SCOPE (matrix §6, same rule as `assertTeacherClassScope` in
 *     school-data.service.ts): a teacher may only touch a proof whose project has
 *     a class in their OWN `user_classes`. A foreign proof / foreign class answers
 *     the SAME 404 as a missing id — existence never leaks.
 *   • Every write is audited in the SAME transaction as the row it records.
 */

/** A proof plus the caller-visible classes of its project. */
interface ProofContext {
  proof: {
    id: string;
    project_id: string;
    version: number;
    status: string;
    created_at: string;
    updated_at: string;
    watermarked_pdf_url: string | null;
    project_name: string;
    project_status: string;
    product_kind: string | null;
    client_id: string;
  };
  classes: Array<{ id: string; name: string; classScope: string | null }>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class TeacherProofService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  // ─────────────────────────── gates ───────────────────────────

  /** Role gate: the class teacher (or the platform Owner). Deny before touch. */
  private assertTeacherSurface(user: AuthedUser): void {
    if (user?.role === 'teacher' || user?.role === 'super_admin') return;
    throw new ForbiddenException({
      code: 'NOT_AUTHORISED',
      message:
        'This proof-review surface belongs to the class teacher; the Principal approves a proof on POST /school/proofs/:id/sign-off (C36)',
    });
  }

  /** Malformed-:id guard — a non-UUID id must 404, never reach pg as a 22P02 500. */
  private assertProofId(proofId: string): void {
    if (!UUID_RE.test(proofId)) throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
  }

  /**
   * Load the proof + the classes of its project the caller may see. Teacher:
   * only classes assigned to them (`user_classes`); no assignment in the proof's
   * project → 404 PROOF_NOT_FOUND (foreign class-scope proof, never a 403 that
   * would confirm the id exists).
   */
  private async loadProof(user: AuthedUser, proofId: string): Promise<ProofContext> {
    this.assertProofId(proofId);
    const r = await this.pool.query(
      `SELECT p.id, p.project_id, p.version, p.status, p.created_at, p.updated_at,
              p.watermarked_pdf_url,
              pr.name AS project_name, pr.status AS project_status,
              pr.product_kind, pr.client_id
         FROM proofs p
         JOIN projects pr ON pr.id = p.project_id
        WHERE p.id = $1`,
      [proofId],
    );
    const proof = r.rows[0] as ProofContext['proof'] | undefined;
    if (!proof) throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    // Client (campus) scope — a proof of another school is indistinguishable
    // from a missing one.
    if (user.client && proof.client_id !== user.client) {
      throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    }
    if (user.role === 'teacher' && !user.client) {
      throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    }

    const classesRes = await this.pool.query(
      user.role === 'teacher'
        ? `SELECT c.id, c.name, c.class_scope
             FROM user_classes uc
             JOIN classes c ON c.id = uc.class_id
            WHERE uc.user_id = $1 AND c.project_id = $2 AND c.deleted_at IS NULL
            ORDER BY c.name`
        : `SELECT c.id, c.name, c.class_scope
             FROM classes c
            WHERE c.project_id = $1 AND c.deleted_at IS NULL
            ORDER BY c.name`,
      user.role === 'teacher' ? [user.sub, proof.project_id] : [proof.project_id],
    );
    const classes = classesRes.rows.map((c) => ({
      id: c.id as string,
      name: c.name as string,
      classScope: (c.class_scope ?? null) as string | null,
    }));
    if (user.role === 'teacher' && classes.length === 0) {
      // Not one of the teacher's classes → same answer as a missing proof.
      throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    }
    return { proof, classes };
  }

  /** The transaction-scoped audit row (same columns AuditService.write uses). */
  private async audit(
    db: PoolClient,
    entry: {
      actorId: string;
      action: string;
      target: string;
      tenant: string | null;
      meta: Record<string, unknown>;
    },
  ): Promise<void> {
    await db.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1,$2,$3,$4,$5)`,
      [entry.actorId, entry.action, entry.target, entry.tenant, JSON.stringify(entry.meta)],
    );
  }

  // ─────────────────────── 1. proof detail ───────────────────────

  /**
   * GET /teacher/proofs/:id — everything the proof-review screen renders: the
   * proof row, its project + class, and the students of the caller's own
   * class(es) in that project with the ID-card fields that the proof verifies
   * (admission no, full name, DOB, blood group, guardian) plus their photo ref.
   *
   * `dob` / `bloodGroup` / `guardian` live in `students.profile` jsonb (there is
   * no dedicated column) — projected as-is, `null` when the school never
   * recorded the value (the UI renders an honest '—', never a sample).
   */
  async detail(user: AuthedUser, proofId: string) {
    this.assertTeacherSurface(user);
    const { proof, classes } = await this.loadProof(user, proofId);

    const classIds = classes.map((c) => c.id);
    const studentsRes = await this.pool.query(
      `SELECT s.id, s.admission_no, s.full_name, s.roll_no, s.class_id,
              s.photo_asset_id,
              s.profile->>'dob'        AS dob,
              s.profile->>'bloodGroup' AS blood_group,
              s.profile->>'guardian'   AS guardian,
              pa.id AS photo_id,
              COALESCE(pa.processed_url, pa.original_url) AS photo_url,
              pa.review_status AS photo_status
         FROM students s
         LEFT JOIN LATERAL (
              SELECT id, original_url, processed_url, review_status
                FROM photo_assets
               WHERE client_id = s.client_id
                 AND (match_key = s.id::text OR id = s.photo_asset_id)
               ORDER BY (review_status = 'approved') DESC,
                        (id = s.photo_asset_id) DESC,
                        created_at DESC
               LIMIT 1
         ) pa ON TRUE
        WHERE s.client_id = $1
          AND s.class_id = ANY($2::uuid[])
          AND s.deleted_at IS NULL
        ORDER BY s.roll_no NULLS LAST, s.admission_no`,
      [proof.client_id, classIds],
    );

    const flagsRes = await this.pool.query(
      `SELECT id, reviewer_id, decision, tags, remarks, created_at
         FROM proof_reviews
        WHERE proof_id = $1
        ORDER BY created_at DESC
        LIMIT 50`,
      [proofId],
    );

    const correctionsRes = await this.pool.query(
      `SELECT id, student_id, class_id, field, old_value, new_value, evidence_ref,
              raised_by, raised_by_role, status, created_at
         FROM correction_requests
        WHERE client_id = $1 AND project_id = $2 AND class_id = ANY($3::uuid[])
        ORDER BY created_at DESC
        LIMIT 100`,
      [proof.client_id, proof.project_id, classIds],
    );

    return {
      data: {
        id: proof.id,
        projectId: proof.project_id,
        version: proof.version,
        status: proof.status,
        createdAt: proof.created_at,
        updatedAt: proof.updated_at,
        watermarkedPdfUrl: proof.watermarked_pdf_url,
        project: {
          id: proof.project_id,
          name: proof.project_name,
          status: proof.project_status,
          productKind: proof.product_kind ?? null,
          clientId: proof.client_id,
        },
        // The prototype reviews one class at a time; `class` is the first of the
        // caller's own classes in this project (null only for a school-wide
        // caller on a project with no classes).
        class: classes[0] ?? null,
        classes,
        students: studentsRes.rows.map((s) => ({
          id: s.id,
          admissionNo: s.admission_no,
          fullName: s.full_name,
          rollNo: s.roll_no,
          classId: s.class_id,
          dob: s.dob ?? null,
          bloodGroup: s.blood_group ?? null,
          guardianName: s.guardian ?? null,
          photo: {
            assetId: s.photo_id ?? s.photo_asset_id ?? null,
            url: s.photo_url ?? null,
            reviewStatus: s.photo_status ?? null,
            approved: s.photo_status === 'approved',
          },
        })),
        flags: flagsRes.rows.map((f) => ({
          id: f.id,
          decision: f.decision,
          reason: (f.tags && f.tags.reason) || null,
          note: f.remarks ?? null,
          reviewerId: f.reviewer_id ?? null,
          createdAt: f.created_at,
        })),
        corrections: correctionsRes.rows.map((c) => ({
          id: c.id,
          studentId: c.student_id,
          classId: c.class_id,
          field: c.field,
          oldValue: c.old_value,
          newValue: c.new_value,
          evidenceRef: c.evidence_ref,
          raisedBy: c.raised_by,
          raisedByRole: c.raised_by_role,
          status: c.status,
          createdAt: c.created_at,
        })),
      },
      meta: { classScoped: user.role === 'teacher', classCount: classes.length, studentCount: studentsRes.rowCount },
    };
  }

  // ─────────────────────── 2. flag a proof ───────────────────────

  /**
   * POST /teacher/proofs/:id/flag — the teacher records a defect against the
   * proof. Reuses the REAL review ledger (`proof_reviews`, the same table the
   * school sign-off writes) with decision `changes_requested`, and moves the
   * proof back to `changes_requested` so it reappears in the proof queue — a
   * flag that only lived in a log would be a silent success.
   *
   * Audited: `proof.flagged` (target `proof:<id>`), same transaction.
   * An already-approved proof is refused (409) — a signed proof is not
   * silently reopened by a teacher.
   */
  async flag(user: AuthedUser, proofId: string, dto: { reason: string; note?: string }) {
    this.assertTeacherSurface(user);
    const { proof } = await this.loadProof(user, proofId);
    if (proof.status === 'approved') {
      throw new ConflictException({
        code: 'PROOF_ALREADY_APPROVED',
        message: 'This proof is already approved; raise a correction instead (C7/C36)',
      });
    }

    const db = await this.pool.connect();
    try {
      await db.query('BEGIN');
      const rev = await db.query(
        `INSERT INTO proof_reviews (proof_id, reviewer_id, decision, tags, remarks)
         VALUES ($1, $2, 'changes_requested', $3, $4)
         RETURNING id, created_at`,
        [proofId, user.sub, JSON.stringify({ reason: dto.reason }), dto.note ?? null],
      );
      await db.query(
        `UPDATE proofs SET status = 'changes_requested', updated_at = now() WHERE id = $1`,
        [proofId],
      );
      await this.audit(db, {
        actorId: user.sub,
        action: 'proof.flagged',
        target: `proof:${proofId}`,
        tenant: `client:${proof.client_id}`,
        meta: {
          reason: dto.reason,
          note: dto.note ?? null,
          from_status: proof.status,
          to_status: 'changes_requested',
          review_id: rev.rows[0].id,
          classes: proof.project_id,
        },
      });
      await db.query('COMMIT');
      return {
        data: {
          proofId,
          flagged: true,
          status: 'changes_requested',
          reviewId: rev.rows[0].id,
          reason: dto.reason,
          note: dto.note ?? null,
          flaggedBy: user.sub,
          createdAt: rev.rows[0].created_at,
        },
      };
    } catch (err) {
      await db.query('ROLLBACK');
      throw err;
    } finally {
      db.release();
    }
  }

  // ──────────────────── 3. raise a correction ────────────────────

  /**
   * POST /teacher/proofs/:id/correction — the teacher raises a Type-2 data
   * correction against a student of the proof's own class. Writes the SAME
   * table `GET /teacher/corrections` reads (`correction_requests`, columns
   * identical to `CorrectionsService.raise`), plus the append-only
   * `correction_audit` row, plus `audit_events` — all one transaction, so the
   * correction is visible to the teacher immediately or not at all.
   *
   * `old_value` is the ON-RECORD value: it is re-read server-side for every
   * field that maps to a real student column / profile key (the client never
   * decides the canonical old value). `student_id` is optional ONLY because the
   * task's body is {field, old_value, new_value, evidence_ref}: when the proof's
   * class holds exactly one student it is resolved automatically, otherwise the
   * caller must name the student (400 STUDENT_REQUIRED) — never a guess.
   */
  async correction(
    user: AuthedUser,
    proofId: string,
    dto: {
      field: string;
      old_value?: string;
      new_value: string;
      evidence_ref?: string;
      student_id?: string;
    },
  ) {
    this.assertTeacherSurface(user);
    const { proof, classes } = await this.loadProof(user, proofId);
    const classIds = classes.map((c) => c.id);

    if (dto.student_id && !UUID_RE.test(dto.student_id)) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }
    let studentId = dto.student_id ?? null;
    if (!studentId) {
      const only = await this.pool.query(
        `SELECT id FROM students
          WHERE client_id = $1 AND class_id = ANY($2::uuid[]) AND deleted_at IS NULL
          ORDER BY roll_no NULLS LAST, admission_no
          LIMIT 2`,
        [proof.client_id, classIds],
      );
      if (only.rows.length === 0) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
      if (only.rows.length > 1) {
        throw new BadRequestException({
          code: 'STUDENT_REQUIRED',
          message: 'student_id is required when the proof class holds more than one student',
        });
      }
      studentId = only.rows[0].id as string;
    }

    const st = await this.pool.query(
      `SELECT s.id, s.class_id, s.full_name, s.admission_no, s.profile
         FROM students s
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL`,
      [studentId, proof.client_id],
    );
    const student = st.rows[0];
    // The student must sit in one of the proof's (caller's own) classes.
    if (!student || !classIds.includes(student.class_id)) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }

    // ON-RECORD value, re-read server-side for every known field (same rule as
    // CorrectionsService.raise: the body's old_value is never trusted).
    const profile = (student.profile ?? {}) as Record<string, unknown>;
    const knownOld: Record<string, string | null> = {
      full_name: student.full_name ?? null,
      name: student.full_name ?? null,
      admission_no: student.admission_no ?? null,
      dob: (profile.dob as string) ?? null,
      bloodGroup: (profile.bloodGroup as string) ?? null,
      blood_group: (profile.bloodGroup as string) ?? null,
      guardian: (profile.guardian as string) ?? null,
      guardian_name: (profile.guardian as string) ?? null,
    };
    const oldValue = Object.prototype.hasOwnProperty.call(knownOld, dto.field)
      ? knownOld[dto.field]
      : (dto.old_value ?? null);

    const db = await this.pool.connect();
    try {
      await db.query('BEGIN');
      const ins = await db.query(
        `INSERT INTO correction_requests
           (student_id, class_id, project_id, client_id, field, old_value, new_value,
            evidence_ref, raised_by, raised_by_role, teacher_id, note, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'teacher',$9,$10,'pending')
         RETURNING id, student_id, class_id, project_id, field, old_value, new_value,
                   evidence_ref, raised_by, raised_by_role, status, created_at`,
        [
          studentId,
          student.class_id,
          proof.project_id,
          proof.client_id,
          dto.field,
          oldValue,
          dto.new_value,
          dto.evidence_ref ?? null,
          user.sub,
          `raised from teacher proof review of proof ${proofId}`,
        ],
      );
      const row = ins.rows[0];
      await db.query(
        `INSERT INTO correction_audit (correction_id, action, actor_id, from_status, to_status, detail)
         VALUES ($1,'create',$2,NULL,'pending',$3)`,
        [
          row.id,
          user.sub,
          JSON.stringify({
            field: dto.field,
            old_value: oldValue,
            new_value: dto.new_value,
            raised_by_role: 'teacher',
            source: `proof:${proofId}`,
          }),
        ],
      );
      await this.audit(db, {
        actorId: user.sub,
        action: 'proof.correction_requested',
        target: `proof:${proofId}`,
        tenant: `client:${proof.client_id}`,
        meta: {
          correction_id: row.id,
          student_id: studentId,
          field: dto.field,
          old_value: oldValue,
          new_value: dto.new_value,
          evidence_ref: dto.evidence_ref ?? null,
        },
      });
      await db.query('COMMIT');
      return {
        data: {
          id: row.id,
          proofId,
          studentId: row.student_id,
          classId: row.class_id,
          projectId: row.project_id,
          field: row.field,
          oldValue: row.old_value,
          newValue: row.new_value,
          evidenceRef: row.evidence_ref,
          raisedBy: row.raised_by,
          raisedByRole: row.raised_by_role,
          status: row.status,
          createdAt: row.created_at,
        },
      };
    } catch (err) {
      await db.query('ROLLBACK');
      throw err;
    } finally {
      db.release();
    }
  }
}
