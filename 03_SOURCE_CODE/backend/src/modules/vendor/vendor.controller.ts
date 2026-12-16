import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { IsArray, IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { VendorService } from './vendor.service';
import { validateSocialShareContent } from './social-guard';

/**
 * DTO for POST /vendor/social/validate-share. Every field is decorated — the
 * global ValidationPipe runs whitelist+forbidNonWhitelisted, so an undecorated
 * field is rejected as non-whitelisted (backend pitfall 31). `client_id` is
 * deliberately ABSENT: scope comes from the verified vendor token, never a
 * body field.
 */
class ValidateShareDto {
  @IsString()
  @MaxLength(2000)
  text!: string;

  @IsOptional()
  @IsBoolean()
  includesStudentPhoto?: boolean;

  @IsOptional()
  @IsBoolean()
  includesStudentName?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mediaUrls?: string[];
}

/**
 * Vendor-scoped endpoints backing the vendor mobile screens. READ routes (GET)
 * + ONE server-side validation route (POST /social/validate-share) that carries
 * NO persistence — it enforces the owner D7 social/share privacy policy
 * (§20.7: general posts only, no student names/photos/data) at the API boundary
 * so the control is not frontend-only. There is intentionally no
 * create/share-write route here: persisting social posts needs a `social_posts`
 * table, which is a SEPARATE §17.4-gated deliverable. The vendor app's
 * profile-write / print / send / lock actions remain separate, confirmed-blocked
 * design stubs and are intentionally NOT built.
 *
 * Guards mirror the EXISTING vendor endpoints in src/modules/clients/:
 *   AuthGuard (global) → PermissionsGuard (global, no key = auth-only)
 *   → ScopeGuard (@RequireScope('vendor')) → AbacGuard (global).
 * A genuine vendor-app token carries `client: null`, so @RequireScope('vendor')
 * is the correct tenant scope (NOT 'client' — that would 403 every vendor call,
 * see commission.controller.ts). But a D-021-provisioned school login also
 * carries the school's `owner_vendor_id` as its `vendor` claim (D-93), so the
 * scope alone does NOT make a caller vendor-side — the four school-wide reads
 * additionally gate on the CLIENT claim in VendorService.assertVendorSide.
 * All tenancy is additionally enforced in VendorService on the verified
 * `vendor` claim (app-layer PRIMARY).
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

  /**
   * GET /vendor/social-cards — the vendor's recognition cards + share/reach
   * metrics (§16.4.3 in-scope). Honest-empty (`no-social-cards-table`) — no
   * social_cards table exists in the schema; nothing is invented (C28).
   */
  @Get('social-cards')
  @RequireScope('vendor')
  async socialCards(@Req() req: any) {
    return this.vendor.socialCards(req.user);
  }

  /**
   * POST /vendor/social/validate-share — server-side enforcement of the owner
   * D7 social/share privacy policy (§20.7 "b": general posts ONLY — no student
   * names, photos, or any student data). Pure validation, NO persistence, NO
   * migration: the client calls this before publishing/sharing and the API is
   * the authoritative gate (never frontend-only). Returns the guard verdict
   * {allowed, code, reason}; a disallowed payload is a 200 with
   * allowed:false (the caller decides UX), so the verdict shape is contract-
   * stable and unit-tested in social-guard.spec.ts. Persisting an approved
   * post is a SEPARATE §17.4-gated feature (social_posts table) and is NOT
   * built here.
   */
  @Post('social/validate-share')
  @RequireScope('vendor')
  validateShare(@Body() dto: ValidateShareDto) {
    return validateSocialShareContent(dto);
  }

  /**
   * GET /vendor/print-jobs — the vendor's REAL print production orders
   * (§16.4.3 in-scope). Order-level rows scoped to the caller's vendor (owner
   * OR servicing, C53) — never another tenant's orders.
   */
  @Get('print-jobs')
  @RequireScope('vendor')
  async printJobs(@Req() req: any) {
    return this.vendor.printJobs(req.user);
  }
}
