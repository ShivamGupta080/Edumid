import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Req } from '@nestjs/common';
import { TransportService, ReportLocationDto, BindDriverDto, ConsentDto, StartTripDto, EndTripDto, AssignStudentDto } from './transport.service';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Transport + LIVE GPS tracking. Every route is tenant-scoped to the caller's
 * OWN school via the `client` claim on the verified token — never a body/query
 * supplied client id (empty-not-leak). Guard chain (AuthGuard →
 * PermissionsGuard → ScopeGuard('client') → AbacGuard) is composed globally.
 *
 *   POST  /transport/locations      — a driver device reports a GPS fix (upsert).
 *   GET   /transport/locations      — every GPS driver's latest fix (the map polls).
 *   GET   /transport/drivers        — the school driver registry.
 *   PATCH /transport/drivers/:id    — school admin binds route/vehicle + the driver's LOGIN
 *                                     (userId; null = unlink) — C22 own school.
 */
@Controller('transport')
export class TransportController {
  constructor(private readonly transport: TransportService) {}

  /** POST /transport/locations — report a live GPS fix (driver device). */
  @Post('locations')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async report(@Req() req: any, @Body() dto: ReportLocationDto) {
    return this.transport.report(req.user as AuthedUser, dto, req.dbClient);
  }

  /** GET /transport/locations — latest GPS fix per driver (map poll target). */
  @Get('locations')
  @RequireScope('client')
  async locations(@Req() req: any) {
    return this.transport.locations(req.user as AuthedUser, req.dbClient);
  }

  /** GET /transport/drivers — the school driver registry. */
  @Get('drivers')
  @RequireScope('client')
  async drivers(@Req() req: any) {
    return this.transport.drivers(req.user as AuthedUser, req.dbClient);
  }

  /**
   * GET /transport/routes — BW2 route list (matrix row 23). Derived from the
   * driver registry + student transport assignments; school authority only,
   * read-only, honest empty when no route label exists.
   */
  @Get('routes')
  @RequireScope('client')
  async routes(@Req() req: any) {
    return this.transport.routes(req.user as AuthedUser, req.dbClient);
  }

  /**
   * GET /transport/live/me — the parent's own children's / the student's own
   * bus, LIVE (owner request 2026-12-21). Honest-only status:
   * active | stale | no_signal — never a fabricated coordinate. A parent sees
   * ONLY its own wards (parent_user_id / phone contract); a student sees ONLY
   * itself. Route stops + ETA included when the school recorded them.
   */
  @Get('live/me')
  @RequireScope('client')
  async liveMe(@Req() req: any) {
    return this.transport.liveMe(req.user as AuthedUser, req.dbClient);
  }

  /**
   * GET /transport/live — the school authority's fleet overview (owner request
   * 2026-12-21): every ACTIVE trip's last fix + driver + route + studentCount +
   * staleness, campus-scoped (school_admin / vice_principal → own campus;
   * super_principal → user_campuses; super_admin / admin → every campus).
   */
  @Get('live')
  @RequireScope('client')
  async live(@Req() req: any) {
    return this.transport.live(req.user as AuthedUser, req.dbClient);
  }

  /**
   * GET /transport/driver/me — the signed-in DRIVER's OWN registry row
   * (route/vehicle/status + its latest fix), server-resolved via the user_id
   * link (migration 0031). Requires `transport.driver.view_own` (driver role
   * only). A driver with no linked row -> 403 DRIVER_NOT_LINKED. Never returns
   * another driver's row. The map/fix-poll stays honest-blocked on the client
   * (B3/C75 — this is the read surface, not live GPS activation).
   */
  @Get('driver/me')
  @RequirePermission('transport.driver.view_own')
  @RequireScope('client')
  async driverMe(@Req() req: any) {
    return this.transport.driverMe(req.user as AuthedUser, req.dbClient);
  }

  /** PATCH /transport/drivers/:id — school admin binds route/vehicle (own school). */
  @Patch('drivers/:id')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async bind(@Req() req: any, @Param('id') id: string, @Body() dto: BindDriverDto) {
    return this.transport.bindDriver(req.user as AuthedUser, id, dto, req.dbClient);
  }

  /**
   * POST /transport/students/:id/assign — school admin assigns a student to a
   * route/bus (safeguard 3 write side; populates the parent own-child-bus read).
   * school_admin role guard; another school's student/driver -> 404 (C22).
   */
  @Post('students/:id/assign')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async assignStudent(@Req() req: any, @Param('id') id: string, @Body() dto: AssignStudentDto) {
    return this.transport.assignStudent(req.user as AuthedUser, id, dto, req.dbClient);
  }

  /**
   * POST /transport/consent — the driver's explicit in-app consent (safeguard 1).
   * Driver role, own registry row. Withdrawal (given=false) blocks fixes and ends
   * any active trip (consent_withdrawn).
   */
  @Post('consent')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('transport.driver.view_own')
  @RequireScope('client')
  async consent(@Req() req: any, @Body() dto: ConsentDto) {
    return this.transport.recordConsent(req.user as AuthedUser, dto, req.dbClient);
  }

  /**
   * POST /transport/trips/start — open the driver's ONE active trip (safeguard 2).
   * Requires current consent; a second active trip -> 409.
   */
  @Post('trips/start')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('transport.driver.view_own')
  @RequireScope('client')
  async startTrip(@Req() req: any, @Body() dto: StartTripDto) {
    return this.transport.startTrip(req.user as AuthedUser, dto, req.dbClient);
  }

  /**
   * POST /transport/trips/:id/end — close the driver's OWN trip (safeguard 2).
   * A driver may only end its own trip; an ended trip -> 409.
   */
  @Post('trips/:id/end')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('transport.driver.view_own')
  @RequireScope('client')
  async endTrip(@Req() req: any, @Param('id') id: string, @Body() dto: EndTripDto) {
    return this.transport.endTrip(req.user as AuthedUser, id, dto, req.dbClient);
  }
}
