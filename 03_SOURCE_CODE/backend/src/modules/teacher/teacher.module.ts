import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TeacherController } from './teacher.controller';
import { TeacherService } from './teacher.service';
import { TeacherProofController } from './teacher-proof.controller';
import { TeacherProofService } from './teacher-proof.service';

/**
 * Teacher console (teacher role app) — read-only endpoints for the teacher
 * screens. Real-or-honest-empty, matching the web-console / student-console
 * principle: only sections with a backing table return real rows; the rest
 * return `meta.available:false` with a reason. No fabricated data.
 *
 * Real: profile (users), classes (user_classes⋈classes), students (roster in
 * the teacher's assigned classes), verify/proof queues (proofs⋈projects,
 * client-scoped), reprint queue (reprint_requests⋈projects), corrections
 * (correction_requests), notifications (reused NotificationsService), tickets
 * (complaints). Honest-empty: subjects, timetable, deadlines, social-cards.
 */
@Module({
  imports: [DbModule, NotificationsModule],
  controllers: [TeacherController, TeacherProofController],
  providers: [TeacherService, TeacherProofService],
})
export class TeacherModule {}
