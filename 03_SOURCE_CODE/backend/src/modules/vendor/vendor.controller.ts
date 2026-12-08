import { Controller, Get, Param, Req } from '@nestjs/common';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { VendorService } from './vendor.service';

/**
 * Vendor-scoped READ endpoints (GET only) backing the vendor mobile screens.
 * Directive §12.3/§16.3 — vendor first. READ-ONLY by design: no write/mutation
 * route lives here (the vendor app's profile-write / print / send / lock actions
 * are separate, confirmed-blocked design stubs and are intentionally NOT built).
 *
 * Guards mirror the EXISTING vendor endpoints in src/modules/clients/:
 *   AuthGuard (global) → PermissionsGuard (global, no key = auth-only)
 *   → ScopeGuard (@RequireScope('vendor')) → AbacGuard (global).
 * A vendor token carries `client: null`, so @RequireScope('vendor') is the
 * correct tenant scope (NOT 'client' — that would 403 every vendor call, see
 * commission.controller.ts). All tenancy is additionally enforced in
 * VendorService on the verified `vendor` claim (app-layer PRIMARY).
 */
@Controller('vendor')
export class VendorController {
  constructor(private readonly vendor: VendorService) {}

  /** GET /vendor/profile — signed-in vendor staff's own profile + vendor org. */
  @Get('profile')
  @RequireScope('vendor')
  async profile(@Req() req: any) {
    return this.vendor.profile(req.user);
  }

  /** GET /vendor/clients/:clientId/project — real project/session/progress metadata. */
  @Get('clients/:clientId/project')
  @RequireScope('vendor')
  async clientProject(@Req() req: any, @Param('clientId') clientId: string) {
    return this.vendor.clientProject(req.user, clientId);
  }

  /** GET /vendor/students/:studentId/collection-workflow — real collection state. */
  @Get('students/:studentId/collection-workflow')
  @RequireScope('vendor')
  async studentCollectionWorkflow(@Req() req: any, @Param('studentId') studentId: string) {
    return this.vendor.studentCollectionWorkflow(req.user, studentId);
  }
}
