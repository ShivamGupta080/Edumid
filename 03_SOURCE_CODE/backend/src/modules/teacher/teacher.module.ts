import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { FormsModule } from '../forms/forms.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { TeacherController } from './teacher.controller';
import { TeacherService } from './teacher.service';

/**
 * Teacher console (teacher role app) — read-only endpoints for the teacher
 * screens. Real-or-honest-empty, matching the web-console / student-console
 * principle: only sections with a backing table return real rows; the rest
 * return `meta.available:false` with a reason. No fabricated data.
 *
 * Real: profile (users), classes (user_classes⋈classes), students (roster in
 * the teacher's assigned classes), verify/proof queues (proofs⋈projects,
 * client-scoped), reprint queue (reprint_requests⋈projects) + the class-scoped
 * reprint decision (C25, POST reprint-requests/:id/decision), corrections
 * (correction_requests), notifications (reused NotificationsService), tickets
 * (complaints), notices (own-school broadcast), timetable (class_timetable,
 * seeded for the demo school, C24), card-deliveries (card_events-derived,
 * C26). Honest-empty: subjects, deadlines, social-cards.
 */
@Module({
  imports: [DbModule, NotificationsModule, AttendanceModule, FormsModule],
  controllers: [TeacherController],
  providers: [TeacherService],
})
export class TeacherModule {}
