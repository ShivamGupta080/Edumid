import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  TemplatesService,
  CreateTemplateDto,
  UpdateTemplateDto,
  CreateProofDto,
  ReviewProofDto,
} from './templates.service';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { Abac } from '../../common/abac/abac.decorator';

/**
 * M4 — templates + versions + proofs. Tenant-scoped server-side.
 * ABAC layers campus scoping (caller must reach the target campus) and proof
 * sign-off delegation (a VP/Coordinator approves a version only when the
 * Principal delegated proof.approve — C36/C88/C89).
 */
@Controller()
export class TemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Post('clients/:clientId/templates')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  @Abac({ campus: true })
  async createTemplate(@Req() req: any, @Param('clientId') clientId: string, @Body() dto: CreateTemplateDto) {
    return this.templates.createTemplate(req.user, clientId, dto);
  }

  @Get('clients/:clientId/templates')
  @RequireScope('vendor')
  @Abac({ campus: true })
  async list(@Req() req: any, @Param('clientId') clientId: string) {
    return this.templates.list(req.user, clientId);
  }

  /**
   * Screen 11 Templates — update one school's template assignment (rename /
   * product kind / new draft version per BR-073). Vendor-scoped: BR-004 keeps a
   * sub vendor on its own schools only (`assertClient`).
   */
  @Patch('clients/:clientId/templates/:templateId')
  @RequireScope('vendor')
  @Abac({ campus: true })
  async updateTemplate(
    @Req() req: any,
    @Param('clientId') clientId: string,
    @Param('templateId') templateId: string,
    @Body() dto: UpdateTemplateDto,
  ) {
    return this.templates.updateTemplate(req.user, clientId, templateId, dto);
  }

  /** Screen 11 — remove a template from a school (409 TEMPLATE_IN_USE while in a project). */
  @Delete('clients/:clientId/templates/:templateId')
  @RequireScope('vendor')
  @Abac({ campus: true })
  async deleteTemplate(
    @Req() req: any,
    @Param('clientId') clientId: string,
    @Param('templateId') templateId: string,
  ) {
    return this.templates.deleteTemplate(req.user, clientId, templateId);
  }

  @Post('templates/:templateId/versions/:version/approve')
  @RequireScope('vendor')
  async approve(@Req() req: any, @Param('templateId') templateId: string, @Param('version') version: string) {
    return this.templates.approveVersion(req.user, templateId, Number(version));
  }

  @Post('projects/:projectId/proofs')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  @Abac({ campus: true })
  async createProof(@Req() req: any, @Param('projectId') projectId: string, @Body() dto: CreateProofDto) {
    return this.templates.createProof(req.user, projectId, dto);
  }

  @Post('proofs/:proofId/review')
  @RequireScope('vendor')
  async review(@Req() req: any, @Param('proofId') proofId: string, @Body() dto: ReviewProofDto) {
    return this.templates.reviewProof(req.user, proofId, dto);
  }
}
