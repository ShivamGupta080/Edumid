import { Body, Controller, ForbiddenException, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RejectSchoolSignupDto } from './dto/signup.dto';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Main Vendor school-signup approval queue (owner ruling 2026-12-05).
 *
 * VENDOR-ONLY ROUTE. These are called by a Main Vendor / vendor to review and
 * approve/reject school signup requests routed to them. Tenant isolation is
 * enforced SERVER-SIDE on the VERIFIED token claim `req.user.vendor` — a
 * body/query vendor id is never trusted. A caller without a vendor claim
 * (school-side, super admin without vendor link) is 403.
 *
 * Guard chain (AuthGuard → PermissionsGuard → ScopeGuard → AbacGuard) composes
 * globally in GuardsModule; every route still requires a bearer token.
 *
 * Route → actor contract:
 *  • GET  /school-signup           Main Vendor: own pending requests.
 *  • POST /school-signup/:id/approve  Main Vendor provisions the school + account.
 *  • POST /school-signup/:id/reject   Main Vendor rejects (reason optional).
 */
@Controller('school-signup')
export class SchoolSignupController {
  constructor(private readonly auth: AuthService) {}

  /** Main Vendor queue: pending school signup requests for THIS vendor only. */
  @Get()
  async list(@Req() req: any) {
    const vendorId = this.vendorOf(req.user as AuthedUser);
    return this.auth.listSchoolSignupRequests(vendorId);
  }

  /** Main Vendor approves → school (clients) + school-side account created. */
  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  async approve(@Req() req: any, @Param('id') id: string) {
    const vendorId = this.vendorOf(req.user as AuthedUser);
    const userId = (req.user as AuthedUser).sub;
    return this.auth.approveSchoolSignupRequest(userId, vendorId, id);
  }

  /** Main Vendor rejects a pending request (reason optional). */
  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  async reject(@Req() req: any, @Param('id') id: string, @Body() dto: RejectSchoolSignupDto) {
    const vendorId = this.vendorOf(req.user as AuthedUser);
    return this.auth.rejectSchoolSignupRequest(vendorId, id, dto.reason);
  }

  /** Vendor claim is mandatory — a caller without one is 403. */
  private vendorOf(user: AuthedUser): string {
    if (!user?.vendor) {
      throw new ForbiddenException({
        code: 'VENDOR_ONLY',
        message: 'Only a vendor-linked account can manage school signup requests',
      });
    }
    return user.vendor;
  }
}
