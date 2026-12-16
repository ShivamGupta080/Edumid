import { Controller, Get, Req } from '@nestjs/common';
import { TeacherService } from './teacher.service';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';

/**
 * Teacher console (teacher role app) — read-only endpoints. All routes are
 * client-scoped (ScopeGuard) and bound to the caller's own school; a teacher
 * never sees another school's data. Real-or-honest-empty for each section.
 *
 * D-74: these are SCHOOL-WIDE reads, so each is ALSO permission-gated. A
 * `student`/`parent` token is client-scoped too, and before this gate it reached
 * the campus roster, the proof/reprint queues, the school ticket list and the
 * pending-correction list (other students' old/new PII) with a 200. The keys
 * used are ones the `teacher` role already holds (the principal / coordinator /
 * VP hold them where applicable), so no new grant and no migration — only the
 * missing check. `profile` and `notifications` stay ungated: they resolve the
 * caller's OWN row.
 */
@Controller('teacher')
export class TeacherController {
  constructor(private readonly teacher: TeacherService) {}

  /** GET /api/teacher/profile — the teacher's own account + role. */
  @Get('profile')
  @RequireScope('client')
  async profile(@Req() req: any) {
    return this.teacher.profile(req.user);
  }

  /** GET /api/teacher/classes — the teacher's assigned classes. */
  @Get('classes')
  @RequireScope('client')
  @RequirePermission('student.view')
  async classes(@Req() req: any) {
    return this.teacher.classes(req.user);
  }

  /** GET /api/teacher/students — roster in the teacher's assigned classes. */
  @Get('students')
  @RequireScope('client')
  @RequirePermission('student.view')
  async students(@Req() req: any) {
    return this.teacher.students(req.user);
  }

  /** GET /api/teacher/subjects — honest empty (no teacher-subject table). */
  @Get('subjects')
  @RequireScope('client')
  @RequirePermission('student.view')
  async subjects() {
    return this.teacher.subjects();
  }

  /** GET /api/teacher/timetable — honest empty (no timetable table). */
  @Get('timetable')
  @RequireScope('client')
  @RequirePermission('student.view')
  async timetable() {
    return this.teacher.timetable();
  }

  /** GET /api/teacher/verify-queue — proofs awaiting review. */
  @Get('verify-queue')
  @RequireScope('client')
  @RequirePermission('proof.review')
  async verifyQueue(@Req() req: any) {
    return this.teacher.verifyQueue(req.user);
  }

  /** GET /api/teacher/proof-queue — in-flight proofs for the school. */
  @Get('proof-queue')
  @RequireScope('client')
  @RequirePermission('proof.review')
  async proofQueue(@Req() req: any) {
    return this.teacher.proofQueue(req.user);
  }

  /** GET /api/teacher/reprint-queue — reprint requests for the school. */
  @Get('reprint-queue')
  @RequireScope('client')
  @RequirePermission('student.card.send_print')
  async reprintQueue(@Req() req: any) {
    return this.teacher.reprintQueue(req.user);
  }

  /** GET /api/teacher/corrections — correction requests for this teacher/school. */
  @Get('corrections')
  @RequireScope('client')
  @RequirePermission('student.edit')
  async corrections(@Req() req: any) {
    return this.teacher.corrections(req.user);
  }

  /** GET /api/teacher/notifications — the teacher's in-app notifications. */
  @Get('notifications')
  @RequireScope('client')
  async notifications(@Req() req: any) {
    return this.teacher.notifications(req.user);
  }

  /** GET /api/teacher/tickets — complaints for the teacher's school. */
  @Get('tickets')
  @RequireScope('client')
  @RequirePermission('report.view_scoped')
  async tickets(@Req() req: any) {
    return this.teacher.tickets(req.user);
  }

  /** GET /api/teacher/deadlines — honest empty (no deadline table). */
  @Get('deadlines')
  @RequireScope('client')
  @RequirePermission('student.view')
  async deadlines() {
    return this.teacher.deadlines();
  }

  /** GET /api/teacher/social-cards — honest empty (no social-cards table). */
  @Get('social-cards')
  @RequireScope('client')
  @RequirePermission('student.view')
  async socialCards() {
    return this.teacher.socialCards();
  }
}
