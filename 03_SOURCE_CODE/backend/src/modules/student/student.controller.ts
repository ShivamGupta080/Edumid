import { Controller, Get, Query, Req } from '@nestjs/common';
import { StudentService } from './student.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/**
 * Student console (student role app) — read-only profile + honest-empty
 * sections that have no backing table yet. All routes are client-scoped
 * (ScopeGuard) and resolve the student strictly within the caller's own school.
 */
@Controller('student')
export class StudentController {
  constructor(private readonly student: StudentService) {}

  /** GET /api/student/profile — the caller's own student profile (or ?student_id). */
  @Get('profile')
  @RequireScope('client')
  async profile(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.profile(req.user, studentId);
  }

  /** GET /api/student/timetable — honest empty (no table). */
  @Get('timetable')
  @RequireScope('client')
  async timetable() {
    return this.student.timetable();
  }

  /** GET /api/student/events — honest empty (no table). */
  @Get('events')
  @RequireScope('client')
  async events() {
    return this.student.events();
  }

  /** GET /api/student/documents — honest empty (no table). */
  @Get('documents')
  @RequireScope('client')
  async documents() {
    return this.student.documents();
  }

  /** GET /api/student/transport — honest empty (no student-route table). */
  @Get('transport')
  @RequireScope('client')
  async transport() {
    return this.student.transport();
  }

  /** GET /api/student/school-extras — honest empty (no table). */
  @Get('school-extras')
  @RequireScope('client')
  async schoolExtras() {
    return this.student.schoolExtras();
  }

  /** GET /api/student/social-cards — honest empty (no table). */
  @Get('social-cards')
  @RequireScope('client')
  async socialCards() {
    return this.student.socialCards();
  }

  /** GET /api/student/attendance — the caller's OWN attendance marks (real rows). */
  @Get('attendance')
  @RequireScope('client')
  async attendance(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.attendance(req.user, studentId);
  }

  /** GET /api/student/reprints — reprint requests for the caller's OWN ID record. */
  @Get('reprints')
  @RequireScope('client')
  async reprints(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.reprints(req.user, studentId);
  }
}
