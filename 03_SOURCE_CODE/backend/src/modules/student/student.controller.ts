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

  /** GET /api/student/timetable — the caller's OWN class timetable (real rows). */
  @Get('timetable')
  @RequireScope('client')
  async timetable(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.timetable(req.user, studentId);
  }

  /** GET /api/student/events — honest empty (no table). */
  @Get('events')
  @RequireScope('client')
  async events() {
    return this.student.events();
  }

  /** GET /api/student/notices — school notices addressed to the caller (own class/self). */
  @Get('notices')
  @RequireScope('client')
  async notices(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.notices(req.user, studentId);
  }

  /** GET /api/student/documents — the caller's OWN school documents (real rows). */
  @Get('documents')
  @RequireScope('client')
  async documents(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.documents(req.user, studentId);
  }

  /** GET /api/student/transport — the student's OWN bus (safeguard 8 backend half). */
  @Get('transport')
  @RequireScope('client')
  async transport(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.transport(req.user, studentId);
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
