import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Req } from '@nestjs/common';
import { TransportService, ReportLocationDto, BindDriverDto } from './transport.service';
import { RequireScope } from '../../common/guards/permissions.decorator';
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
 *   PATCH /transport/drivers/:id    — school admin binds route/vehicle (C22 own school).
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

  /** PATCH /transport/drivers/:id — school admin binds route/vehicle (own school). */
  @Patch('drivers/:id')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async bind(@Req() req: any, @Param('id') id: string, @Body() dto: BindDriverDto) {
    return this.transport.bindDriver(req.user as AuthedUser, id, dto, req.dbClient);
  }
}
