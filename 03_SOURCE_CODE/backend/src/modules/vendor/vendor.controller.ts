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

  /**
   * GET /vendor/production-jobs — JOB-level rows of the vendor's production
   * floor (vendor prototype screen 17: queued for print → printing → QC →
   * finishing → ready for dispatch). Additive READ, no migration, no write.
   * Same vendor scope + gate as printJobs() (owner OR servicing, C53/D-93).
   */
  @Get('production-jobs')
  @RequireScope('vendor')
  async productionJobs(@Req() req: any) {
    return this.vendor.productionJobs(req.user);
  }

  /** GET /vendor/projects — the vendor's projects (owner OR servicing, C53). */
  @Get('projects')
  @RequireScope('vendor')
  async projects(@Req() req: any) {
    return this.vendor.projects(req.user);
  }

  /** GET /vendor/quotes — the vendor's quotes (project → client, C53). */
  @Get('quotes')
  @RequireScope('vendor')
  async quotes(@Req() req: any) {
    return this.vendor.quotes(req.user);
  }

  /**
   * GET /vendor/quotes/:quoteId — ONE quote document (Screen 14 Quote builder:
   * header + line items). ADDITIVE read: the `quotes` list route above is
   * untouched. Line items come from `quote_items` (written by orders.service,
   * previously never read). Fields the schema does not store (CGST/SGST, per-line
   * discount, GSTIN, valid_until, payment terms/advance) are not fabricated —
   * they stay null and the reason rides in `meta`.
   */
  @Get('quotes/:quoteId')
  @RequireScope('vendor')
  async quoteDetail(@Req() req: any, @Param('quoteId') quoteId: string) {
    return this.vendor.quoteDetail(req.user, quoteId);
  }

  /** GET /vendor/proofs — the vendor's proofs (project → client, C53). */
  @Get('proofs')
  @RequireScope('vendor')
  async proofs(@Req() req: any) {
    return this.vendor.proofs(req.user);
  }

  /** GET /vendor/dispatches — shipments + dispatch readiness (C53). */
  @Get('dispatches')
  @RequireScope('vendor')
  async dispatches(@Req() req: any) {
    return this.vendor.dispatches(req.user);
  }

  /** GET /vendor/overview — ONE aggregate dashboard call (real counts). */
  @Get('overview')
  @RequireScope('vendor')
  async overview(@Req() req: any) {
    return this.vendor.overview(req.user);
  }

  /**
   * GET /vendor/my-orders — the public-catalog orders PLACED THROUGH this
   * vendor (public_orders.vendor_id). Backs the sub-vendor "My Orders" screen
   * (§W, BR-004: own scope only — never the parent's or a sibling's orders).
   */
  @Get('my-orders')
  @RequireScope('vendor')
  async myOrders(@Req() req: any) {
    return this.vendor.myOrders(req.user);
  }

  /**
   * GET /vendor/tickets — the support tickets (complaints) ASSIGNED to this
   * vendor for a client it owns or services. Backs the sub-vendor "Support"
   * screen. The school-side complaints routes are @RequireScope('client'), so
   * a vendor token 403s there; this is the vendor-side read.
   */
  @Get('tickets')
  @RequireScope('vendor')
  async tickets(@Req() req: any) {
    return this.vendor.tickets(req.user);
  }
}
