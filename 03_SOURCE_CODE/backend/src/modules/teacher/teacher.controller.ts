import { Controller, Get, Post, Patch, Body, Param, Query, Req, HttpCode, HttpStatus } from '@nestjs/common';
import { TeacherService } from './teacher.service';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';

/**
 * Teacher console (teacher role app). All routes are client-scoped
 * (ScopeGuard) and bound to the caller's own school; wherever a class exists
 * the service additionally enforces the caller's `user_classes` assignment, so
 * a teacher only ever reads/writes their OWN assigned classes (C24 · BR-046).
 *
 * D-74: the school-wide reads are ALSO permission-gated. A `student`/`parent`
 * token is client-scoped too, and before this gate it reached the campus
 * roster, the proof/reprint queues, the school ticket list and the
 * pending-correction list (other students' old/new PII) with a 200. `profile`
 * and `notifications` stay ungated: they resolve the caller's OWN row.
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

  /** GET /api/teacher/home — dashboard aggregates (prototype A. Dashboard). */
  @Get('home')
  @RequireScope('client')
  @RequirePermission('student.view')
  async home(@Req() req: any) {
    return this.teacher.home(req.user);
  }

  /** GET /api/teacher/wards — students linked via the caller's assigned classes. */
  @Get('wards')
  @RequireScope('client')
  @RequirePermission('student.view')
  async wards(@Req() req: any) {
    return this.teacher.wards(req.user);
  }

  /** GET /api/teacher/notices — full-school + own-class notices. */
  @Get('notices')
  @RequireScope('client')
  @RequirePermission('student.view')
  async notices(@Req() req: any) {
    return this.teacher.notices(req.user);
  }

  /**
   * POST /api/teacher/attendance — submit a class's attendance.
   * Body: `{class_id, date|att_date, period?, attendance:{studentId:'P'|'A'|'Lt'}}`
   * or `{class_id, att_date, marks:[{student_id, status}]}`.
   */
  @Post('attendance')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async attendance(@Req() req: any, @Body() body: any) {
    return this.teacher.markAttendance(req.user, body ?? {});
  }

  /** GET /api/teacher/attendance/classes — the caller's assigned classes that
   * can be marked today, with today's mark status per class. */
  @Get('attendance/classes')
  @RequireScope('client')
  @RequirePermission('student.view')
  async attendanceClasses(@Req() req: any) {
    return this.teacher.attendanceClasses(req.user);
  }

  /** POST /api/teacher/marks — 501 until an exam_marks table exists (honest). */
  @Post('marks')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  @RequirePermission('student.edit')
  async marks(@Req() req: any, @Body() body: any) {
    return this.teacher.saveMarks(req.user, body ?? {});
  }

  /** GET /api/teacher/classes — the teacher's assigned classes + live counts. */
  @Get('classes')
  @RequireScope('client')
  @RequirePermission('student.view')
  async classes(@Req() req: any) {
    return this.teacher.classes(req.user);
  }

  /** GET /api/teacher/students — roster in the teacher's assigned classes.
   * `?class_id=<uuid>` optionally restricts the roster to one of the caller's
   * assigned classes (classdetail screen). A foreign class_id → 403; a malformed
   * class_id → 400. Honest empty (`data: []`) when the class has no students. */
  @Get('students')
  @RequireScope('client')
  @RequirePermission('student.view')
  async students(@Req() req: any, @Query('class_id') classId?: string) {
    return this.teacher.students(req.user, classId);
  }

  /** PATCH /api/teacher/students/:id — persist the edit-profile changes (T26).
   * Writes only whitelisted fields (full_name + profile JSONB keys) into the
   * student row; class-scoped so the student must be in one of the caller's
   * assigned classes, and locked records are refused. */
  @Patch('students/:id')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  @RequirePermission('student.edit')
  async updateStudentProfile(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.teacher.updateStudentProfile(req.user, id, body ?? {});
  }

  /** GET /api/teacher/forms/students — the school's Form Settings document for
   * students (T26 field config: labels, types, options, required/locked). Read
   * from the school's single form_settings row; prototype defaults apply when
   * the school has not saved one — honest, never a device-local copy. */
  @Get('forms/students')
  @RequireScope('client')
  @RequirePermission('student.view')
  async studentFormSettings(@Req() req: any) {
    return this.teacher.getStudentFormSettings(req.user);
  }

  /** POST /api/teacher/students/:id/verify — record data verification verdict (C24/P0-7).
   * Body: `{verdict: 'verified'|'needs_fix'|'rejected', note?: string}`.
   * `verdict` DEFAULTS to `verified` when omitted — the teacher app's one-tap
   * Verify button sends an empty body (api.dart `teacherVerifyStudent`), so that
   * real call persists; an explicit invalid verdict is still rejected (400).
   * Class-scoped: foreign / soft-deleted / unknown student 404s before any write.
   */
  @Post('students/:id/verify')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  @RequirePermission('student.edit')
  async verifyStudent(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.teacher.verifyStudent(req.user, id, body ?? {});
  }

  /** GET /api/teacher/students/:id/card-events — BW3 card stage history. */
  @Get('students/:id/card-events')
  @RequireScope('client')
  @RequirePermission('student.view')
  async cardEvents(@Req() req: any, @Param('id') id: string) {
    return this.teacher.cardEvents(req.user, id);
  }

  /** GET /api/teacher/subjects — honest empty (no teacher-subject table). */
  @Get('subjects')
  @RequireScope('client')
  @RequirePermission('student.view')
  async subjects() {
    return this.teacher.subjects();
  }

  /** GET /api/teacher/products — published products list; honest empty when
   * none exist (no products table yet). */
  @Get('products')
  @RequireScope('client')
  @RequirePermission('student.view')
  async products() {
    return this.teacher.products();
  }

  /** GET /api/teacher/products/:id — ONE published product by id (detail).
   * Real catalogue row: name, price, spec (features), description, image.
   * Route is client-scoped (the caller's own school); the catalogue itself is
   * global (published by the Super Admin / Main Vendor) and identical for
   * every school. Unknown or unpublished id → honest 404, never a sample
   * product. The permission guard (403) runs before this id guard, so a
   * garbage id from an unauthorized caller is 403, not 404. */
  @Get('products/:id')
  @RequireScope('client')
  @RequirePermission('student.view')
  async productDetail(@Req() req: any, @Param('id') id: string) {
    return this.teacher.productDetail(id);
  }

  /** GET /api/teacher/timetable — the caller's own week (class_timetable). */
  @Get('timetable')
  @RequireScope('client')
  @RequirePermission('student.view')
  async timetable(@Req() req: any) {
    return this.teacher.timetable(req.user);
  }

  /** GET /api/teacher/verify-queue — students awaiting data verification. */
  @Get('verify-queue')
  @RequireScope('client')
  @RequirePermission('proof.review')
  async verifyQueue(@Req() req: any) {
    return this.teacher.verifyQueue(req.user);
  }

  /** GET /api/teacher/proof-queue — class-scoped in-flight proofs. */
  @Get('proof-queue')
  @RequireScope('client')
  @RequirePermission('proof.review')
  async proofQueue(@Req() req: any) {
    return this.teacher.proofQueue(req.user);
  }

  /** GET /api/teacher/proofs/:id — one class-scoped proof + review trail. */
  @Get('proofs/:id')
  @RequireScope('client')
  @RequirePermission('proof.review')
  async proofDetail(@Req() req: any, @Param('id') id: string) {
    return this.teacher.proofDetail(req.user, id);
  }

  /** POST /api/teacher/proofs/:id/review — class-scoped proof review (C36). */
  @Post('proofs/:id/review')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  @RequirePermission('proof.review')
  async reviewProof(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.teacher.reviewProof(req.user, id, body ?? {});
  }

  /** POST /api/teacher/proofs/:id/flag — record a proof defect (audited). */
  @Post('proofs/:id/flag')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  @RequirePermission('proof.review')
  async flagProof(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.teacher.flagProof(req.user, id, body ?? {});
  }

  /** POST /api/teacher/proofs/:id/correction — raise a Type-2 data correction (audited). */
  @Post('proofs/:id/correction')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  @RequirePermission('student.edit')
  async submitTeacherCorrection(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.teacher.submitTeacherCorrection(req.user, id, body ?? {});
  }

  /** GET /api/teacher/reprint-queue — class-scoped reprint requests (C25). */
  @Get('reprint-queue')
  @RequireScope('client')
  @RequirePermission('student.card.send_print')
  async reprintQueue(@Req() req: any) {
    return this.teacher.reprintQueue(req.user);
  }

  /**
   * POST /api/teacher/reprint-requests/:id/decision — the class-scoped teacher
   * reprint decision (C25). Approve/Reject only a reprint whose student is in
   * one of the caller's assigned classes; any other id 404s before any write.
   * Body: `{decision: 'approve'|'reject', note?: string}`.
   */
  @Post('reprint-requests/:id/decision')
  @RequireScope('client')
  @RequirePermission('student.card.send_print')
  async decideReprint(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.teacher.decideReprint(req.user, id, body ?? {});
  }

  /** GET /api/teacher/card-deliveries — per-student card delivery state (C26). */
  @Get('card-deliveries')
  @RequireScope('client')
  @RequirePermission('student.card.send_print')
  async cardDeliveries(@Req() req: any) {
    return this.teacher.cardDeliveries(req.user);
  }

  /** GET /api/teacher/corrections — corrections in the caller's classes. */
  @Get('corrections')
  @RequireScope('client')
  @RequirePermission('student.edit')
  async corrections(@Req() req: any) {
    return this.teacher.corrections(req.user);
  }

  /** GET /api/teacher/reports — real class aggregates for the Reports screen. */
  @Get('reports')
  @RequireScope('client')
  @RequirePermission('report.view_scoped')
  async reports(@Req() req: any) {
    return this.teacher.reports(req.user);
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

  /** GET /api/teacher/social-cards — the caller's school recognition cards. */
  @Get('social-cards')
  @RequireScope('client')
  @RequirePermission('student.view')
  async socialCards(@Req() req: any) {
    return this.teacher.socialCards(req.user);
  }
}
