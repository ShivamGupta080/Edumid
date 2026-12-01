import { Module } from '@nestjs/common';
import { ComplaintsController } from './complaints.controller';
import { ComplaintsService } from './complaints.service';

/**
 * Complaints + SLA (C37 lifecycle, C44 SLA, C56 reopen). Depends on the global
 * DbModule for DB_POOL. Register this module in app.module.ts.
 */
@Module({
  controllers: [ComplaintsController],
  providers: [ComplaintsService],
})
export class ComplaintsModule {}
