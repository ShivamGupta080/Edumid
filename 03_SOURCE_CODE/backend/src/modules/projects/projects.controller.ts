import { Body, Controller, Param, Patch, Post, Req } from '@nestjs/common';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';
import { ProjectsService, CreateProjectDto, UpdateProjectDto } from './projects.service';

/**
 * Vendor-scoped project resource (Phase B §3.1 — gap audit: vendor project
 * create/edit missing).
 *   POST  /projects       — vendor creates a project under a client it OWNS.
 *   PATCH /projects/:id   — vendor edits a project whose client it OWNS.
 * The client ownership is asserted SERVER-SIDE (owner_vendor_id = the verified
 * `vendor` claim) — a body-supplied clientId can never widen the scope.
 */
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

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
