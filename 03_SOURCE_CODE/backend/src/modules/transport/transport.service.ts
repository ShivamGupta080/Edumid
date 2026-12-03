import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/** DTO for POST /transport/locations — a driver device reporting a GPS fix. */
export interface ReportLocationDto {
  driverId: string;
  lat: number;
  lng: number;
  speed?: number | null;
  heading?: number | null;
}

/**
 * Transport + LIVE GPS tracking.
 *
 * The backend had NO transport/driver registry — the Principal app's driver list
 * was sample data. This module adds the real registry (transport_drivers) and a
 * live GPS store (driver_locations) so the Principal app can render buses moving
 * on a map in real time.
 *
 * Every method is tenant-scoped to the caller's OWN school via resolveClient()
 * (the `client` claim on the verified token) — never a body/query-supplied
 * client_id (C59 / empty-not-leak). A driver id that belongs to another school →
 * 404/ignored, never that tenant's row. RLS on both tables is a second line.
 *
 * LIVE MODEL: a driver device POSTs a fix on an interval (report()); the
 * Principal app GETs all latest fixes for its school (locations()) and renders
 * them on a map, polling for movement. driver_locations holds ONE row per driver
 * (upsert on driver_id) = the current position.
 *
 * Documented follow-up (NOT built in this slice): a driver ROLE + device tokens
 * so only the driver's own device can post its fix. Until the driver app exists,
 * POST is client-scoped (a school device posts its drivers' fixes).
 */
@Injectable()
export class TransportService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Resolve the caller's own live school id (empty-not-leak if none). */
  private async resolveClient(user: AuthedUser): Promise<string | null> {
    if (!user?.client) return null;
    const r = await this.pool.query(
      `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`,
      [user.client],
    );
    return r.rows[0]?.id ?? null;
  }

  /**
   * POST /transport/locations — a driver device reports a GPS fix (upsert the
   * driver's latest position). The driver must belong to the caller's school.
   */
  async report(user: AuthedUser, dto: ReportLocationDto) {
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const driverId = dto?.driverId?.trim();
    if (!driverId) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'driverId is required' });
    }
    const lat = Number(dto?.lat);
    const lng = Number(dto?.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'lat must be a number in [-90,90]' });
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'lng must be a number in [-180,180]' });
    }

    // The driver must exist and belong to the caller's school (tenant guard).
    const own = await this.pool.query(
      `SELECT id FROM transport_drivers WHERE id = $1 AND client_id = $2`,
      [driverId, clientId],
    );
    if (!own.rows[0]) {
      throw new NotFoundException({ code: 'DRIVER_NOT_FOUND', message: 'Driver not in your school' });
    }

    const r = await this.pool.query(
      `INSERT INTO driver_locations (driver_id, client_id, lat, lng, speed, heading, ts)
       VALUES ($1,$2,$3,$4,$5,$6,now())
       ON CONFLICT (driver_id) DO UPDATE
         SET lat = EXCLUDED.lat, lng = EXCLUDED.lng,
             speed = EXCLUDED.speed, heading = EXCLUDED.heading, ts = now()
       RETURNING driver_id, lat, lng, speed, heading, ts`,
      [driverId, clientId, lat, lng,
       dto?.speed != null ? Number(dto.speed) : null,
       dto?.heading != null ? Number(dto.heading) : null],
    );
    return { data: r.rows[0] };
  }

  /**
   * GET /transport/locations — every GPS-enabled driver's LATEST fix for the
   * caller's school, joined with the driver registry, plus a `stale` flag
   * (older than 60s → likely out of coverage). The map renders these and polls.
   */
  async locations(user: AuthedUser) {
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT d.id, d.name, d.driver_code, d.mobile, d.vehicle, d.route,
              d.license, d.status, d.gps_enabled,
              l.lat, l.lng, l.speed, l.heading, l.ts,
              (l.ts IS NULL OR l.ts < now() - interval '60 seconds') AS stale
         FROM transport_drivers d
         LEFT JOIN driver_locations l ON l.driver_id = d.id
        WHERE d.client_id = $1
        ORDER BY d.id`,
      [clientId],
    );
    return { data: r.rows };
  }

  /**
   * GET /transport/drivers — the caller's school driver registry (no locations).
   */
  async drivers(user: AuthedUser) {
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT id, name, driver_code, mobile, vehicle, route, license, status, gps_enabled
         FROM transport_drivers
        WHERE client_id = $1
        ORDER BY id`,
      [clientId],
    );
    return { data: r.rows };
  }
}
