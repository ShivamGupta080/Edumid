import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Req,
  StreamableFile,
} from '@nestjs/common';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';
import {
  SchoolDesignService,
  DesignSelectionDto,
  DesignRuleDto,
  LockProjectDto,
  ChangeRequestDto,
  DecideChangeDto,
} from './school-design.service';

/**
 * DESIGN & PROOF STUDIO (PR3) — school-scoped (2026-12-20).
 *
 * Writes (selection, rules, lock, decide) are principal/admin/owner only —
 * enforced in the service (authority role gate), never client-supplied. teacher
 * / staff are READ-ONLY (allocation, rules, selection, history) and for the
 * proof-reading PDF only their OWN class (teacher) / own scope (staff). Tenant
 * isolation is the `@RequireScope('client')` claim + the service's campus
 * resolution — a foreign project never leaks (404).
 */
@Controller()
export class SchoolDesignController {
  constructor(private readonly design: SchoolDesignService) {}

  // ── Projects + design catalog ─────────────────────────────────────────
  @Get('school/design-projects')
  @RequireScope('client')
  projects(@Req() req: any) { return this.design.listProjects(req.user as AuthedUser); }

  @Get('school/design-projects/:id/instances')
  @RequireScope('client')
  projectInstances(@Req() req: any, @Param('id') id: string) {
    return this.design.projectInstances(req.user as AuthedUser, id);
  }

  @Get('school/designs')
  @RequireScope('client')
  designs(@Req() req: any) { return this.design.listDesigns(req.user as AuthedUser); }

  // ── Tenant-wide design selection ──────────────────────────────────────
  @Put('school/design-selection')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  setSelection(@Req() req: any, @Body() dto: DesignSelectionDto) {
    return this.design.setSelection(req.user as AuthedUser, dto);
  }

  @Get('school/design-selection')
  @RequireScope('client')
  getSelection(@Req() req: any, @Query('projectId') projectId?: string) {
    return this.design.getSelection(req.user as AuthedUser, projectId);
  }

  // ── Assignment rules CRUD ─────────────────────────────────────────────
  @Post('school/design-rules')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  createRule(@Req() req: any, @Body() dto: DesignRuleDto & { projectId: string }) {
    return this.design.createRule(req.user as AuthedUser, dto);
  }

  @Get('school/design-rules')
  @RequireScope('client')
  listRules(@Req() req: any, @Query('projectId') projectId: string) {
    return this.design.listRules(req.user as AuthedUser, projectId);
  }

  @Put('school/design-rules/:id')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  updateRule(@Req() req: any, @Param('id') id: string, @Body() dto: DesignRuleDto) {
    return this.design.updateRule(req.user as AuthedUser, id, dto);
  }

  @Delete('school/design-rules/:id')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  deleteRule(@Req() req: any, @Param('id') id: string) {
    return this.design.deleteRule(req.user as AuthedUser, id);
  }

  // ── Allocation + validation + lock ────────────────────────────────────
  @Get('school/design-allocation')
  @RequireScope('client')
  allocation(@Req() req: any, @Query('class') cls?: string, @Query('projectId') projectId?: string) {
    return this.design.allocation(req.user as AuthedUser, cls, projectId);
  }

  @Post('school/design-projects/:id/validate')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  validate(@Req() req: any, @Param('id') id: string) {
    return this.design.validateProject(req.user as AuthedUser, id);
  }

  @Post('school/design-projects/:id/lock')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  lock(@Req() req: any, @Param('id') id: string, @Body() dto: LockProjectDto) {
    return this.design.lockProject(req.user as AuthedUser, id, dto);
  }

  // ── Change requests + history ─────────────────────────────────────────
  @Post('school/design-change-requests')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  raiseChange(@Req() req: any, @Body() dto: ChangeRequestDto) {
    return this.design.raiseChange(req.user as AuthedUser, dto);
  }

  @Get('school/design-change-requests')
  @RequireScope('client')
  listChanges(@Req() req: any, @Query('projectId') projectId?: string) {
    return this.design.listChanges(req.user as AuthedUser, projectId);
  }

  @Post('school/design-change-requests/:id/decide')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  decideChange(@Req() req: any, @Param('id') id: string, @Body() dto: DecideChangeDto) {
    return this.design.decideChange(req.user as AuthedUser, id, dto);
  }

  @Get('school/design-history')
  @RequireScope('client')
  history(@Req() req: any, @Query('projectId') projectId?: string) {
    return this.design.history(req.user as AuthedUser, projectId);
  }

  // ── Proof-reading PDF ─────────────────────────────────────────────────
  @Get('school/proof-reading/:projectId/pdf')
  @RequireScope('client')
  async proofReadingPdf(@Req() req: any, @Param('projectId') projectId: string, @Query('class') cls?: string) {
    const buf = await this.design.proofReadingPdf(req.user as AuthedUser, projectId, cls);
    return this.pdfResponse(buf, cls);
  }

  /** Teacher-scoped proof-reading PDF: own class only (403 otherwise, service). */
  @Get('teacher/proof-reading/:projectId/pdf')
  @RequireScope('client')
  async teacherProofReadingPdf(@Req() req: any, @Param('projectId') projectId: string, @Query('class') cls?: string) {
    const buf = await this.design.proofReadingPdf(req.user as AuthedUser, projectId, cls);
    return this.pdfResponse(buf, cls);
  }

  private pdfResponse(buf: Buffer, cls?: string): StreamableFile {
    const fname = cls ? `proof-reading-${cls.replace(/[^A-Za-z0-9._-]/g, '-')}.pdf` : 'proof-reading.pdf';
    return new StreamableFile(buf, {
      type: 'application/pdf',
      disposition: `inline; filename="${fname}"`,
    });
  }
}
