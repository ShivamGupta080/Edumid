import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Req } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto, UpdateTaskDto } from './tasks.dto';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Project tasks (PRS §3.8 C51, §14.12).
 *
 * This is a MIXED-ACTOR route: school (client claim), Main/Sub Vendor (vendor
 * claim) and Super Admin all read tasks. ScopeGuard's `@RequireScope('client')`
 * would 403 a vendor caller (vendor tokens carry `client: null`), which would
 * break C51's mandate that Main Vendor / Sub Vendor see internal tasks — so,
 * following the mixed-actor precedent in approvals.controller.ts, NO scope
 * decorator is declared here. ALL tenant isolation and C51 visibility is
 * enforced server-side in TasksService on the token role/claims ("the backend
 * enforces this", C51) — a body/query client id is never trusted.
 *
 * Guard chain (AuthGuard → PermissionsGuard → ScopeGuard → AbacGuard) is
 * composed globally in GuardsModule; every route still requires a bearer token.
 *
 * Route → role contract (C51):
 *  • POST   /tasks           Super Admin / Main Vendor / Sub Vendor (school may
 *                            create milestones for their own client).
 *  • GET    /tasks           school → client_visible only (notes stripped);
 *                            vendor → assigned internal tasks; Super Admin → all.
 *  • GET    /tasks/overdue   same scope, deadline < now() AND status <> 'done'.
 *  • GET    /tasks/:id       scoped detail; foreign/non-visible → 404.
 *  • PATCH  /tasks/:id       assigned vendor / creator / Super Admin (C51).
 */
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  /** POST /tasks — create a task / milestone. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Req() req: any, @Body() dto: CreateTaskDto) {
    return this.tasks.create(req.user as AuthedUser, dto);
  }

  /** GET /tasks — C51-filtered list within the caller's scope. */
  @Get()
  async list(@Req() req: any) {
    return this.tasks.list(req.user as AuthedUser);
  }

  /** GET /tasks/overdue — overdue tasks within the caller's scope (§5.7). */
  @Get('overdue')
  async overdue(@Req() req: any) {
    return this.tasks.overdue(req.user as AuthedUser);
  }

  /** GET /tasks/:id — scoped detail (404 for a foreign/non-visible task). */
  @Get(':id')
  async detail(@Req() req: any, @Param('id') id: string) {
    return this.tasks.detail(req.user as AuthedUser, id);
  }

  /** PATCH /tasks/:id — update an authorized task (C51). */
  @Patch(':id')
  async update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateTaskDto) {
    return this.tasks.update(req.user as AuthedUser, id, dto);
  }
}
