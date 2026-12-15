import { Module } from '@nestjs/common';
import { BulkImportController } from './bulk-import.controller';
import { BulkImportService } from './bulk-import.service';
import { SchoolModule } from '../school/school.module';

/**
 * M3 — bulk upload wizard backend (student/teacher/staff).
 * ONE endpoint set for ALL roles (school-side + vendor-side). Role, campus and
 * vendor scope are enforced server-side per call (SHARED SCREEN RULE).
 * Preview never writes; commit is one transaction per batch, idempotent on
 * batch id. Follows the approved `edumid-bulk-upload.html` prototype.
 */
@Module({
  imports: [SchoolModule],
  controllers: [BulkImportController],
  providers: [BulkImportService],
})
export class BulkImportModule {}
