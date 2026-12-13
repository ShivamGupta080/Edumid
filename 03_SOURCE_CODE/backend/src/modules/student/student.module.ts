import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { StudentController } from './student.controller';
import { StudentService } from './student.service';

/**
 * Student console (student role app) — read-only profile (real `students`
 * table) + honest-empty sections with no backing table (timetable, events,
 * documents, transport, school-extras, social-cards). Real-or-honest-empty,
 * matching the web-console principle: no fabricated rows.
 */
@Module({
  imports: [DbModule],
  controllers: [StudentController],
  providers: [StudentService],
})
export class StudentModule {}
