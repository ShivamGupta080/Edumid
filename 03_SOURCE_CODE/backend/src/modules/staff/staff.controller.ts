import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { StaffService, GateScanDto } from './staff.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/**
 * Staff operations (PRS §15.3 "Staff") — dedicated staff endpoints, NOT routed
 * through Teacher. Both are client-scoped (the staff member's own school).
 * C28/§15.4: staff projections expose identification fields only — no parent
 * phone, address or DOB.
 */
@Controller('staff')
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  /** GET /api/staff/me — the signed-in staff member's own profile (real `users`). */
  @Get('me')
  @RequireScope('client')
  async me(@Req() req: any) {
    return this.staff.me(req.user);
  }

  /** GET /api/staff/wallet — the school's prepaid wallet balance (real `wallets`). */
  @Get('wallet')
  @RequireScope('client')
  async wallet(@Req() req: any) {
    return this.staff.wallet(req.user);
  }

  /** POST /api/staff/gate-scan — record + audit an entry/exit scan. */
  @Post('gate-scan')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  async gateScan(@Req() req: any, @Body() dto: GateScanDto) {
    return this.staff.gateScan(req.user, dto, req);
  }

  /** GET /api/staff/bus-manifest/:routeId — route boarding checklist (read-only). */
  @Get('bus-manifest/:routeId')
  @RequireScope('client')
  async busManifest(@Req() req: any, @Param('routeId') routeId: string) {
    return this.staff.busManifest(req.user, routeId);
  }
}
