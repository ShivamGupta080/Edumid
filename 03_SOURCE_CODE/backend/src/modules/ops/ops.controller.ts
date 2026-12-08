import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import {
  OpsService,
  SetSlaConfigDto,
  PauseSlaDto,
  ResumeSlaDto,
  EscalateSlaDto,
  AssignStageDto,
  StageProgressDto,
  MarkReadyDto,
  OpsDispatchDto,
} from './ops.service';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Ops — C44 complaint SLA + C45 finishing stages + C46 dispatch authority.
 *
 * Guard chain (AuthGuard → PermissionsGuard → ScopeGuard → AbacGuard) is
 * composed globally in GuardsModule; no route here is public. Per the C51
 * precedent there is NO @RequireScope on these routes: tenant/vendor isolation
 * is enforced INSIDE OpsService from the VERIFIED token's client/vendor claims
 * (never a body/query-supplied id). Authorisation (Super Admin for SLA config,
 * Production Manager for stage assignment + mark-ready, the ASSIGNED operator
 * for stage progress) is likewise enforced in the service.
 *
 * Route order matters: GET /ops/sla/report is declared before any conflicting
 * /ops/:id-style capture, and the order sub-routes are explicit paths.
 */
@Controller('ops')
export class OpsController {
  constructor(private readonly ops: OpsService) {}

  // ── C44 — complaint SLA ────────────────────────────────────────────────

  /** POST /ops/sla/config — set deadlines per category+priority (C44). */
  @Post('sla/config')
  @HttpCode(HttpStatus.CREATED)
  async setSlaConfig(@Req() req: any, @Body() dto: SetSlaConfigDto) {
    return this.ops.setSlaConfig(req.user as AuthedUser, dto);
  }

  /** GET /ops/sla/report — response/resolution time, overdue, escalations (C44). */
  @Get('sla/report')
  async slaReport(@Req() req: any) {
    return this.ops.slaReport(req.user as AuthedUser);
  }

  /** POST /ops/complaints/:id/sla/pause — pause with a RECORDED reason (C44). */
  @Post('complaints/:id/sla/pause')
  @HttpCode(HttpStatus.OK)
  async pauseSla(@Req() req: any, @Param('id') id: string, @Body() dto: PauseSlaDto) {
    return this.ops.pauseSla(req.user as AuthedUser, id, dto);
  }

  /** POST /ops/complaints/:id/sla/resume — resume a paused timer (C44). */
  @Post('complaints/:id/sla/resume')
  @HttpCode(HttpStatus.OK)
  async resumeSla(@Req() req: any, @Param('id') id: string, @Body() dto: ResumeSlaDto) {
    return this.ops.resumeSla(req.user as AuthedUser, id, dto);
  }

  /** POST /ops/complaints/:id/sla/escalate — overdue → Vendor Manager/Super Admin (C44). */
  @Post('complaints/:id/sla/escalate')
  @HttpCode(HttpStatus.OK)
  async escalateSla(@Req() req: any, @Param('id') id: string, @Body() dto: EscalateSlaDto) {
    return this.ops.escalateSla(req.user as AuthedUser, id, dto);
  }

  // ── C45 — finishing stages ─────────────────────────────────────────────

  /** POST /ops/orders/:id/stages/:stage/assign — PM assigns an operator (C45). */
  @Post('orders/:id/stages/:stage/assign')
  @HttpCode(HttpStatus.CREATED)
  async assignStage(
    @Req() req: any,
    @Param('id') id: string,
    @Param('stage') stage: string,
    @Body() dto: AssignStageDto,
  ) {
    return this.ops.assignStage(req.user as AuthedUser, id, stage, dto);
  }

  /** POST /ops/stages/:assignmentId/progress — ASSIGNED operator records (C45). */
  @Post('stages/:assignmentId/progress')
  @HttpCode(HttpStatus.CREATED)
  async recordStageProgress(@Req() req: any, @Param('assignmentId') assignmentId: string, @Body() dto: StageProgressDto) {
    return this.ops.recordStageProgress(req.user as AuthedUser, assignmentId, dto);
  }

  /**
   * GET /ops/jobs — the ASSIGNED operator's own finishing-stage jobs (C45).
   * Mirrors recordStageProgress isolation: `stage_assignments.operator_id ===
   * token.sub` within the caller's OWN vendor scope. Non-operator callers are
   * rejected 403 in the service; no @RequireScope (C51 precedent — tenant/
   * vendor isolation is service-side from the VERIFIED token).
   */
  @Get('jobs')
  async operatorJobs(@Req() req: any) {
    return this.ops.operatorJobs(req.user as AuthedUser);
  }

  // ── C46 — dispatch authority ───────────────────────────────────────────

  /** POST /ops/orders/:id/mark-ready — ONLY an authorised Production Manager (C46). */
  @Post('orders/:id/mark-ready')
  @HttpCode(HttpStatus.CREATED)
  async markReady(@Req() req: any, @Param('id') id: string, @Body() dto: MarkReadyDto) {
    return this.ops.markReady(req.user as AuthedUser, id, dto);
  }

  /** POST /ops/orders/:id/dispatch — dispatch staff record courier/tracking/qty (C46). */
  @Post('orders/:id/dispatch')
  @HttpCode(HttpStatus.CREATED)
  async dispatch(@Req() req: any, @Param('id') id: string, @Body() dto: OpsDispatchDto) {
    return this.ops.dispatch(req.user as AuthedUser, id, dto);
  }
}
