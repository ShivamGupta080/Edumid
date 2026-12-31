import { Module } from '@nestjs/common';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { FaceRecognitionService } from './face-recognition.service';

/**
 * Attendance (C16/C34) — daily/period-wise marks, class-scoped summaries and the
 * audited Principal override. Raw `pg` via the shared DB_POOL (DB_MODULE is
 * @Global). Registered by the app module.
 */
@Module({
  controllers: [AttendanceController],
  providers: [AttendanceService],
  // Exported so the teacher console can delegate POST /teacher/attendance to
  // the SAME C16-scoped bulkMark (one write path, one assignment check).
  exports: [AttendanceService],
})
export class AttendanceModule {}
