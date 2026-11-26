import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ImportsService, ImportDto } from './imports.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/**
 * M3 — bulk student import (mapping + validation + duplicate detection).
 * Tenant-scoped server-side via ImportsService (vendor→client).
 */
@Controller('clients/:clientId/imports')
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Post('students')
  @HttpCode(HttpStatus.OK)
  @RequireScope('vendor')
  async importStudents(@Req() req: any, @Param('clientId') clientId: string, @Body() dto: ImportDto) {
    return this.imports.importStudents(req.user, clientId, dto);
  }

  @Get()
  @RequireScope('vendor')
  async list(@Req() req: any, @Param('clientId') clientId: string) {
    return this.imports.listBatches(req.user, clientId);
  }
}
