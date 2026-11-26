import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { TemplatesService, CreateTemplateDto, CreateProofDto, ReviewProofDto } from './templates.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/** M4 — templates + versions + proofs. Tenant-scoped server-side. */
@Controller()
export class TemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Post('clients/:clientId/templates')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  async createTemplate(@Req() req: any, @Param('clientId') clientId: string, @Body() dto: CreateTemplateDto) {
    return this.templates.createTemplate(req.user, clientId, dto);
  }

  @Get('clients/:clientId/templates')
  @RequireScope('vendor')
  async list(@Req() req: any, @Param('clientId') clientId: string) {
    return this.templates.list(req.user, clientId);
  }

  @Post('templates/:templateId/versions/:version/approve')
  @RequireScope('vendor')
  async approve(@Req() req: any, @Param('templateId') templateId: string, @Param('version') version: string) {
    return this.templates.approveVersion(req.user, templateId, Number(version));
  }

  @Post('projects/:projectId/proofs')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  async createProof(@Req() req: any, @Param('projectId') projectId: string, @Body() dto: CreateProofDto) {
    return this.templates.createProof(req.user, projectId, dto);
  }

  @Post('proofs/:proofId/review')
  @RequireScope('vendor')
  async review(@Req() req: any, @Param('proofId') proofId: string, @Body() dto: ReviewProofDto) {
    return this.templates.reviewProof(req.user, proofId, dto);
  }
}
