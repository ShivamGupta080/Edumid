import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Req, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ReprintService } from './reprint.service';
import {
  BillReprintDto,
  CancelReprintDto,
  CreateReprintDto,
  ListReprintsQuery,
  ResolveReprintDto,
  ReprintRatesQuery,
  ReprintReportQuery,
  SchoolApproveReprintDto,
  SetReprintRateDto,
  UploadEvidenceDto,
} from './reprint.dto';
import { AuthedUser } from '../../common/guards/auth.guard';
import { RequirePermission } from '../../common/guards/permissions.decorator';

/**
 * Reprint workflow (PRS §3.7 C31/C38/C57).
 *
 * MIXED-ACTOR ROUTE — NO scope decorator (C51 tasks/commission precedent): these
 * routes are called by Super Admin (platform), Main Vendor, Sub Vendor AND
 * school-side callers. Vendor tokens carry `client: null` and school tokens carry
 * `vendor: null`, so ScopeGuard's `@RequireScope('client'|'vendor')` would 403 one
 * side or the other and break C38/C57's mandate that every party works its own
 * reprints. ALL tenant isolation and authority is therefore enforced SERVER-SIDE
 * in ReprintService on the VERIFIED token role/claims — a body/query client_id or
 * vendor_id is never trusted.
 *
 * Guard chain (AuthGuard → PermissionsGuard → ScopeGuard → AbacGuard) is composed
 * globally in GuardsModule; every route still requires a bearer token.
 *
 * Route → actor contract (C31/C38/C57):
 *  • GET  /reprint/rates          Super Admin (all active); vendor (platform + own;
 *                                 a Sub Vendor sees its Main Vendor's rates).
 *  • POST /reprint/rates          Super Admin (platform default); Main Vendor (own,
 *                                 within the platform max_price); Sub Vendor blocked.
 *  • POST /reprint                school-side / vendor requester (references a
 *                                 recorded QC failure, C31).
 *  • POST /reprint/:id/resolve    APPROVER assigns C38 liability + C57 price + billable.
 *  • POST /reprint/:id/bill       mark billed after the school confirms charge+reason (C57).
 *  • GET  /reprint                school → own; vendor → own (+view-only subs); SA → all.
 *  • GET  /reprint/report         C38 report: free replacements + customer billing vs
 *                                 internal cost liability, scoped to the caller.
 */
@Controller('reprint')
export class ReprintController {
  constructor(private readonly reprint: ReprintService) {}

  /** GET /reprint/rates — active rates within the caller's scope (C57). */
  @Get('rates')
  async listRates(@Req() req: any, @Query() query: ReprintRatesQuery) {
    return this.reprint.listRates(req.user as AuthedUser, query);
  }

  /** POST /reprint/rates — set a platform or vendor reprint rate (C57). */
  @Post('rates')
  @HttpCode(HttpStatus.CREATED)
  async setRate(@Req() req: any, @Body() dto: SetReprintRateDto) {
    return this.reprint.setRate(req.user as AuthedUser, dto);
  }

  /** POST /reprint/:id/release-production — C8=A release an approved reprint as a linked reprint sub-batch. */
  @Post(':id/release-production')
  @HttpCode(HttpStatus.OK)
  async releaseProduction(@Req() req: any, @Param('id') id: string) {
    return this.reprint.releaseProduction(req.user as AuthedUser, id);
  }

  /** POST /reprint/evidence — C9=B upload a reprint/correction evidence file; returns an opaque evidence_ref. */
  @Post('evidence')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file'))
  async uploadEvidence(@Req() req: any, @UploadedFile() file: any, @Body() dto: UploadEvidenceDto) {
    return this.reprint.storeEvidence(req.user as AuthedUser, file, dto.kind ?? 'reprint');
  }

  /** POST /reprint — raise a reprint request referencing a recorded QC failure (C31). */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Req() req: any, @Body() dto: CreateReprintDto) {
    return this.reprint.create(req.user as AuthedUser, dto);
  }

  /** POST /reprint/:id/resolve — assign C38 liability + C57 price + billable. */
  @Post(':id/resolve')
  @HttpCode(HttpStatus.OK)
  async resolve(@Req() req: any, @Param('id') id: string, @Body() dto: ResolveReprintDto) {
    return this.reprint.resolve(req.user as AuthedUser, id, dto);
  }

  /** POST /reprint/:id/school-approve — C1=A two-stage school-side approval before vendor resolve. */
  @Post(':id/school-approve')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('reprint.school_approve')
  async schoolApprove(@Req() req: any, @Param('id') id: string, @Body() dto: SchoolApproveReprintDto) {
    return this.reprint.schoolApprove(req.user as AuthedUser, id, dto);
  }

  /** POST /reprint/:id/cancel — C6=A requester-only cancel, while pending|hold, pre-production-release. */
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancel(@Req() req: any, @Param('id') id: string, @Body() dto: CancelReprintDto) {
    return this.reprint.cancel(req.user as AuthedUser, id, dto);
  }

  /** POST /reprint/:id/bill — mark billed after the school confirms charge+reason (C57). */
  @Post(':id/bill')
  @HttpCode(HttpStatus.OK)
  async bill(@Req() req: any, @Param('id') id: string, @Body() dto: BillReprintDto) {
    return this.reprint.bill(req.user as AuthedUser, id, dto);
  }

  /** GET /reprint/report — C38 report: free replacements, billing vs internal cost. */
  @Get('report')
  async report(@Req() req: any, @Query() query: ReprintReportQuery) {
    return this.reprint.report(req.user as AuthedUser, query);
  }

  /** GET /reprint — scoped list (school own; vendor own + view-only subs; SA all). */
  @Get()
  async list(@Req() req: any, @Query() query: ListReprintsQuery) {
    return this.reprint.list(req.user as AuthedUser, query);
  }
}