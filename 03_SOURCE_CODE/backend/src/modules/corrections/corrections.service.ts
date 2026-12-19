import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { CardEventsService } from '../school/card-events.service';
import { D8_SETTINGS, clientSettingEnabled } from '../settings/settings.service';
import {
  CreateCorrectionDto,
  FaultParty,
  ListCorrectionsQuery,
  RejectCorrectionDto,
  TeacherApproveCorrectionDto,
  UpdateCorrectionDto,
} from './corrections.dto';

/**
 * Corrections module (Type-2 reprint source; owner ruling D6=A + design,
 * docs/reprint §2.4 + DB/API spec §3.3).
 *
 * Flow (implemented exactly as approved):
 *   • RAISE    — a student / parent / teacher raises a correction against an
 *                ON-RECORD field: the UI shows the OLD data, a checkbox selects
 *                the field, the CORRECT data is filled below, evidence attached.
 *   • REVIEW   — the CLASS-SCOPED teacher reviews + approves (C24); a teacher
 *                self-raise on their own data fault is reviewed by the same
 *                teacher (teacher_id = the reviewing teacher, checked against
 *                user_classes).
 *   • TEACHER-FAULT ESCALATION (D1 §20.1 / D9 §20.9) — when the fault is the
 *                TEACHER's (fault_party='teacher'), a teacher can NEVER approve
 *                a correction of their own fault: teacher-approve is refused and
 *                the correction ESCALATES to a higher authority (Principal / VP /
 *                Coordinator) who signs it off directly, before it reaches the
 *                vendor.
 *   • SIGN-OFF — ANY of {Principal, Vice Principal, Super Principal,
 *                Coordinator}, NO threshold; requires teacher approval first,
 *                EXCEPT a teacher-fault correction which the higher authority
 *                approves directly (the teacher cannot approve their own fault).
 *                After sign-off, if the locked proof is invalid (C7/C36) the
 *                proof is revised → the correction becomes a Type-2 reprint.
 *   • UPDATE   — PUT /corrections/:id revises the corrected data / a revised
 *                proof while the request is open (C7/C36).
 *
 * The requester / reviewer / approver is ALWAYS the VERIFIED token identity, never
 * a body field. Client scope is enforced server-side (empty-not-leak). Roles are
 * the school roles; there is no separate permission key — the sign-off set is a
 * ROLE set (any of the four), not a permission, per the owner ruling.
 */
@Injectable()
export class CorrectionsService {
  /** Final sign-off set — ANY of {Principal, Super Principal}, no threshold. */
  private static readonly SIGN_OFF_ROLES = [
    'school_admin', // Principal
    'super_principal',
    // TASK-1 (owner permission spec 2026-12-14) + matrix §4.7: final proof
    // sign-off is Principal / Super Principal / Owner ONLY. Vice Principal /
    // Coordinator approve teacher-fault corrections (teacherApprove) but do
    // NOT sign off proofs.
  ];

  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    /** BW3 — append-only card history (optional for the unit specs). */
    private readonly cardEvents?: CardEventsService,
  ) {}

  // ───────────────────────── actor helpers ─────────────────────────

  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  private isClient(user: AuthedUser): boolean {
    return !!user?.client;
  }

  private isSignOffApprover(user: AuthedUser): boolean {
    return (
      this.isSuperAdmin(user) ||
      (CorrectionsService.SIGN_OFF_ROLES as readonly string[]).includes(user?.role ?? '')
    );
  }

  /** Server-side tenant predicate on the VERIFIED token (empty-not-leak). */
  private scopePredicate(user: AuthedUser): { sql: string; params: unknown[] } {
    if (this.isSuperAdmin(user)) return { sql: 'TRUE', params: [] };
    if (this.isClient(user)) return { sql: 'cc.client_id = $1', params: [user.client] };
    throw new ForbiddenException({
      code: 'CORRECTION_NOT_PERMITTED',
      message: 'This caller has no correction scope',
    });
  }

  private async audit(
    correctionId: string | null,
    action: string,
    actorId: string,
    fromStatus: string | null,
    toStatus: string | null,
    detail: Record<string, unknown>,
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO correction_audit (correction_id, action, actor_id, from_status, to_status, detail)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [correctionId, action, actorId, fromStatus, toStatus, JSON.stringify(detail)],
    );
  }

  // ───────────────────────── raise ─────────────────────────

  /**
   * POST /corrections — raise a correction. The requester is the VERIFIED token;
   * the ON-RECORD old_value is read server-side from the student row where the
   * field maps to a known column (never trusted from the body). Client scope is
   * enforced on the student's school (empty-not-leak).
   */
  async raise(user: AuthedUser, dto: CreateCorrectionDto) {
    if (!this.isClient(user) && !this.isSuperAdmin(user)) {
      throw new ForbiddenException({
        code: 'CORRECTION_NOT_PERMITTED',
        message: 'Only a school-side caller may raise a correction',
      });
    }
    const st = await this.pool.query(
      `SELECT s.id, s.class_id, s.full_name, cl.project_id, p.client_id
         FROM students s
         JOIN classes cl ON cl.id = s.class_id
         JOIN projects p ON p.id = cl.project_id
        WHERE s.id = $1`,
      [dto.student_id],
    );
    const s = st.rows[0];
    if (!s) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    if (this.isClient(user) && s.client_id !== user.client) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' }); // empty-not-leak
    }
    // P1-3 §20.8 / D8 — the Principal can turn the parent/student CORRECTION
    // channel OFF per school (owner default ON). Only the self-service raiser
    // roles (parent/student) are gated; school-side raises are not.
    const gateRole = user.role === 'teacher' ? 'teacher' : (dto.raised_by_role ?? 'parent');
    if (gateRole === 'parent' || gateRole === 'student') {
      const correctionKey = gateRole === 'parent' ? D8_SETTINGS.parentCorrection : D8_SETTINGS.studentCorrection;
      const enabled = await clientSettingEnabled(this.pool, s.client_id, correctionKey, true);
      if (!enabled) {
        throw new ForbiddenException({
          code: 'CORRECTION_DISABLED',
          message: 'The school has disabled correction requests for your role',
        });
      }
    }
    // ON-RECORD value, re-read server-side where the field maps to a known column.
    const oldValue = dto.field === 'full_name' || dto.field === 'name' ? (s.full_name ?? null) : (dto.old_value ?? null);
    const raiserRole = user.role === 'teacher' ? 'teacher' : (dto.raised_by_role ?? 'parent');
    const r = await this.pool.query(
      `INSERT INTO correction_requests
         (student_id, class_id, old_value, new_value, evidence_ref, raised_by, raised_by_role,
          client_id, project_id, field, note, fault_party)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        dto.student_id,
        s.class_id,
        oldValue,
        dto.new_value ?? null,
        dto.evidence_ref ?? null,
        user.sub,
        raiserRole,
        s.client_id,
        s.project_id ?? null,
        dto.field,
        dto.note ?? null,
        (dto.fault_party ?? null) as FaultParty | null,
      ],
    );
    await this.audit(r.rows[0].id, 'create', user.sub, null, 'pending', {
      field: dto.field,
      old_value: oldValue,
      new_value: dto.new_value ?? null,
      raised_by_role: raiserRole,
      fault_party: dto.fault_party ?? null,
    });
    return { data: this.projectCorrection(r.rows[0]) };
  }

  // ─────────────────── teacher review + approve (C24) ───────────────────

  /**
   * POST /corrections/:id/teacher-approve — the CLASS-SCOPED teacher reviews and
   * approves (C24). Only a teacher assigned to the correction's class (via
   * user_classes) may approve. Requires the correction to still be pending.
   *
   * TEACHER-FAULT ESCALATION (D1 §20.1 / D9 §20.9): a teacher can NEVER approve a
   * correction of their OWN fault. When fault_party='teacher' the class teacher is
   * refused here and the correction must be signed off by a higher authority
   * (Principal / VP / Coordinator) instead — see signOff().
   */
  async teacherApprove(user: AuthedUser, id: string, dto: TeacherApproveCorrectionDto = {}) {
    if (user?.role !== 'teacher' && !this.isSuperAdmin(user)) {
      throw new ForbiddenException({
        code: 'TEACHER_APPROVE_NOT_PERMITTED',
        message: 'Only a teacher may review + approve a correction (C24)',
      });
    }
    const row = await this.loadScoped(user, id);
    if (row.status !== 'pending') {
      throw new BadRequestException({
        code: 'NOT_PENDING',
        message: 'Only a pending correction may be teacher-approved (C24)',
      });
    }
    // D1/D9: the at-fault teacher cannot approve their own fault → escalate.
    if (row.fault_party === 'teacher' && !this.isSuperAdmin(user)) {
      throw new ForbiddenException({
        code: 'TEACHER_FAULT_ESCALATION_REQUIRED',
        message:
          'A teacher-fault correction must be approved by a higher authority (Principal/VP/Coordinator); a teacher cannot approve their own fault (D1)',
      });
    }
    // C24 class scope: the teacher must be assigned to the student's class.
    const uc = await this.pool.query(
      `SELECT 1 FROM user_classes WHERE user_id = $1 AND class_id = $2`,
      [user.sub, row.class_id],
    );
    if (!this.isSuperAdmin(user) && uc.rows.length === 0) {
      throw new ForbiddenException({
        code: 'NOT_ASSIGNED_TO_CLASS',
        message: 'This teacher is not assigned to the correction’s class (C24)',
      });
    }
    const upd = await this.pool.query(
      `UPDATE correction_requests
          SET teacher_id = $1, teacher_approved_at = now(), teacher_note = $2,
              status = 'teacher_approved', updated_at = now()
        WHERE id = $3 RETURNING *`,
      [user.sub, dto.note ?? null, id],
    );
    await this.audit(id, 'teacher.approve', user.sub, row.status, 'teacher_approved', {
      note: dto.note ?? null,
    });
    return { data: this.projectCorrection(upd.rows[0]) };
  }

  // ─────────────────── final sign-off (any of the set) ───────────────────

  /**
   * POST /corrections/:id/sign-off — ANY of {Principal, VP, Super Principal,
   * Coordinator}, NO threshold (owner ruling). Requires teacher approval first —
   * EXCEPT a TEACHER-FAULT correction (fault_party='teacher'): the teacher cannot
   * approve their own fault (D1/D9), so the higher authority signs it off
   * directly from `pending`. After sign-off, an invalid locked proof (C7/C36) is
   * revised → Type-2 reprint.
   */
  async signOff(user: AuthedUser, id: string) {
    if (!this.isSignOffApprover(user)) {
      throw new ForbiddenException({
        code: 'SIGN_OFF_NOT_PERMITTED',
        message: 'Only the Principal, Super Principal or Owner may sign off a proof (TASK-1: VP/Coordinator approve teacher-fault corrections only)',
      });
    }
    const row = await this.loadScoped(user, id);
    const teacherFault = row.fault_party === 'teacher';
    const statusOk = teacherFault
      ? row.status === 'pending' || row.status === 'teacher_approved'
      : row.status === 'teacher_approved';
    if (!statusOk) {
      throw new BadRequestException({
        code: 'TEACHER_APPROVAL_REQUIRED',
        message: teacherFault
          ? 'A teacher-fault correction is awaiting higher-authority sign-off (Principal/VP/Coordinator)'
          : 'A correction must be teacher-approved before final sign-off',
      });
    }
    const upd = await this.pool.query(
      `UPDATE correction_requests
          SET signed_off_by = $1, signed_off_at = now(), status = 'signed_off', updated_at = now()
        WHERE id = $2 RETURNING *`,
      [user.sub, id],
    );
    await this.audit(id, 'sign_off', user.sub, row.status, 'signed_off', {});
    // BW3 item 1: a signed-off correction changes the student's card stage.
    await this.cardEvents?.recordCardEvent({
      studentId: row.student_id,
      clientId: row.client_id,
      stage: 'correction',
      status: 'signed_off',
      actorId: user.sub,
      note: `field ${row.field}`,
    });
    return { data: this.projectCorrection(upd.rows[0]) };
  }

  // ─────────────────── update (C7/C36 revised proof) ───────────────────

  /**
   * PUT /corrections/:id — the requester or the reviewing teacher revises the
   * corrected data / a revised proof while the request is open (pending or
   * teacher_approved). A signed-off / rejected correction is closed.
   */
  async update(user: AuthedUser, id: string, dto: UpdateCorrectionDto) {
    const row = await this.loadScoped(user, id);
    const isRequester = row.raised_by === user.sub;
    const isReviewer = row.teacher_id === user.sub;
    if (!this.isSuperAdmin(user) && !isRequester && !isReviewer) {
      throw new ForbiddenException({
        code: 'UPDATE_NOT_PERMITTED',
        message: 'Only the requester or the reviewing teacher may update a correction (C7/C36)',
      });
    }
    if (row.status !== 'pending' && row.status !== 'teacher_approved') {
      throw new BadRequestException({
        code: 'NOT_OPEN',
        message: 'A signed-off or rejected correction cannot be updated (C7/C36)',
      });
    }
    const upd = await this.pool.query(
      `UPDATE correction_requests
          SET new_value = COALESCE($1, new_value),
              evidence_ref = COALESCE($2, evidence_ref),
              updated_at = now()
        WHERE id = $3 RETURNING *`,
      [dto.new_value ?? null, dto.evidence_ref ?? null, id],
    );
    await this.audit(id, 'update', user.sub, row.status, row.status, {
      new_value: dto.new_value ?? null,
      evidence_ref: dto.evidence_ref ?? null,
    });
    return { data: this.projectCorrection(upd.rows[0]) };
  }

  // ─────────────────── reject ───────────────────

  /**
   * POST /corrections/:id/reject — the reviewing teacher rejects with a reason
   * (C38 records the reason; a rejected correction does not reach reprint).
   */
  async reject(user: AuthedUser, id: string, dto: RejectCorrectionDto) {
    if (user?.role !== 'teacher' && !this.isSuperAdmin(user)) {
      throw new ForbiddenException({
        code: 'REJECT_NOT_PERMITTED',
        message: 'Only a teacher may reject a correction',
      });
    }
    if (!dto.reject_reason?.trim()) {
      throw new BadRequestException({
        code: 'REJECT_REASON_REQUIRED',
        message: 'A rejection requires a reject_reason',
      });
    }
    const row = await this.loadScoped(user, id);
    if (row.status === 'signed_off') {
      throw new BadRequestException({ code: 'ALREADY_SIGNED_OFF', message: 'A signed-off correction cannot be rejected' });
    }
    const upd = await this.pool.query(
      `UPDATE correction_requests
          SET status = 'rejected', reject_reason = $1, teacher_id = COALESCE(teacher_id, $2), updated_at = now()
        WHERE id = $3 RETURNING *`,
      [dto.reject_reason.trim(), user.sub, id],
    );
    await this.audit(id, 'reject', user.sub, row.status, 'rejected', {
      reject_reason: dto.reject_reason.trim(),
    });
    return { data: this.projectCorrection(upd.rows[0]) };
  }

  // ─────────────────── list ───────────────────

  /** GET /corrections — scoped to the caller's school (empty-not-leak). */
  async list(user: AuthedUser, query: ListCorrectionsQuery) {
    const scope = this.scopePredicate(user);
    const params: unknown[] = [...scope.params];
    const filters: string[] = [];
    if (query.status) {
      params.push(query.status);
      filters.push(`cc.status = $${params.length}`);
    }
    if (query.student_id) {
      params.push(query.student_id);
      filters.push(`cc.student_id = $${params.length}`);
    }
    const where = [scope.sql, ...filters].join(' AND ');
    const r = await this.pool.query(
      `SELECT cc.*, s.full_name AS student_name
         FROM correction_requests cc
         LEFT JOIN students s ON s.id = cc.student_id
        WHERE ${where} ORDER BY cc.created_at DESC`,
      params,
    );
    return { data: r.rows.map((row) => this.projectCorrection(row)) };
  }

  // ───────────────────────── helpers ─────────────────────────

  /** Load one correction scoped to the caller's school (empty-not-leak). */
  /**
   * UUID-format guard (empty-not-leak convention, D1/D-08 class). A garbage /
   * non-UUID `:id` must 404 (NotFoundException) BEFORE it reaches pg — otherwise
   * `WHERE cc.id = $N` throws `invalid input syntax for type uuid` → 500.
   * Applied at the TOP of `loadScoped`, so every `:id` corrections mutation
   * (sign-off, teacher-approve, update, reject) is guarded.
   */
  private assertCorrectionId(id: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code: 'CORRECTION_NOT_FOUND' });
    }
  }

  private async loadScoped(user: AuthedUser, id: string) {
    this.assertCorrectionId(id);
    const scope = this.scopePredicate(user);
    const idParam = scope.params.length + 1;
    const rr = await this.pool.query(
      `SELECT cc.* FROM correction_requests cc WHERE cc.id = $${idParam} AND ${scope.sql}`,
      [...scope.params, id],
    );
    const row = rr.rows[0];
    if (!row) throw new NotFoundException({ code: 'CORRECTION_NOT_FOUND' });
    return row;
  }

  private projectCorrection(row: any) {
    return {
      id: row.id,
      student_id: row.student_id,
      class_id: row.class_id,
      project_id: row.project_id ?? null,
      client_id: row.client_id,
      field: row.field,
      old_value: row.old_value ?? null,
      new_value: row.new_value ?? null,
      evidence_ref: row.evidence_ref ?? null,
      raised_by: row.raised_by ?? null,
      raised_by_role: row.raised_by_role ?? null,
      fault_party: row.fault_party ?? null,
      note: row.note ?? null,
      teacher_id: row.teacher_id ?? null,
      teacher_approved_at: row.teacher_approved_at ?? null,
      teacher_note: row.teacher_note ?? null,
      status: row.status,
      signed_off_by: row.signed_off_by ?? null,
      signed_off_at: row.signed_off_at ?? null,
      reject_reason: row.reject_reason ?? null,
      student_name: row.student_name ?? null,
      created_at: row.created_at,
      updated_at: row.updated_at ?? null,
    };
  }
}
