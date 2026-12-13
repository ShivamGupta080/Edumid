import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { RequirePermission, RequireScope, RequireScopeAny } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';
import { ProjectsService, CreateProjectDto, UpdateProjectDto } from './projects.service';

/**
 * Project resource (Phase B §3.1). Vendor write (create/edit) is own-vendor
 * scoped; cross-campus READ is Owner + Super Principal only (owner decision
 * 2026-12-11 run 64 — every other role stays 403, C22 preserved).
 *   GET   /projects       — platform Owner / Super Principal cross-campus read.
 *   POST  /projects       — vendor creates a project under a client it OWNS.
 *   PATCH /projects/:id   — vendor edits a project whose client it OWNS.
 * The client ownership is asserted SERVER-SIDE (owner_vendor_id = the verified
 * `vendor` claim) — a body-supplied clientId can never widen the scope.
 */
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  /** GET /projects — Owner (all) / Super Principal (own campuses) cross-campus read. */
  @Get()
  @RequireScopeAny('platform', 'campus')
  @RequirePermission('campus.read')
  async list(@Req() req: any) {
    return this.projects.listProjects(req.user as AuthedUser);
  }

  /** POST /projects — vendor creates a project under a client it OWNS. */
  @Post()
  @RequireScope('vendor')
  @RequirePermission('project.create')
  async create(@Req() req: any, @Body() dto: CreateProjectDto) {
    return this.projects.create(req.user as AuthedUser, dto);
  }

  /** PATCH /projects/:id — vendor edits a project whose client it OWNS. */
  @Patch(':id')
  @RequireScope('vendor')
  @RequirePermission('project.edit')
  async update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateProjectDto) {
    return this.projects.update(req.user as AuthedUser, id, dto);
  }
}
