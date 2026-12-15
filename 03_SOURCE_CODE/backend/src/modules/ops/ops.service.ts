import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/** C44 priority set — lowercase keys in the config matrix, never extended. */
const SLA_PRIORITIES = ['critical', 'high', 'medium', 'low'] as const;

/** C45 finishing stages — the approved set, never extended here. */
const STAGES = ['lamination', 'cutting', 'assembly', 'packing'] as const;

/**
 * Ops — C44 complaint SLA timers/escalation + C45 finishing stages + C46
 * dispatch authority. This is the GAP-FILL module: the existing
 * complaints/orders/delivery modules keep their behaviour untouched; the SLA
 * config matrix, the pause/resume/escalate timers, the four-stage operator
 * assignment/progress records and the C46 readiness verification live here.
 *
 * Isolation is enforced IN THIS SERVICE (C51 precedent — no @RequireScope on the
 * controller):
 *   • Complaint SLA routes are scoped to the caller's OWN school via the
 *     `client` claim on the VERIFIED token (never a body/query client id).
 *   • Stage/dispatch routes are scoped to the caller's OWN vendor via the
 *     `vendor` claim (owner_vendor_id / servicing_vendor_id).
 *   • A foreign complaint/order id → 404, never another tenant's row.
 *
 * Documented assumption (C46/C47): the token exposes a single `role` claim, so
 * "an authorised Production Manager" is detected as role === 'production_manager'
 * (with the C1 super_admin guard-level bypass) and vendor scope via the `vendor`
 * claim. If EdumID later introduces a pm_assignments table, this check should
 * consult it (see 02_APPROVED_DECISIONS C47).
 */
@Injectable()
export class OpsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  // ───────────────────────── scope helpers ─────────────────────────

  /** Resolve the caller's OWN live school id (empty-not-leak if none). */
  private async resolveClient(user: AuthedUser): Promise<string | null> {
    if (!user?.client) return null;
    const r = await this.pool.query(
      `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`,
      [user.client],
    );
    return r.rows[0]?.id ?? null;
  }

  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  /**
   * D-79 (security): the C44 SLA ledger and its pause/resume timers are a
   * school-MANAGEMENT surface. The ops controller carries no scope decorator
   * (C51 precedent), so without this gate every authenticated school token — a
   * student, a parent, a teacher — could read the school-wide ledger including
   * `escalation_history`, and stop any complaint's SLA clock. Super Admin
   * bypasses per C1. No shipped non-manager caller exists for these routes.
   */
  private static readonly SLA_MANAGE_ROLES = [
    'school_admin', 'super_principal', 'admin', 'vice_principal', 'school_coordinator',
  ] as const;

  private assertSlaManager(user: AuthedUser): void {
    if (this.isSuperAdmin(user)) return;
    if (user && (OpsService.SLA_MANAGE_ROLES as readonly string[]).includes(user.role)) return;
    throw new ForbiddenException({
      code: 'NOT_AUTHORISED',
      message: 'Only a school management role may manage the C44 SLA ledger (C44)',
    });
  }

  /** C46/C47: authorised Production Manager (super_admin bypass per C1). */
  private isProductionManager(user: AuthedUser): boolean {
    return user?.role === 'production_manager' || this.isSuperAdmin(user);
  }

  /**
   * D-56: reject a malformed (non-UUID) path id BEFORE it reaches a uuid column
   * (`complaints.id`, `print_orders.id`, `stage_assignments.id`) — pg `22P02`
   * would otherwise surface as HTTP 500. Byte-identical regex to the sibling
   * module guards (malformed-id guard class).
   */
  private assertUuidId(id: string, code: string): void {
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRe.test(String(id ?? ''))) throw new NotFoundException({ code });
  }

  /** Load the caller's OWN complaint or 404 (shared by the SLA mutations). */
  private async loadOwnComplaint(user: AuthedUser, complaintId: string) {
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    this.assertUuidId(complaintId, 'COMPLAINT_NOT_FOUND');
    const r = await this.pool.query(
      `SELECT * FROM complaints WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [complaintId, clientId],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'COMPLAINT_NOT_FOUND' });
    return row;
  }

  /** Load the caller's OWN order (vendor scope) or 404. */
  private async loadOwnOrder(user: AuthedUser, orderId: string) {
    if (!user?.vendor) throw new NotFoundException({ code: 'NO_VENDOR_SCOPE' });
    this.assertUuidId(orderId, 'ORDER_NOT_FOUND');
    const r = await this.pool.query(
      `SELECT o.*, p.id AS project_id FROM print_orders o
         JOIN projects p ON p.id = o.project_id
        WHERE o.id = $1 AND p.client_id IN
          (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [orderId, user.vendor],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    return row;
  }

  /** Load an SLA state row for a complaint, creating a default one if absent. */
  private async loadOrCreateSlaState(complaintId: string, responseBy: any, resolutionBy: any) {
    const existing = await this.pool.query(
      `SELECT * FROM complaint_sla_state WHERE complaint_id = $1`,
      [complaintId],
    );
    if (existing.rows[0]) return existing.rows[0];
    const created = await this.pool.query(
      `INSERT INTO complaint_sla_state (complaint_id, response_deadline_at, resolution_deadline_at)
       VALUES ($1,$2,$3) RETURNING *`,
      [complaintId, responseBy ?? null, resolutionBy ?? null],
    );
    return created.rows[0];
  }

  // ───────────────────────── C44 — SLA config ─────────────────────────

  /**
   * POST /ops/sla/config — set response/resolution deadlines per
   * category+priority (C44). Platform configuration (Super Admin): deadlines are
   * the approved configurable inputs, NOT new rules invented here.
   */
  async setSlaConfig(user: AuthedUser, dto: SetSlaConfigDto) {
    if (!this.isSuperAdmin(user)) {
      throw new ForbiddenException({ code: 'NOT_AUTHORISED', message: 'Super Admin only (C44 SLA configuration)' });
    }
    const category = dto.category.trim();
    if (!SLA_PRIORITIES.includes(dto.priority as any)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `priority must be one of ${SLA_PRIORITIES.join(', ')}` });
    }
    const r = await this.pool.query(
      `INSERT INTO complaint_sla_configs
         (category, priority, response_deadline_h, resolution_deadline_h, active)
       VALUES ($1,$2,$3,$4,COALESCE($5,TRUE))
       ON CONFLICT (category, priority)
       DO UPDATE SET response_deadline_h = EXCLUDED.response_deadline_h,
                     resolution_deadline_h = EXCLUDED.resolution_deadline_h,
                     active = EXCLUDED.active
       RETURNING id, category, priority, response_deadline_h, resolution_deadline_h, active, created_at`,
      [category, dto.priority, dto.responseDeadlineH, dto.resolutionDeadlineH, dto.active ?? null],
    );
    return { data: r.rows[0] };
  }

  // ───────────────────────── C44 — pause / resume / escalate ─────────────────

  /**
   * POST /ops/complaints/:id/sla/pause — pause the C44 timers with a FORMALLY
   * RECORDED reason only (e.g. awaiting customer information). A missing/blank
   * reason is rejected: C44 forbids pausing without a recorded reason.
   */
  async pauseSla(user: AuthedUser, complaintId: string, dto: PauseSlaDto) {
    this.assertSlaManager(user);
    const complaint = await this.loadOwnComplaint(user, complaintId);
    if (!dto.reason || !dto.reason.trim()) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'reason is required to pause the SLA clock (C44)' });
    }
    const state = await this.loadOrCreateSlaState(complaintId, complaint.response_by, complaint.resolution_by);
    if (state.paused_at) {
      throw new BadRequestException({ code: 'ALREADY_PAUSED', message: 'SLA clock is already paused' });
    }
    const r = await this.pool.query(
      `UPDATE complaint_sla_state
          SET paused_at = now(), pause_started_at = now(), pause_reason = $2, updated_at = now()
        WHERE id = $1
        RETURNING id, complaint_id, paused_at, pause_started_at, pause_reason`,
      [state.id, dto.reason.trim()],
    );
    return { data: r.rows[0] };
  }

  /** POST /ops/complaints/:id/sla/resume — resume a paused C44 timer. */
  async resumeSla(user: AuthedUser, complaintId: string, dto: ResumeSlaDto) {
    this.assertSlaManager(user);
    const complaint = await this.loadOwnComplaint(user, complaintId);
    const state = await this.loadOrCreateSlaState(complaintId, complaint.response_by, complaint.resolution_by);
    if (!state.paused_at) {
      throw new BadRequestException({ code: 'NOT_PAUSED', message: 'SLA clock is not paused' });
    }
    const r = await this.pool.query(
      `UPDATE complaint_sla_state
          SET paused_at = NULL, pause_reason = NULL, pause_started_at = NULL,
              resumed_at = now(), updated_at = now()
        WHERE id = $1
        RETURNING id, complaint_id, resumed_at`,
      [state.id],
    );
    void dto;
    return { data: r.rows[0] };
  }

  /**
   * Load a complaint for escalation. Escalation is a PLATFORM-side action (C44:
   * escalates to the responsible Vendor Manager or Super Admin) so the actor is
   * NOT the school: a Super Admin may escalate any complaint; a vendor-scoped
   * escalator may only escalate a complaint assigned to their vendor (the
   * "responsible" Vendor Manager). A foreign/unassigned complaint → 404.
   */
  private async loadComplaintForEscalation(user: AuthedUser, complaintId: string) {
    this.assertUuidId(complaintId, 'COMPLAINT_NOT_FOUND');
    if (this.isSuperAdmin(user)) {
      const r = await this.pool.query(
        `SELECT * FROM complaints WHERE id = $1 AND deleted_at IS NULL`,
        [complaintId],
      );
      const row = r.rows[0];
      if (!row) throw new NotFoundException({ code: 'COMPLAINT_NOT_FOUND' });
      return row;
    }
    if (!user?.vendor) throw new NotFoundException({ code: 'COMPLAINT_NOT_FOUND' });
    const r = await this.pool.query(
      `SELECT * FROM complaints WHERE id = $1 AND assigned_to_vendor_id = $2 AND deleted_at IS NULL`,
      [complaintId, user.vendor],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'COMPLAINT_NOT_FOUND' });
    return row;
  }

  /**
   * POST /ops/complaints/:id/sla/escalate — mark the complaint overdue and
   * escalate it to the responsible Vendor Manager or Super Admin (C44),
   * appending to the escalation history. Only an already-overdue complaint
   * (past its resolution deadline and not resolved/closed) may be escalated;
   * the caller must be a Vendor Manager / Super Admin-class actor (production
   * or super admin here) so escalation is not self-service noise.
   */
  async escalateSla(user: AuthedUser, complaintId: string, dto: EscalateSlaDto) {
    // D-56: authority is checked BEFORE the complaint is loaded, so an
    // unauthorised caller can never probe whether an id exists (403 outranks 404).
    if (!this.isProductionManager(user)) {
      throw new ForbiddenException({ code: 'NOT_AUTHORISED', message: 'Only a Vendor Manager / Super Admin may escalate (C44)' });
    }
    const complaint = await this.loadComplaintForEscalation(user, complaintId);
    const state = await this.loadOrCreateSlaState(complaintId, complaint.response_by, complaint.resolution_by);
    const overdue =
      complaint.resolution_by !== null &&
      new Date(complaint.resolution_by).getTime() < Date.now() &&
      !['resolved', 'closed'].includes(complaint.status);
    if (!overdue) {
      throw new BadRequestException({ code: 'NOT_OVERDUE', message: 'Only an overdue complaint can be escalated (C44)' });
    }
    const escalateTo = dto?.escalateTo ?? null;
    const history = Array.isArray(state.escalation_history) ? state.escalation_history : [];
    const entry = {
      escalatedBy: user.sub,
      escalatedTo: escalateTo,
      at: new Date().toISOString(),
      reason: dto?.reason ?? null,
    };
    const r = await this.pool.query(
      `UPDATE complaint_sla_state
          SET is_overdue = TRUE, escalated_to = $2, escalated_at = now(),
              escalation_history = $3::jsonb, updated_at = now()
        WHERE id = $1
        RETURNING id, complaint_id, is_overdue, escalated_to, escalated_at, escalation_history`,
      [state.id, escalateTo, JSON.stringify([...history, entry])],
    );
    return { data: r.rows[0] };
  }

  // ───────────────────────── C44 — report ─────────────────────────

  /**
   * GET /ops/sla/report — C44 SLA report for the caller's OWN school: response
   * time, resolution time, overdue status and escalation history. Reads the
   * complaint_sla_state timers/escalation JSONB and joins the base complaint.
   */
  async slaReport(user: AuthedUser) {
    this.assertSlaManager(user);
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT c.id, c.subject, c.status, c.priority, c.created_at,
              c.response_by, c.resolution_by, c.responded_at, c.resolved_at, c.closed_at,
              s.response_deadline_at, s.resolution_deadline_at,
              s.paused_at, s.pause_reason, s.resumed_at, s.is_overdue,
              s.escalated_to, s.escalated_at, s.escalation_history,
              EXTRACT(EPOCH FROM (c.responded_at - c.created_at)) / 3600.0 AS response_hours,
              EXTRACT(EPOCH FROM (c.resolved_at - c.created_at)) / 3600.0 AS resolution_hours
         FROM complaints c
         LEFT JOIN complaint_sla_state s ON s.complaint_id = c.id
        WHERE c.client_id = $1 AND c.deleted_at IS NULL
        ORDER BY c.created_at DESC`,
      [clientId],
    );
    return {
      data: r.rows.map((c: any) => ({
        id: c.id,
        subject: c.subject,
        status: c.status,
        priority: c.priority,
        createdAt: c.created_at,
        responseBy: c.response_by,
        resolutionBy: c.resolution_by,
        respondedAt: c.responded_at,
        resolvedAt: c.resolved_at,
        responseHours: c.response_hours === null ? null : Number(c.response_hours),
        resolutionHours: c.resolution_hours === null ? null : Number(c.resolution_hours),
        pausedAt: c.paused_at ?? null,
        pauseReason: c.pause_reason ?? null,
        resumedAt: c.resumed_at ?? null,
        overdue: Boolean(c.is_overdue),
        escalatedTo: c.escalated_to ?? null,
        escalatedAt: c.escalated_at ?? null,
        escalationHistory: c.escalation_history ?? [],
      })),
    };
  }

  // ───────────────────────── C45 — stage assignment ─────────────────────────

  /**
   * POST /ops/orders/:id/stages/:stage/assign — a Production Manager assigns an
   * operator to one of the four finishing stages (C45). Only a Production
   * Manager may assign; the order must be in the caller's OWN vendor scope.
   */
  async assignStage(user: AuthedUser, orderId: string, stage: string, dto: AssignStageDto) {
    if (!this.isProductionManager(user)) {
      throw new ForbiddenException({ code: 'NOT_AUTHORISED', message: 'Only a Production Manager assigns stages (C45)' });
    }
    if (!STAGES.includes(stage as any)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `stage must be one of ${STAGES.join(', ')}` });
    }
    await this.loadOwnOrder(user, orderId);
    const r = await this.pool.query(
      `INSERT INTO stage_assignments (order_id, stage, operator_id, assigned_by)
       VALUES ($1,$2,$3,$4)
       RETURNING id, order_id, stage, operator_id, assigned_by, created_at`,
      [orderId, stage, dto.operatorId, user.sub],
    );
    return { data: r.rows[0] };
  }

  // ───────────────────────── C45 — stage progress ─────────────────────────

  /**
   * POST /ops/stages/:assignmentId/progress — an OPERATOR records start /
   * completion / quantity / remarks / wastage for their allocated stage (C45).
   * The caller must be the operator ASSIGNED to that stage: an unassigned (or
   * different) operator is rejected 403 — C45 "unassigned operators cannot
   * update stages".
   */
  async recordStageProgress(user: AuthedUser, assignmentId: string, dto: StageProgressDto) {
    if (!user?.sub) throw new ForbiddenException({ code: 'NOT_AUTHORISED' });
    this.assertUuidId(assignmentId, 'ASSIGNMENT_NOT_FOUND');
    const a = await this.pool.query(
      `SELECT sa.id, sa.order_id, sa.stage, sa.operator_id, o.project_id
         FROM stage_assignments sa
         JOIN print_orders o ON o.id = sa.order_id
         JOIN projects p ON p.id = o.project_id
        WHERE sa.id = $1 AND p.client_id IN
          (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [assignmentId, user.vendor ?? '00000000-0000-0000-0000-000000000000'],
    );
    const assignment = a.rows[0];
    if (!assignment) throw new NotFoundException({ code: 'ASSIGNMENT_NOT_FOUND' });
    // C45: only the ASSIGNED operator records progress on that stage.
    if (assignment.operator_id !== user.sub) {
      throw new ForbiddenException({ code: 'NOT_ASSIGNED', message: 'Only the operator assigned to this stage can record progress (C45)' });
    }
    const r = await this.pool.query(
      `INSERT INTO stage_progress (assignment_id, started_at, completed_at, quantity, remarks, wastage, recorded_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, assignment_id, started_at, completed_at, quantity, remarks, wastage, recorded_by`,
      [assignmentId, dto.startedAt ?? null, dto.completedAt ?? null,
       dto.quantity ?? null, dto.remarks ?? null, dto.wastage ?? null, user.sub],
    );
    return { data: r.rows[0] };
  }

  // ───────────────────────── C45 — operator job list ─────────────────────────

  /**
   * GET /ops/jobs — the ASSIGNED operator's own finishing-stage jobs (C45).
   * Isolation mirrors recordStageProgress EXACTLY: the rows are filtered to
   * `stage_assignments.operator_id = token.sub` (only the operator ASSIGNED to
   * the stage sees it) AND `projects.client_id` within the caller's OWN vendor
   * scope (`owner_vendor_id` / `servicing_vendor_id`). This is a NEW read the
   * operator role gains — it never removes or weakens an existing permission.
   *
   * Honest-empty (never fabricated rows):
   *   • non-operator caller → 403 (this is operator-only access, C45).
   *   • operator with no vendor claim → {data:null, meta:{reason:'no_operator_scope'}}.
   *   • operator with no assigned jobs → {data:null, meta:{reason:'no_assigned_jobs'}}.
   *
   * Each job exposes the fields the operator screens need: assignment id,
   * order no, stage name, design name (project name), qty (order quantity from
   * quote_items), status (order lifecycle), deadline and progress (logged
   * quantity from stage_progress). `deadline` is null — no production-deadline
   * column exists in the schema (only complaint SLA + task deadlines), so the
   * value is never fabricated.
   */
  async operatorJobs(user: AuthedUser) {
    if (user?.role !== 'operator') {
      throw new ForbiddenException({ code: 'NOT_AUTHORISED', message: 'Operator role only (C45 job list)' });
    }
    if (!user?.vendor) {
      return { data: null, meta: { reason: 'no_operator_scope' } };
    }
    const r = await this.pool.query(
      `SELECT sa.id AS assignment_id, o.order_no, sa.stage, p.name AS design_name,
              COALESCE(q.qty, 0)::int AS qty, o.status,
              COALESCE(sp.qty, 0)::int AS progress,
              NULL::timestamptz AS deadline
         FROM stage_assignments sa
         JOIN print_orders o ON o.id = sa.order_id
         JOIN projects p ON p.id = o.project_id
         LEFT JOIN (
           SELECT quote_id, SUM(qty) AS qty FROM quote_items GROUP BY quote_id
         ) q ON q.quote_id = o.quote_id
         LEFT JOIN (
           SELECT assignment_id, SUM(quantity) AS qty FROM stage_progress GROUP BY assignment_id
         ) sp ON sp.assignment_id = sa.id
        WHERE sa.operator_id = $1
          AND p.client_id IN
            (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)
        ORDER BY sa.created_at DESC`,
      [user.sub, user.vendor],
    );
    if (r.rows.length === 0) {
      return { data: null, meta: { reason: 'no_assigned_jobs' } };
    }
    return {
      data: r.rows.map((j: any) => ({
        assignmentId: j.assignment_id,
        orderNo: j.order_no,
        stage: j.stage,
        designName: j.design_name,
        qty: Number(j.qty),
        status: j.status,
        deadline: j.deadline ?? null,
        progress: Number(j.progress),
      })),
    };
  }

  // ───────────────────────── C46 — ready for dispatch ─────────────────────────

  /**
   * POST /ops/orders/:id/mark-ready — ONLY an authorised Production Manager (C46)
   * marks an order Ready for Dispatch, after verifying QC approval, packed
   * quantity and dispatch documents. Blocked when any quantity is failed/held/
   * unapproved (C31/C46) or the verification inputs are incomplete.
   */
  async markReady(user: AuthedUser, orderId: string, dto: MarkReadyDto) {
    if (!this.isProductionManager(user)) {
      throw new ForbiddenException({ code: 'NOT_AUTHORISED', message: 'Only an authorised Production Manager marks Ready for Dispatch (C46)' });
    }
    const order = await this.loadOwnOrder(user, orderId);
    // C46/C31: failed/held/unapproved quantities can never be dispatched.
    const badQc = await this.pool.query(
      `SELECT COALESCE(SUM(failed_qty),0)::int AS bad FROM qc_records
        WHERE job_id IN (SELECT id FROM production_jobs WHERE print_order_id = $1)
          AND disposition IN ('reprint','scrap')`,
      [orderId],
    );
    if (Number(badQc.rows[0].bad) > 0) {
      throw new BadRequestException({ code: 'QC_BLOCKING', message: 'Failed/held quantities cannot be dispatched (C31/C46)' });
    }
    // C46 verification inputs: QC approved + packed qty + dispatch docs.
    if (dto.qcApproved !== true) {
      throw new BadRequestException({ code: 'QC_NOT_APPROVED', message: 'QC approval must be verified before Ready for Dispatch (C46)' });
    }
    if (!Number.isInteger(dto.packedQuantity) || dto.packedQuantity <= 0) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'packedQuantity must be a positive integer (C46)' });
    }
    if (dto.dispatchDocsOk !== true) {
      throw new BadRequestException({ code: 'DOCS_INCOMPLETE', message: 'Dispatch documents must be verified before Ready for Dispatch (C46)' });
    }
    void order;
    const r = await this.pool.query(
      `INSERT INTO dispatch_readiness (order_id, marked_ready_by, qc_approved, packed_quantity, dispatch_docs_ok)
       VALUES ($1,$2,TRUE,$3,TRUE)
       RETURNING id, order_id, marked_ready_by, marked_ready_at, qc_approved, packed_quantity, dispatch_docs_ok`,
      [orderId, user.sub, dto.packedQuantity],
    );
    return { data: r.rows[0] };
  }

  // ───────────────────────── C46 — dispatch record ─────────────────────────

  /**
   * POST /ops/orders/:id/dispatch — authorised dispatch staff record courier,
   * tracking number, dispatch date, parcel details and the dispatched vs pending
   * quantities (partial dispatch records both SEPARATELY, C46). Requires the
   * order to have been marked Ready for Dispatch by a Production Manager, and
   * never dispatches more than the packed quantity.
   */
  async dispatch(user: AuthedUser, orderId: string, dto: OpsDispatchDto) {
    // Phase B (§3.3): dispatch is an authorised Production Manager action only
    // (C46). Previously ANY vendor user with the order in scope could dispatch.
    if (!this.isProductionManager(user)) {
      throw new ForbiddenException({ code: 'NOT_AUTHORISED', message: 'Only an authorised Production Manager dispatches (C46)' });
    }
    const order = await this.loadOwnOrder(user, orderId);
    // C46: only an order already verified Ready for Dispatch may be dispatched.
    const ready = await this.pool.query(
      `SELECT id, packed_quantity FROM dispatch_readiness WHERE order_id = $1 ORDER BY marked_ready_at DESC LIMIT 1`,
      [orderId],
    );
    const readiness = ready.rows[0];
    if (!readiness) {
      throw new BadRequestException({ code: 'NOT_READY_FOR_DISPATCH', message: 'Order must be marked Ready for Dispatch first (C46)' });
    }
    const packed = Number(readiness.packed_quantity ?? 0);
    const alreadyDispatched = await this.pool.query(
      `SELECT COALESCE(SUM(dispatched_quantity),0)::int AS n FROM dispatch_records WHERE order_id = $1`,
      [orderId],
    );
    const dispatchedSoFar = Number(alreadyDispatched.rows[0].n);
    const qty = dto.dispatchedQuantity ?? (packed - dispatchedSoFar);
    if (!Number.isInteger(qty) || qty <= 0 || qty > packed - dispatchedSoFar) {
      throw new BadRequestException({ code: 'BAD_QTY', message: `dispatchedQuantity must be 1..${packed - dispatchedSoFar}` });
    }
    const pending = packed - dispatchedSoFar - qty;
    const r = await this.pool.query(
      `INSERT INTO dispatch_records (order_id, courier, tracking_number, dispatch_date, parcel_details,
                                     dispatched_quantity, pending_quantity, recorded_by)
       VALUES ($1,$2,$3,COALESCE($4, CURRENT_DATE),$5,$6,$7,$8)
       RETURNING id, order_id, courier, tracking_number, dispatch_date, parcel_details,
                 dispatched_quantity, pending_quantity, recorded_by, created_at`,
      [orderId, dto.courier ?? null, dto.trackingNumber ?? null, dto.dispatchDate ?? null,
       dto.parcelDetails ?? null, qty, pending, user.sub],
    );
    void order;
    return { data: r.rows[0] };
  }
}

/* ─── DTOs (class-validator; exported from the service file per repo pattern) ── */

export class SetSlaConfigDto {
  @IsString() @IsNotEmpty() @MaxLength(50)
  category!: string;

  @IsIn(SLA_PRIORITIES as unknown as string[])
  priority!: 'critical' | 'high' | 'medium' | 'low';

  @IsInt() @Min(0)
  responseDeadlineH!: number;

  @IsInt() @Min(0)
  resolutionDeadlineH!: number;

  @IsOptional() @IsBoolean()
  active?: boolean;
}

export class PauseSlaDto {
  @IsString() @IsNotEmpty() @MaxLength(1000)
  reason!: string;
}

export class ResumeSlaDto {
  @IsOptional() @IsString()
  note?: string;
}

export class EscalateSlaDto {
  @IsOptional() @IsString()
  escalateTo?: string;

  @IsOptional() @IsString() @MaxLength(1000)
  reason?: string;
}

export class AssignStageDto {
  @IsString() @IsNotEmpty()
  operatorId!: string;
}

export class StageProgressDto {
  @IsOptional() @IsString()
  startedAt?: string;

  @IsOptional() @IsString()
  completedAt?: string;

  @IsOptional() @IsInt() @Min(0)
  quantity?: number;

  @IsOptional() @IsString() @MaxLength(1000)
  remarks?: string;

  @IsOptional() @IsInt() @Min(0)
  wastage?: number;
}

export class MarkReadyDto {
  @IsBoolean()
  qcApproved!: boolean;

  @IsInt() @IsPositive()
  packedQuantity!: number;

  @IsBoolean()
  dispatchDocsOk!: boolean;
}

export class OpsDispatchDto {
  @IsOptional() @IsString() @MaxLength(200)
  courier?: string;

  @IsOptional() @IsString() @MaxLength(200)
  trackingNumber?: string;

  @IsOptional() @IsString()
  dispatchDate?: string; // ISO date (YYYY-MM-DD)

  @IsOptional() @IsString() @MaxLength(2000)
  parcelDetails?: string;

  @IsOptional() @IsInt() @IsPositive()
  dispatchedQuantity?: number;
}
