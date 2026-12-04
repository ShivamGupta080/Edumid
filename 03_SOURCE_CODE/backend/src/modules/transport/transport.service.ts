import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/** DTO for POST /transport/locations — a driver device reporting a GPS fix. */
export interface ReportLocationDto {
  driverId?: string;
  lat: number;
  lng: number;
  speed?: number | null;
  heading?: number | null;
}

/** DTO for PATCH /transport/drivers/:id — a school admin binds route/vehicle. */
export interface BindDriverDto {
  route?: string | null;
  vehicle?: string | null;
}

/** A tenant-scoped query handle: the ScopeGuard's dedicated client (RLS GUCs set) or the pool. */
type Db = Pool | PoolClient;

/**
 * Transport + LIVE GPS tracking.
 *
 * TENANT SCOPING (C59/C-1): the ScopeGuard sets app.client_id on req.dbClient (a dedicated
 * connection) so the RLS policy `(client_id)::text = current_setting('app.client_id', true)`
 * acts as the second line. Every query here MUST run on that connection — a plain pool
 * connection has NO GUC and RLS hides every row. The controller passes req.dbClient.
 *
 * Driver linkage (migration 0031, NEXT_SCOPE_PACKAGE §5 owner ruling):
 *   - A users account with role=`driver` is linked to a transport_drivers row via user_id.
 *   - For a `driver`-role caller, report() SERVER-RESOLVES its OWN registry row — a body-supplied
 *     driverId is never trusted for a driver (a mismatched id -> 403 DRIVER_SCOPE_MISMATCH, so a
 *     driver cannot spoof or overwrite another driver's fix). A driver with no link -> 403.
 *   - A non-driver (school admin / principal) keeps the client-scoped path (a school device posts
 *     its drivers' fixes). C22 — no cross-campus access, never another tenant's row.
 *   - A school admin can PATCH bind route/vehicle on a driver in its OWN school only (404 otherwise).
 *   - Every driver action (fix report, bind) is audited into audit_events (append-only, RLS).
 *
 * LIVE MODEL unchanged: a driver device POSTs a fix on an interval; the Principal app GETs all
 * latest fixes for its school and renders them on a map, polling for movement. driver_locations
 * holds ONE row per driver (upsert on driver_id) = the current position.
 *
 * EXCLUDED (owner ruling): the driver MOBILE app and LIVE GPS activation (B3/C75 privacy
 * unapproved) — this is a backend-only build; the map/fix-poll stays honest-blocked on the client.
 */
@Injectable()
export class TransportService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Resolve the caller's own live school id (empty-not-leak if none). */
  private async resolveClient(user: AuthedUser, db: Db): Promise<string | null> {
    if (!user?.client) return null;
    const r = await db.query(
      `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`,
      [user.client],
    );
    return r.rows[0]?.id ?? null;
  }

  /** Does the caller's role hold the given permission key? (no bypass) */
  private async roleHolds(user: AuthedUser, key: string, db: Db): Promise<boolean> {
    const r = await db.query(
      `SELECT 1 FROM roles r
         JOIN role_permissions rp ON rp.role_id = r.id
         JOIN permissions p ON p.id = rp.permission_id
        WHERE r.key = $1 AND p.key = $2`,
      [user.role, key],
    );
    return r.rows.length > 0;
  }

  /** Append an audit_events row (append-only; RLS-scoped). */
  private async audit(user: AuthedUser, action: string, target: string, meta: Record<string, unknown>, db: Db): Promise<void> {
    await db.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta) VALUES ($1,$2,$3,$4,$5)`,
      [user.sub, action, target, user.client ?? user.vendor ?? null, JSON.stringify(meta)],
    );
  }

  /** The caller's OWN registry row (driver role): server-resolved, never body-supplied. */
  private async resolveOwnDriver(user: AuthedUser, clientId: string, db: Db): Promise<string | undefined> {
    const r = await db.query(
      `SELECT id FROM transport_drivers WHERE user_id = $1 AND client_id = $2`,
      [user.sub, clientId],
    );
    return r.rows[0]?.id as string | undefined;
  }

  private async upsertFix(driverId: string, clientId: string, dto: ReportLocationDto, db: Db) {
    return db.query(
      `INSERT INTO driver_locations (driver_id, client_id, lat, lng, speed, heading, ts)
       VALUES ($1,$2,$3,$4,$5,$6,now())
       ON CONFLICT (driver_id) DO UPDATE
         SET lat = EXCLUDED.lat, lng = EXCLUDED.lng,
             speed = EXCLUDED.speed, heading = EXCLUDED.heading, ts = now()
       RETURNING driver_id, lat, lng, speed, heading, ts`,
      [driverId, clientId, dto.lat, dto.lng,
       dto?.speed != null ? Number(dto.speed) : null,
       dto?.heading != null ? Number(dto.heading) : null],
    );
  }

  /**
   * POST /transport/locations — report a live GPS fix.
   *   driver role: server-resolves the caller's OWN registry row (user_id); a mismatched body
   *                driverId -> 403 (cannot spoof another driver). Requires transport.fix.report.
   *   non-driver:  client-scoped path — body driverId must belong to the caller's school.
   */
  async report(user: AuthedUser, dto: ReportLocationDto, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const lat = Number(dto?.lat);
    const lng = Number(dto?.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'lat must be a number in [-90,90]' });
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'lng must be a number in [-180,180]' });
    }

    if (user.role === 'driver') {
      if (!(await this.roleHolds(user, 'transport.fix.report', db))) {
        throw new ForbiddenException({ code: 'NO_PERMISSION', message: 'driver role lacks transport.fix.report' });
      }
      const own = await this.resolveOwnDriver(user, clientId, db);
      if (!own) {
        throw new ForbiddenException({ code: 'DRIVER_NOT_LINKED', message: 'No transport_drivers row linked to this login' });
      }
      const bodyId = dto?.driverId?.trim();
      if (bodyId && bodyId !== own) {
        throw new ForbiddenException({ code: 'DRIVER_SCOPE_MISMATCH', message: 'A driver may only report its own fix' });
      }
      const r = await this.upsertFix(own, clientId, dto, db);
      await this.audit(user, 'transport.fix.report', `transport_drivers:${own}`, { lat, lng }, db);
      return { data: r.rows[0] };
    }

    // Non-driver (school admin / principal): a school device posts its drivers' fixes.
    const driverId = dto?.driverId?.trim();
    if (!driverId) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'driverId is required' });
    }
    const own = await db.query(
      `SELECT id FROM transport_drivers WHERE id = $1 AND client_id = $2`,
      [driverId, clientId],
    );
    if (!own.rows[0]) {
      throw new NotFoundException({ code: 'DRIVER_NOT_FOUND', message: 'Driver not in your school' });
    }
    const r = await this.upsertFix(driverId, clientId, dto, db);
    return { data: r.rows[0] };
  }

  /**
   * PATCH /transport/drivers/:id — a school admin binds route/vehicle on a driver in its OWN
   * school (C22 — no cross-campus). Empty-not-leak: another school's driver -> 404. Audited.
   */
  async bindDriver(user: AuthedUser, driverId: string, dto: BindDriverDto, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const own = await db.query(
      `SELECT id FROM transport_drivers WHERE id = $1 AND client_id = $2`,
      [driverId, clientId],
    );
    if (!own.rows[0]) {
      throw new NotFoundException({ code: 'DRIVER_NOT_FOUND', message: 'Driver not in your school' });
    }

    const route = dto?.route != null ? String(dto.route).trim() : null;
    const vehicle = dto?.vehicle != null ? String(dto.vehicle).trim() : null;

    const r = await db.query(
      `UPDATE transport_drivers SET route = COALESCE($2, route), vehicle = COALESCE($3, vehicle), updated_at = now()
        WHERE id = $1 AND client_id = $4
        RETURNING id, name, driver_code, mobile, vehicle, route, license, status, gps_enabled, user_id`,
      [driverId, route, vehicle, clientId],
    );
    await this.audit(user, 'transport.driver.bind', `transport_drivers:${driverId}`, { route, vehicle }, db);
    return { data: r.rows[0] };
  }

  /**
   * GET /transport/driver/me — the signed-in driver's OWN registry row + latest
   * fix. Driver role only (`transport.driver.view_own`); the row is resolved
   * server-side via the user_id link (migration 0031), never a body/param id —
   * a driver can only ever read its OWN row. No link -> 403 DRIVER_NOT_LINKED.
   * Read surface only: the map/fix-poll and live GPS activation stay
   * honest-blocked on the client (B3/C75 privacy unapproved).
   */
  async driverMe(user: AuthedUser, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const own = await this.resolveOwnDriver(user, clientId, db);
    if (!own) {
      throw new ForbiddenException({ code: 'DRIVER_NOT_LINKED', message: 'No transport_drivers row linked to this login' });
    }

    const r = await db.query(
      `SELECT d.id, d.name, d.driver_code, d.mobile, d.vehicle, d.route,
              d.license, d.status, d.gps_enabled, d.user_id,
              l.lat, l.lng, l.speed, l.heading, l.ts,
              (l.ts IS NULL OR l.ts < now() - interval '60 seconds') AS stale
         FROM transport_drivers d
         LEFT JOIN driver_locations l ON l.driver_id = d.id
        WHERE d.id = $1 AND d.client_id = $2`,
      [own, clientId],
    );
    return { data: r.rows[0] ?? null };
  }

  /**
   * GET /transport/locations — every GPS-enabled driver's LATEST fix for the caller's school,
   * joined with the driver registry, plus a `stale` flag (older than 60s). The map renders these.
   */
  async locations(user: AuthedUser, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await db.query(
      `SELECT d.id, d.name, d.driver_code, d.mobile, d.vehicle, d.route,
              d.license, d.status, d.gps_enabled, d.user_id,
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
  async drivers(user: AuthedUser, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await db.query(
      `SELECT id, name, driver_code, mobile, vehicle, route, license, status, gps_enabled, user_id
         FROM transport_drivers
        WHERE client_id = $1
        ORDER BY id`,
      [clientId],
    );
    return { data: r.rows };
  }
}
