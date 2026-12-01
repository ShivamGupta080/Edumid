import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Req } from '@nestjs/common';
import {
  ComplaintsService,
  CreateComplaintDto,
  AssignComplaintDto,
  ProgressComplaintDto,
  ResolveComplaintDto,
  ConfirmCloseDto,
  ReopenComplaintDto,
} from './complaints.service';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Complaints + SLA (C37 lifecycle, C44 SLA, C56 reopen). Every route is
 * tenant-scoped to the caller's OWN school via the `client` claim on the
 * verified token — never a body/query-supplied client id (empty-not-leak).
 * Guard chain (AuthGuard → PermissionsGuard → ScopeGuard('client') → AbacGuard)
 * is composed globally in GuardsModule; no route here is public.
 *
 * Route order matters: GET /complaints/sla/report is declared BEFORE
 * GET /complaints/:id so 'sla' is not captured as an id.
 */
@Controller('complaints')
export class ComplaintsController {
  constructor(private readonly complaints: ComplaintsService) {}

  /** POST /complaints — raise a complaint (C37) with C44 SLA clocks. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  async raise(@Req() req: any, @Body() dto: CreateComplaintDto) {
    return this.complaints.raise(req.user as AuthedUser, dto);
  }

  /** GET /complaints — the caller's own school complaints (newest first). */
  @Get()
  @RequireScope('client')
  async list(@Req() req: any) {
    return this.complaints.list(req.user as AuthedUser);
  }

  /** GET /complaints/sla/report — C44 SLA report (declared before /:id). */
  @Get('sla/report')
  @RequireScope('client')
  async slaReport(@Req() req: any) {
    return this.complaints.slaReport(req.user as AuthedUser);
  }

  /** GET /complaints/:id — detail + audit history (C37/C56). */
  @Get(':id')
  @RequireScope('client')
  async detail(@Req() req: any, @Param('id') id: string) {
    return this.complaints.detail(req.user as AuthedUser, id);
  }

  /** PATCH /complaints/:id/assign — assign to a vendor/user (C37). */
  @Patch(':id/assign')
  @RequireScope('client')
  async assign(@Req() req: any, @Param('id') id: string, @Body() dto: AssignComplaintDto) {
    return this.complaints.assign(req.user as AuthedUser, id, dto);
  }

  /** POST /complaints/:id/progress — append a progress note (C37, no status change). */
  @Post(':id/progress')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async progress(@Req() req: any, @Param('id') id: string, @Body() dto: ProgressComplaintDto) {
    return this.complaints.progress(req.user as AuthedUser, id, dto);
  }

  /** POST /complaints/:id/resolve — submit a resolution (C37, no auto-close). */
  @Post(':id/resolve')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async resolve(@Req() req: any, @Param('id') id: string, @Body() dto: ResolveComplaintDto) {
    return this.complaints.resolve(req.user as AuthedUser, id, dto);
  }

  /** POST /complaints/:id/confirm-close — confirm resolution then close (C37). */
  @Post(':id/confirm-close')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async confirmClose(@Req() req: any, @Param('id') id: string, @Body() dto: ConfirmCloseDto) {
    return this.complaints.confirmClose(req.user as AuthedUser, id, dto);
  }

  /** POST /complaints/:id/reopen — reopen within 7 days, else Super Admin (C56). */
  @Post(':id/reopen')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async reopen(@Req() req: any, @Param('id') id: string, @Body() dto: ReopenComplaintDto) {
    return this.complaints.reopen(req.user as AuthedUser, id, dto);
  }
}
