import { Body, Controller, Get, Param, Post, Put, Query, Req } from '@nestjs/common';
import { PrincipalService } from './principal.service';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';
import {
  ActivityQueryDto,
  AttendanceAlertsDto,
  CreateClientOrderDto,
  CreateClientRequestDto,
  FormSettingsDto,
  RequestsQueryDto,
} from './principal.dto';

/**
 * Principal app BW1 — school/principal-scope endpoints that the prototype needs
 * (matrix §9 rows 10 attalerts · 19 formset · 28 social · 30 activity ·
 * 34 requests · 35 newrequest · 39 checkout).
 *
 * Every route is `@RequireScope('client')`: the tenant is the CALLER'S school
 * from the verified token. The role gate (Principal / Super Principal / Owner)
 * and the campus set are enforced inside the service — the body can name a
 * `campusId` but it is only ever a request that the campus is inside the
 * caller's allowed set (403 NOT_IN_CAMPUS_SCOPE otherwise).
 *
 * Paths are the ones the mobile app / prototype already speak — nothing is
 * invented here:
 *   GET/POST /client/requests      (rows 34 requests · 35 newrequest)
 *   POST     /client/orders        (row 39 checkout — GET already existed)
 *   GET/PUT  /school/attendance-alerts + GET /school/attendance-alerts/log (row 10)
 *   GET      /school/activity      (row 30 — platform /audit is 403 for a Principal)
 *   GET      /school/recognition   (row 28 — honest-empty, no source exists)
 *   GET/PUT  /school/forms/:id     (row 19 formset — server-side config)
 */
@Controller()
export class PrincipalController {
  constructor(private readonly principal: PrincipalService) {}

  // ─────────────── client requests (row 34 · row 35) ────────────────────────

  /** GET /client/requests — the school's order requests (status · date · total). */
  @Get('client/requests')
  @RequireScope('client')
  async listRequests(@Req() req: any, @Query() q: RequestsQueryDto) {
    return this.principal.listRequests(req.user as AuthedUser, q);
  }

  /** POST /client/requests — `{items:[{product_id, qty}], note}` (server prices it). */
  @Post('client/requests')
  @RequireScope('client')
  async createRequest(@Req() req: any, @Body() dto: CreateClientRequestDto) {
    return this.principal.createRequest(req.user as AuthedUser, dto);
  }

  // ─────────────── checkout order placement (row 39) ────────────────────────

  /** POST /client/orders — cart + address + payment method → a real print order. */
  @Post('client/orders')
  @RequireScope('client')
  async placeOrder(@Req() req: any, @Body() dto: CreateClientOrderDto) {
    return this.principal.placeOrder(req.user as AuthedUser, dto);
  }

  // ─────────────── attendance alerts (row 10 attalerts) ─────────────────────

  /** GET /school/attendance-alerts — per-campus alert settings (defaults until saved). */
  @Get('school/attendance-alerts')
  @RequireScope('client')
  async attendanceAlerts(@Req() req: any, @Query('campus') campus?: string) {
    return this.principal.getAttendanceAlerts(req.user as AuthedUser, campus ?? null);
  }

  /** PUT /school/attendance-alerts — save the toggles/thresholds for a campus. */
  @Put('school/attendance-alerts')
  @RequireScope('client')
  async saveAttendanceAlerts(@Req() req: any, @Body() dto: AttendanceAlertsDto) {
    return this.principal.saveAttendanceAlerts(req.user as AuthedUser, dto);
  }

  /** GET /school/attendance-alerts/log — what was actually sent (honestly empty). */
  @Get('school/attendance-alerts/log')
  @RequireScope('client')
  async attendanceAlertLog(@Req() req: any, @Query('limit') limit?: string) {
    const n = Math.min(Math.max(Number(limit) || 50, 1), 200);
    return this.principal.attendanceAlertLog(req.user as AuthedUser, n);
  }

  // ─────────────── school activity / audit (row 30) ─────────────────────────

  /** GET /school/activity — school-scoped audit trail (read-only). */
  @Get('school/activity')
  @RequireScope('client')
  async activity(@Req() req: any, @Query() q: ActivityQueryDto) {
    return this.principal.activity(req.user as AuthedUser, q);
  }

  // ─────────────── recognition feed (row 28 social) ─────────────────────────

  /** GET /school/recognition — recognition/achievement feed (honest-empty today). */
  @Get('school/recognition')
  @RequireScope('client')
  async recognition(@Req() req: any) {
    return this.principal.recognition(req.user as AuthedUser);
  }

  // ─────────────── form settings (row 19 formset) ───────────────────────────

  /**
   * GET /school/forms/:id — the campus's Form Settings document.
   * :id = `students` | `teachers` | `staff` (canonical entity doc) or the
   * campus's form_settings row uuid (legacy app flow). Owner ruling
   * 2026-12-19: this document is the single source of truth — a teacher reads
   * the STUDENTS doc (the form they fill), staff reads STAFF, read-only;
   * principal/admin/owner read every entity and write.
   */
  @Get('school/forms/:id')
  @RequireScope('client')
  async getForm(@Req() req: any, @Param('id') id: string) {
    return this.principal.getForm(req.user as AuthedUser, id);
  }

  /**
   * GET /school/forms — all three entity documents at once (principal/admin/
   * owner). The Form Settings screen's three tabs load from this single read,
   * so every tab agrees with what design/print will use.
   */
  @Get('school/forms')
  @RequireScope('client')
  async getForms(@Req() req: any) {
    return this.principal.getForms(req.user as AuthedUser);
  }

  /** PUT /school/forms/:id — persist the Form Settings document server-side. */
  @Put('school/forms/:id')
  @RequireScope('client')
  async saveForm(@Req() req: any, @Param('id') id: string, @Body() dto: FormSettingsDto) {
    return this.principal.saveForm(req.user as AuthedUser, id, dto);
  }
}
