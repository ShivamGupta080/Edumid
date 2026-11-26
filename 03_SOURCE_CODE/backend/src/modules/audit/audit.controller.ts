import { Body, Controller, Get, Post, Req, UnauthorizedException } from '@nestjs/common';
import { AuditService, AuditEntry } from './audit.service';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';

@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** Manual audit write (sensitive ops that don't fit a dedicated endpoint). */
  @Post()
  @RequirePermission('report.view_scoped')
  async write(@Req() req: any, @Body() entry: AuditEntry) {
    const user = req.user;
    if (!user) throw new UnauthorizedException();
    await this.audit.write({
      ...entry,
      actorId: user.sub,
      requestId: req.headers['x-request-id'] ?? null,
    });
    return { ok: true };
  }

  /** Read recent audit events — platform scope only (super_admin). */
  @Get()
  @RequireScope('platform')
  @RequirePermission('report.view_scoped')
  async list() {
    return { data: await this.audit.recent() };
  }
}
