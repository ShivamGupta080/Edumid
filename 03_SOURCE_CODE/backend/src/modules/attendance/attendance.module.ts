import { Module } from '@nestjs/common';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';

/**
 * Attendance (C16/C34) — daily/period-wise marks, class-scoped summaries and the
 * audited Principal override. Raw `pg` via the shared DB_POOL (DB_MODULE is
 * @Global). Registered by the app module.
 */
@Module({
  controllers: [AttendanceController],
  providers: [AttendanceService],
})
export class AttendanceModule {}
