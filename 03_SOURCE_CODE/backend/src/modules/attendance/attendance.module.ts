import { Module } from '@nestjs/common';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { FaceRecognitionService } from './face-recognition.service';

@Module({
  controllers: [AttendanceController],
  providers: [AttendanceService, FaceRecognitionService],
  // Exported so the teacher console can delegate POST /teacher/attendance to
  // the SAME C16-scoped bulkMark (one write path, one assignment check).
  exports: [AttendanceService, FaceRecognitionService],
})
export class AttendanceModule {}
