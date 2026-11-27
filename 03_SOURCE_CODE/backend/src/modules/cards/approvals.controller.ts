import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApprovalsService } from './approvals.service';
import { RequirePermission } from '../../common/guards/permissions.decorator';

/** Vendor application approvals — PRS C2/C41 two-stage chain.
 *  Stage 1: linked Main Vendor approves/rejects (vendor-approve/vendor-reject).
 *  Stage 2: Super Admin assigns the final role (assign-role); /approve is the
 *  Super Admin override path. Permissions resolved server-side by PermissionsGuard
 *  (never a client-supplied role); super_admin has a guard-level bypass per C1. */
@Controller('vendor/applications')
export class ApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  @Get()
  @RequirePermission('vendor_application.list')
  async list(@Req() req: any) {
    return this.approvals.list(req.user);
  }

  /** Stage 1 — linked Main Vendor approves. */
  @Post(':id/vendor-approve')
  @RequirePermission('vendor_application.approve')
  @HttpCode(HttpStatus.CREATED)
  async vendorApprove(@Req() req: any, @Param('id') id: string) {
    return this.approvals.vendorApprove(req.user, id);
  }

  /** Stage 1 — linked Main Vendor rejects. */
  @Post(':id/vendor-reject')
  @RequirePermission('vendor_application.reject')
  @HttpCode(HttpStatus.CREATED)
  async vendorReject(@Req() req: any, @Param('id') id: string) {
    return this.approvals.vendorReject(req.user, id);
  }

  /** Stage 2 — Super Admin assigns the final role (Main Vendor or Sub Vendor). */
  @Post(':id/assign-role')
  @RequirePermission('vendor_application.assign_final_role')
  @HttpCode(HttpStatus.CREATED)
  async assignRole(@Req() req: any, @Param('id') id: string, @Body() body: { final_role?: string }) {
    return this.approvals.assignRole(req.user, id, body.final_role ?? '');
  }

  /** Super Admin override — approve directly + assign the requested role. */
  @Post(':id/approve')
  @RequirePermission('vendor_application.assign_final_role')
  @HttpCode(HttpStatus.CREATED)
  async approve(@Req() req: any, @Param('id') id: string) {
    return this.approvals.overrideApprove(req.user, id);
  }

  /** Super Admin reject (final override to reject). */
  @Post(':id/reject')
  @RequirePermission('vendor_application.reject')
  @HttpCode(HttpStatus.CREATED)
  async reject(@Req() req: any, @Param('id') id: string) {
    return this.approvals.reject(req.user, id);
  }
}
