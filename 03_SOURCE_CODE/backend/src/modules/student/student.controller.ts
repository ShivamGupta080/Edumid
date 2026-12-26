import { Body, Controller, Get, HttpCode, Post, Query, Req } from '@nestjs/common';
import { StudentService } from './student.service';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { StudentReprintRequestDto } from './id-card.dto';
import { StudentTicketDto } from './student-ticket.dto';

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

  /**
   * GET /api/student/home — the student app dashboard in ONE read (prototype
   * `screenStudent()`): identity hero, ID-card status flow, attendance summary,
   * latest notices, events, achievements count, own-bus card, today's
   * timetable, school fee-payment block. Real-or-honest-empty per block.
   */
  @Get('home')
  @RequireScope('client')
  async home(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.home(req.user, studentId);
  }

  /**
   * GET /api/student/bus — the Live-tracking screen (prototype `screenBus()`):
   * route/vehicle/driver, honest status active|stale|no_signal, the last REAL
   * fix (null unless fresh), route stops when recorded, ETA.
   */
  @Get('bus')
  @RequireScope('client')
  async bus(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.bus(req.user, studentId);
  }

  /**
   * GET /api/student/fees — the school's fee-payment block (UPI id / amount /
   * QR / pay link) + honest-empty per-student ledger (no fee table exists).
   */
  @Get('fees')
  @RequireScope('client')
  async fees(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.fees(req.user, studentId);
  }

  /** GET /api/student/results — marks/results view (honest empty: no exam table). */
  @Get('results')
  @RequireScope('client')
  async results(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.results(req.user, studentId);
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
  async attendance(
    @Req() req: any,
    @Query('student_id') studentId?: string,
    @Query('month') month?: string,
  ) {
    return this.student.attendance(req.user, studentId, month);
  }

  /** GET /api/student/reprints — reprint requests for the caller's OWN ID record. */
  @Get('reprints')
  @RequireScope('client')
  async reprints(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.reprints(req.user, studentId);
  }

  /**
   * GET /api/student/id-card/payload — the caller's OWN ID-card payload, the
   * exact shape `GET /school/students/:id/card-payload` returns: only the Form
   * Settings `show:true` fields (key/label/type/required/locked/options/value),
   * the `hidden` keys, `missingRequired`, and the project's selected `design`.
   * Own record only — another student's id is 403.
   */
  @Get('id-card/payload')
  @RequireScope('client')
  async idCardPayload(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.cardPayload(req.user, studentId);
  }

  /**
   * GET /api/student/id-card/events — the caller's OWN card stage history
   * (append-only `card_events`, the student-scoped mirror of
   * `GET /school/students/:id/card-events`).
   */
  @Get('id-card/events')
  @RequireScope('client')
  async idCardEvents(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.student.cardEvents(req.user, studentId);
  }

  /**
   * POST /api/student/id-card/reprint — raise a reprint request for the
   * caller's OWN card (`{reason, quantity?, note?}`), reusing the existing
   * `reprint_requests` pipeline (request_channel='app', status 'pending') and
   * recording a `reprint / reprint_requested` card event.
   */
  @Post('id-card/reprint')
  @HttpCode(201)
  @RequireScope('client')
  async requestIdCardReprint(@Req() req: any, @Body() dto: StudentReprintRequestDto) {
    return this.student.requestReprint(req.user, dto);
  }

  /** GET /api/student/tickets — the caller's OWN raised tickets, newest first. */
  @Get('tickets')
  @RequireScope('client')
  async tickets(@Req() req: any) {
    return this.student.tickets(req.user);
  }

  /**
   * POST /api/student/tickets — file a ticket for the caller's OWN record.
   * Body: { subject (required, max 200), detail? (max 2000), priority? ('low'|'normal'|'high') }
   */
  @Post('tickets')
  @HttpCode(201)
  @RequireScope('client')
  async fileTicket(@Req() req: any, @Body() dto: StudentTicketDto) {
    return this.student.fileTicket(req.user, dto);
  }
}
