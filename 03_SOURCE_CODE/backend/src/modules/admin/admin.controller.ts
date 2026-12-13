import { Controller, Get } from '@nestjs/common';
import { AdminService } from './admin.service';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';

/**
 * D-04: platform-scope admin aggregates. Super Admin only (platform scope +
 * settings.view, a platform-scoped permission super_admin holds). Non-platform
 * roles → 403; anonymous → 401. No tenant data leaks across the platform.
 */
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  /** GET /api/v1/admin/aggregates — platform-wide KPI counts. */
  @Get('aggregates')
  @RequireScope('platform')
  @RequirePermission('settings.view')
  async aggregates() {
    return { data: await this.admin.aggregates() };
  }
}
