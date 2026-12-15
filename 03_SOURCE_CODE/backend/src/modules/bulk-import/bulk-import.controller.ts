import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Req, Res } from '@nestjs/common';
import { Response } from 'express';
import { BulkImportService } from './bulk-import.service';
import { BulkPreviewDto, BulkCommitDto, BulkSection } from './bulk-import.dto';
import { RequireScopeAny } from '../../common/guards/permissions.decorator';

/**
 * M3 — Bulk Upload wizard (student/teacher/staff). ONE endpoint set for ALL
 * roles (SHARED SCREEN RULE). Role + campus + vendor scope enforced server-side
 * in BulkImportService on every call. Preview never writes; commit is one
 * transaction per batch, idempotent on idempotency key.
 */
@Controller('bulk-import')
export class BulkImportController {
  constructor(private readonly bulk: BulkImportService) {}

  /** GET /bulk-import/fields?section=&campusId= — the section's field list from Form Settings + synonyms. */
  @Get('fields')
  @RequireScopeAny('vendor', 'client', 'platform')

  async fields(@Req() req: any, @Query('section') section: BulkSection, @Query('campusId') campusId?: string) {
    return this.bulk.fields(req.user, section, campusId);
  }

  /** POST /bulk-import/preview — cleaned rows + statuses + notes. NO writes. */
  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @RequireScopeAny('vendor', 'client', 'platform')

  async preview(@Req() req: any, @Body() dto: BulkPreviewDto) {
    return this.bulk.preview(req.user, dto);
  }

  /** POST /bulk-import/commit — one transaction per batch, idempotent, tied to batch id. */
  @Post('commit')
  @HttpCode(HttpStatus.OK)
  @RequireScopeAny('vendor', 'client', 'platform')

  async commit(@Req() req: any, @Body() dto: BulkCommitDto) {
    return this.bulk.commit(req.user, dto);
  }

  /** GET /bulk-import/batches — import history. */
  @Get('batches')
  @RequireScopeAny('vendor', 'client', 'platform')

  async batches(@Req() req: any, @Query('campusId') campusId?: string) {
    return this.bulk.batches(req.user, campusId);
  }

  /** GET /bulk-import/skipped-report/:batchId — CSV download. */
  @Get('skipped-report/:batchId')
  @RequireScopeAny('vendor', 'client', 'platform')

  async skippedReport(@Req() req: any, @Param('batchId') batchId: string, @Res({ passthrough: true }) res: Response) {
    const { csv, filename } = await this.bulk.skippedReport(req.user, batchId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return csv;
  }
}
