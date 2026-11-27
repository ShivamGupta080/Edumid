import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApprovalsService } from './approvals.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/**
 * M2 — vendor signup approvals (closes the "pending forever" gap).
 * Platform-scoped (super_admin only): list applications, approve (activates the
 * applicant + assigns the requested role), or reject.
 */
@Controller('vendor/applications')
@RequireScope('platform')
export class ApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  @Get()
  async list(@Req() req: any) {
    return this.approvals.list(req.user);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.CREATED)
  async approve(@Req() req: any, @Param('id') id: string) {
    return this.approvals.approve(req.user, id);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.CREATED)
  async reject(@Req() req: any, @Param('id') id: string) {
    return this.approvals.reject(req.user, id);
  }
}
