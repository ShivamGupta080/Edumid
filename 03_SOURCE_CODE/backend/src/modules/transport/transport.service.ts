import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { platformSettingEnabled, platformSettingInt } from '../settings/settings.service';
import { resolveReadCampuses } from '../../common/campus-scope.util';
import { computeNextStopEtaSeconds } from './transport-live.util';

/** DTO for POST /transport/locations — a driver device reporting a GPS fix. */
export interface ReportLocationDto {
  driverId?: string;
  lat: number;
  lng: number;
  speed?: number | null;
  heading?: number | null;
}

/** DTO for POST /transport/consent — the driver's explicit in-app consent (safeguard 1). */
export interface ConsentDto {
  given: boolean;
  noticeVersion?: string;
}

/** DTO for POST /transport/trips/start — open a trip (vehicle/route optional, defaults to registry). */
export interface StartTripDto {
  vehicle?: string | null;
  route?: string | null;
}

/** DTO for POST /transport/trips/:id/end — close a trip. */
export interface EndTripDto {
  reason?: 'driver' | 'auto_app_close' | 'consent_withdrawn' | 'admin';
}

/** DTO for PATCH /transport/drivers/:id — a school admin binds route/vehicle and the
 *  driver's LOGIN account (userId). `userId: null` = unlink, `userId` absent = leave the
 *  existing link untouched (a route/vehicle-only PATCH keeps working as before). */
export interface BindDriverDto {
  route?: string | null;
  vehicle?: string | null;
  userId?: string | null;
}

/** DTO for POST /transport/students/:id/assign — school admin binds a student to a route/bus (safeguard 3 write side). */
export interface AssignStudentDto {
  route?: string | null;
  driverId?: string | null;
}

/** The current driver-consent notice version (safeguard 1: consent is version-scoped). */
const CONSENT_NOTICE_VERSION = 'v1';

/** users.id is a uuid column — validate a BODY-borne id before pg sees it (else 22P02 → 500). */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * D-80: roles allowed to read the SCHOOL-WIDE transport surfaces (driver registry +
 * GPS map). ONE set for both reads so the module cannot drift into two policies —
 * the same lesson D-75 applied to the staff module. super_admin is handled by an
 * explicit bypass in `assertTransportReader` (platform oversight).
 */
const TRANSPORT_READ_ROLES = ['school_admin', 'super_principal', 'admin', 'vice_principal'];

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

  /**
   * Malformed-`:id` guard (D-53; house pattern from clients/auth/cards).
   * `students.id` and `trips.id` are uuid columns, so a garbage path `:id` would
   * reach pg as 22P02 → HTTP 500. Reject as 404 with the module's own code,
   * BEFORE any query carries it. Role/scope 403s stay ahead (no id-oracle).
   * `transport_drivers.id` is TEXT, so bindDriver needs no guard.
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  /** Resolve the caller's own live school id (empty-not-leak if none). */
  private async resolveClient(user: AuthedUser, db: Db): Promise<string | null> {
    if (!user?.client) return null;
    const r = await db.query(
      `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`,
      [user.client],
    );
    return r.rows[0]?.id ?? null;
  }

  /** TASK-1: transport administration (bind a driver, assign a student) is a
   *  school-authority power. Driver / Staff / Coordinator / Teacher / Student /
   *  Parent → 403. super_admin bypasses. */
  private assertTransportAdmin(user: AuthedUser): void {
    if (user?.role === 'super_admin') return;
    if (!user || !['school_admin', 'super_principal', 'admin'].includes(user.role)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only the Principal, Super Principal, Owner or admin may manage transport (TASK-1)',
      });
    }
  }

  /** TASK-1: live location report is a driver / school-authority action.
   *  Staff / Coordinator / Teacher / Student / Parent → 403. super_admin bypasses. */
  private assertTransportLocation(user: AuthedUser): void {
    if (user?.role === 'super_admin') return;
    if (!user || !['driver', 'school_admin', 'super_principal', 'admin'].includes(user.role)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only a driver or a school authority may report transport location (TASK-1)',
      });
    }
  }

  /**
   * D-80: the two SCHOOL-WIDE transport READS (the driver registry + the GPS map)
   * are school-authority surfaces, not "own row" reads. Caller matrix:
   *   - mobile school_app.dart (the shell BOTH the Principal and the Vice Principal
   *     app render) → transportDrivers(), and its TransportScreen → LiveTrackingScreen
   *     → transportLocations()
   *   - principal_app.dart / owner_screens.dart → drivers;
   *     principal_live_tracking.dart / owner_screens.dart → locations
   *   - the driver app honest-blocks both (its own row is GET /transport/driver/me),
   *     the parent bus read is GET /parent/transport, the staff checklist is
   *     GET /staff/bus-manifest/:routeId — none of them touch these routes.
   * So student / parent / teacher / staff / coordinator / driver → 403. super_admin
   * bypasses for platform oversight, exactly as the write gates above. The set is
   * deliberately the same four roles as attendance.service.ts SCHOOL_WIDE_ROLES.
   */
  private assertTransportReader(user: AuthedUser): void {
    if (user?.role === 'super_admin') return;
    if (!user || !TRANSPORT_READ_ROLES.includes(user.role)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only a school authority may read the school transport registry / live map (D-80)',
      });
    }
  }

  /**
   * C75 kill switch (item 5): LIVE location is OFF by default at the server.
   * The platform setting `live_location.enabled` (scope='platform', role_key NULL)
   * is FALSE unless a Super Admin explicitly records C75 approval and flips it.
   * Applies to EVERYONE (no bypass) — while disabled, no GPS fix is accepted and
   * the map poll returns nothing. Reads the setting from the SAME connection.
   */
  private async assertLiveLocationEnabled(db: Db): Promise<void> {
    const on = await platformSettingEnabled(db as Pool, 'live_location.enabled', false);
    if (!on) {
      throw new ForbiddenException({
        code: 'LIVE_LOCATION_DISABLED',
        message: 'Live location is disabled (server setting live_location.enabled = OFF; requires documented C75 approval)',
      });
    }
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
    this.assertTransportLocation(user);
    const db: Db = reqDb ?? this.pool;
    await this.assertLiveLocationEnabled(db); // C75 kill switch — OFF by default (item 5)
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
      // Safeguard (2): location is shared ONLY between Start trip and End trip.
      const active = await this.activeTrip(own, clientId, db);
      if (!active) {
        throw new ConflictException({ code: 'NO_ACTIVE_TRIP', message: 'No active trip — location is shared only during a trip' });
      }
      await this.appendTripFix(active, own, clientId, dto, db);
      const r = await this.upsertFix(own, clientId, dto, db);
      await this.audit(user, 'transport.fix.report', `transport_drivers:${own}`, { lat, lng, trip_id: active.id }, db);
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
    // Safeguard (2) applies to the school-device path too: no fix without an active trip.
    const active = await this.activeTrip(driverId, clientId, db);
    if (!active) {
      throw new ConflictException({ code: 'NO_ACTIVE_TRIP', message: 'No active trip — location is shared only during a trip' });
    }
    await this.appendTripFix(active, driverId, clientId, dto, db);
    const r = await this.upsertFix(driverId, clientId, dto, db);
    return { data: r.rows[0] };
  }

  /** The driver's ONE active trip (Start→End gate), or null. */
  private async activeTrip(driverId: string, clientId: string, db: Db): Promise<{ id: string } | null> {
    const r = await db.query(
      `SELECT id FROM trips WHERE driver_id = $1 AND client_id = $2 AND status = 'active' LIMIT 1`,
      [driverId, clientId],
    );
    return r.rows[0] ?? null;
  }

  /** Append a raw point to the active trip + bump its points_count (safeguard 5 summary). */
  private async appendTripFix(trip: { id: string }, driverId: string, clientId: string, dto: ReportLocationDto, db: Db) {
    const speed = dto?.speed != null ? Number(dto.speed) : null;
    const heading = dto?.heading != null ? Number(dto.heading) : null;
    await db.query(
      `INSERT INTO trip_locations (client_id, trip_id, driver_id, lat, lng, speed, heading, ts)
       VALUES ($1,$2,$3,$4,$5,$6,$7,now())`,
      [clientId, trip.id, driverId, Number(dto.lat), Number(dto.lng), speed, heading],
    );
    await db.query(
      `UPDATE trips SET points_count = points_count + 1, updated_at = now() WHERE id = $1`,
      [trip.id],
    );
  }

  /**
   * POST /transport/consent — record the driver's explicit in-app consent
   * (safeguard 1). Driver role, own registry row only. One row per (driver,
   * notice_version) — a re-record UPDATES the latest row. Withdrawal
   * (given=false) immediately ends any active trip (consent_withdrawn).
   */
  async recordConsent(user: AuthedUser, dto: ConsentDto, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (user.role !== 'driver') throw new ForbiddenException({ code: 'ROLE', message: 'Driver role required' });
    const own = await this.resolveOwnDriver(user, clientId, db);
    if (!own) {
      throw new ForbiddenException({ code: 'DRIVER_NOT_LINKED', message: 'No transport_drivers row linked to this login' });
    }
    const given = Boolean(dto?.given);
    const version = (dto?.noticeVersion ?? CONSENT_NOTICE_VERSION).toString();

    const latest = await db.query(
      `SELECT id FROM driver_consents
        WHERE client_id = $1 AND driver_id = $2 AND notice_version = $3
        ORDER BY recorded_at DESC LIMIT 1`,
      [clientId, own, version],
    );
    let row: any;
    if (latest.rows[0]) {
      const up = await db.query(
        `UPDATE driver_consents
            SET consent_given = $1, withdrawn_at = CASE WHEN $1 THEN NULL ELSE now() END, recorded_at = now()
          WHERE id = $2
          RETURNING id, consent_given, notice_version, recorded_at, withdrawn_at`,
        [given, latest.rows[0].id],
      );
      row = up.rows[0];
    } else {
      const ins = await db.query(
        `INSERT INTO driver_consents (client_id, driver_id, consent_given, notice_version, withdrawn_at)
         VALUES ($1,$2,$3,$4, CASE WHEN $3 THEN NULL ELSE now() END)
         RETURNING id, consent_given, notice_version, recorded_at, withdrawn_at`,
        [clientId, own, given, version],
      );
      row = ins.rows[0];
    }

    // Withdrawal blocks further fixes and, if a trip is active, ends it.
    if (!given) {
      await db.query(
        `UPDATE trips SET status = 'ended', ended_at = now(), end_reason = 'consent_withdrawn', updated_at = now()
          WHERE driver_id = $1 AND client_id = $2 AND status = 'active'`,
        [own, clientId],
      );
    }

    await this.audit(user, 'transport.consent', `transport_drivers:${own}`, { given, noticeVersion: version }, db);
    return { data: { consentGiven: row.consent_given, noticeVersion: row.notice_version, recordedAt: row.recorded_at } };
  }

  /**
   * POST /transport/trips/start — open the driver's ONE active trip (safeguard 2).
   * Driver role, own registry row. Consent for the CURRENT notice version must be
   * present and TRUE (else 403 CONSENT_REQUIRED). A second active trip -> 409
   * ALREADY_ACTIVE. vehicle/route default to the registry row.
   */
  async startTrip(user: AuthedUser, dto: StartTripDto, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (user.role !== 'driver') throw new ForbiddenException({ code: 'ROLE', message: 'Driver role required' });
    const own = await this.resolveOwnDriver(user, clientId, db);
    if (!own) {
      throw new ForbiddenException({ code: 'DRIVER_NOT_LINKED', message: 'No transport_drivers row linked to this login' });
    }
    const consent = await db.query(
      `SELECT consent_given FROM driver_consents
        WHERE client_id = $1 AND driver_id = $2 AND notice_version = $3
        ORDER BY recorded_at DESC LIMIT 1`,
      [clientId, own, CONSENT_NOTICE_VERSION],
    );
    if (!consent.rows[0]?.consent_given) {
      throw new ForbiddenException({ code: 'CONSENT_REQUIRED', message: 'Driver consent required before starting a trip' });
    }
    const existing = await db.query(
      `SELECT id FROM trips WHERE driver_id = $1 AND client_id = $2 AND status = 'active' LIMIT 1`,
      [own, clientId],
    );
    if (existing.rows[0]) {
      throw new ConflictException({ code: 'ALREADY_ACTIVE', message: 'Driver already has an active trip' });
    }
    const reg = await db.query(
      `SELECT vehicle, route FROM transport_drivers WHERE id = $1 AND client_id = $2`,
      [own, clientId],
    );
    const vehicle = dto?.vehicle != null ? String(dto.vehicle).trim() : (reg.rows[0]?.vehicle ?? null);
    const route = dto?.route != null ? String(dto.route).trim() : (reg.rows[0]?.route ?? null);
    const r = await db.query(
      `INSERT INTO trips (client_id, driver_id, vehicle, route, status)
       VALUES ($1,$2,$3,$4,'active')
       RETURNING id, vehicle, route, started_at, status`,
      [clientId, own, vehicle, route],
    );
    await this.audit(user, 'transport.trip.start', `trips:${r.rows[0].id}`, { vehicle, route }, db);
    return { data: r.rows[0] };
  }

  /**
   * POST /transport/trips/:id/end — close the driver's OWN trip (safeguard 2).
   * A driver may only end its own trip (404 TRIP_NOT_FOUND otherwise); an
   * already-ended trip -> 409 ALREADY_ENDED.
   */
  async endTrip(user: AuthedUser, tripId: string, dto: EndTripDto, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (user.role !== 'driver') throw new ForbiddenException({ code: 'ROLE', message: 'Driver role required' });
    const own = await this.resolveOwnDriver(user, clientId, db);
    if (!own) {
      throw new ForbiddenException({ code: 'DRIVER_NOT_LINKED', message: 'No transport_drivers row linked to this login' });
    }
    const reason = dto?.reason ?? 'driver';
    // D-53: trips.id is uuid — guard before the query (after the role/driver gates).
    this.assertUuidId(tripId, 'TRIP_NOT_FOUND');
    const found = await db.query(
      `SELECT id, status FROM trips WHERE id = $1 AND driver_id = $2 AND client_id = $3`,
      [tripId, own, clientId],
    );
    if (!found.rows[0]) {
      throw new NotFoundException({ code: 'TRIP_NOT_FOUND', message: 'Trip not found (or not your trip)' });
    }
    if (found.rows[0].status !== 'active') {
      throw new ConflictException({ code: 'ALREADY_ENDED', message: 'Trip already ended' });
    }
    const up = await db.query(
      `UPDATE trips SET status = 'ended', ended_at = now(), end_reason = $1, updated_at = now()
        WHERE id = $2 AND status = 'active'
        RETURNING id, vehicle, route, started_at, ended_at, end_reason, status, points_count`,
      [reason, tripId],
    );
    await this.audit(user, 'transport.trip.end', `trips:${tripId}`, { reason }, db);
    return { data: up.rows[0] };
  }

  /**
   * PATCH /transport/drivers/:id — a school admin binds route/vehicle on a driver in its OWN
   * school (C22 — no cross-campus). Empty-not-leak: another school's driver -> 404. Audited.
   */
  async bindDriver(user: AuthedUser, driverId: string, dto: BindDriverDto, reqDb?: PoolClient) {
    this.assertTransportAdmin(user);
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

    // Driver↔user binding (2026-12-21). Until now there was NO way to set
    // transport_drivers.user_id, so a real driver login hit 403 DRIVER_NOT_LINKED on
    // /transport/driver/me, /transport/consent and /transport/trips/start. ONE route only:
    // this PATCH. Semantics follow the house "absent = untouched" rule:
    //   userId: '<uuid>' → link (validated below)
    //   userId: null     → unlink (user_id = NULL; the driver can be re-bound later)
    //   userId absent    → link unchanged (a route/vehicle-only PATCH)
    const hasUserField = dto != null && Object.prototype.hasOwnProperty.call(dto, 'userId');
    let userId: string | null = null;
    if (hasUserField) {
      const raw = dto.userId;
      if (raw === null) {
        userId = null; // unlink
      } else if (typeof raw !== 'string' || !raw.trim()) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'userId must be a user id string or null' });
      } else {
        userId = raw.trim();
        if (!UUID_RE.test(userId)) {
          throw new BadRequestException({ code: 'DRIVER_USER_INVALID', message: 'userId is not a valid user id' });
        }
        // C22: the login must be a user of THIS school. A foreign school's user is
        // indistinguishable from a missing one (no cross-tenant id oracle).
        const u = await db.query(
          `SELECT id, client_id FROM users WHERE id = $1 AND deleted_at IS NULL`,
          [userId],
        );
        if (!u.rows[0] || String(u.rows[0].client_id) !== String(clientId)) {
          throw new ForbiddenException({
            code: 'DRIVER_USER_INVALID',
            message: 'userId does not belong to a user of your school',
          });
        }
        // …and must actually BE a driver (role via the user_roles junction).
        const role = await db.query(
          `SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
            WHERE ur.user_id = $1 AND r.key = 'driver'`,
          [userId],
        );
        if (!role.rows.length) {
          throw new BadRequestException({
            code: 'DRIVER_USER_INVALID',
            message: 'userId does not hold the driver role',
          });
        }
        // One login can drive ONE registry row (idx_transport_drivers_user is a partial
        // UNIQUE) — reject as 409 instead of letting pg raise 23505 (→ 500).
        const taken = await db.query(
          `SELECT id FROM transport_drivers WHERE user_id = $1 AND client_id = $2 AND id <> $3`,
          [userId, clientId, driverId],
        );
        if (taken.rows.length) {
          throw new ConflictException({
            code: 'DRIVER_USER_TAKEN',
            message: `userId is already linked to driver ${taken.rows[0].id}`,
          });
        }
      }
    }

    const r = await db.query(
      `UPDATE transport_drivers
          SET route = COALESCE($2, route),
              vehicle = COALESCE($3, vehicle),
              user_id = CASE WHEN $5 THEN $4::uuid ELSE user_id END,
              updated_at = now()
        WHERE id = $1 AND client_id = $6
        RETURNING id, name, driver_code, mobile, vehicle, route, license, status, gps_enabled, user_id`,
      [driverId, route, vehicle, userId, hasUserField, clientId],
    );
    await this.audit(
      user,
      'transport.driver.bind',
      `transport_drivers:${driverId}`,
      { route, vehicle, userId: hasUserField ? userId : undefined, linked: hasUserField },
      db,
    );
    return { data: r.rows[0] };
  }

  /**
   * POST /transport/students/:id/assign — a school admin (school_admin) assigns a
   * student in its OWN school to a route/bus (+ optional driver). This is the WRITE
   * side of safeguard 3 — it populates the parent's own-child-bus read.
   * Role guard: school_admin only (a parent/teacher/student cannot assign). C22:
   * another school's student or driver -> 404. Upserts the one active assignment
   * per student (partial unique index idx_student_transport_one_active). Audited.
   */
  async assignStudent(user: AuthedUser, studentId: string, dto: AssignStudentDto, reqDb?: PoolClient) {
    this.assertTransportAdmin(user);
    const db: Db = reqDb ?? this.pool;
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    if (user.role !== 'school_admin') {
      throw new ForbiddenException({ code: 'ROLE_NOT_ALLOWED', message: 'Only a school admin can assign students to a bus' });
    }

    // D-53: students.id is uuid — guard before the query (after the role/scope gates).
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const student = await db.query(
      `SELECT id FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [studentId, clientId],
    );
    if (!student.rows[0]) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND', message: 'Student not in your school' });
    }

    const route = dto?.route != null ? String(dto.route).trim() : null;
    const driverId = dto?.driverId != null ? String(dto.driverId).trim() : null;
    if (driverId) {
      const drv = await db.query(
        `SELECT id FROM transport_drivers WHERE id = $1 AND client_id = $2`,
        [driverId, clientId],
      );
      if (!drv.rows[0]) {
        throw new NotFoundException({ code: 'DRIVER_NOT_FOUND', message: 'Driver not in your school' });
      }
    }

    const r = await db.query(
      `INSERT INTO student_transport_assignments (client_id, student_id, route, driver_id, active)
       VALUES ($1,$2,$3,$4,TRUE)
       ON CONFLICT (student_id) WHERE active = TRUE
         DO UPDATE SET route = EXCLUDED.route, driver_id = EXCLUDED.driver_id, updated_at = now()
       RETURNING id, student_id, route, driver_id, active`,
      [clientId, studentId, route, driverId],
    );
    await this.audit(user, 'transport.student.assign', `students:${studentId}`, { route, driverId }, db);
    return { data: { studentId, route, driverId } };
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

    // activeTripId/activeTripStartedAt/lastFixAt (2026-12-21): the driver app needs the
    // open trip id to close an ORPHAN trip after a reinstall (it cannot guess the id), and
    // lastFixAt to show the honest age of its last GPS fix. All three are nullable; the
    // pre-existing fields are untouched (the new ones are ADDED).
    const r = await db.query(
      `SELECT d.id, d.name, d.driver_code, d.mobile, d.vehicle, d.route,
              d.license, d.status, d.gps_enabled, d.user_id,
              l.lat, l.lng, l.speed, l.heading, l.ts,
              (l.ts IS NULL OR l.ts < now() - interval '60 seconds') AS stale,
              t.id AS active_trip_id,
              t.started_at AS active_trip_started_at
         FROM transport_drivers d
         LEFT JOIN driver_locations l ON l.driver_id = d.id
         LEFT JOIN LATERAL (
           SELECT tr.id, tr.started_at
             FROM trips tr
            WHERE tr.driver_id = d.id AND tr.client_id = d.client_id AND tr.status = 'active'
            ORDER BY tr.started_at DESC
            LIMIT 1
         ) t ON TRUE
        WHERE d.id = $1 AND d.client_id = $2`,
      [own, clientId],
    );
    const row = r.rows[0];
    if (!row) return { data: null };
    const { active_trip_id, active_trip_started_at, ...rest } = row;
    return {
      data: {
        ...rest,
        lastFixAt: rest.ts ?? null,
        activeTripId: active_trip_id ?? null,
        activeTripStartedAt: active_trip_started_at ?? null,
      },
    };
  }

  /**
   * GET /transport/locations — every GPS-enabled driver's LATEST fix for the caller's school,
   * joined with the driver registry, plus a `stale` flag (older than 60s). The map renders these.
   */
  async locations(user: AuthedUser, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    this.assertTransportReader(user); // D-80: role gate FIRST — 403 outranks the kill switch (no feature-state oracle)
    await this.assertLiveLocationEnabled(db); // C75 kill switch — map poll returns nothing while OFF (item 5)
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
    this.assertTransportReader(user); // D-80: school-wide registry — role gate before any query (no id oracle)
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

  /**
   * GET /transport/routes — BW2: the school's route list (matrix row 23, the
   * "route-list field-level limitation"). There is no `routes` table in the
   * schema, so this read DERIVES the list from the two real sources that carry
   * a route label — the driver registry (`transport_drivers.route/vehicle`) and
   * the parent bus read's assignments (`student_transport_assignments.route`).
   * Same role gate as the registry read (school authority only). Read-only;
   * nothing is invented: a school with no route label gets an honest empty.
   */
  async routes(user: AuthedUser, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    this.assertTransportReader(user);
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await db.query(
      `WITH labels AS (
         SELECT route AS name FROM transport_drivers
          WHERE client_id = $1 AND route IS NOT NULL AND btrim(route) <> ''
         UNION
         SELECT route AS name FROM student_transport_assignments
          WHERE client_id = $1 AND active = TRUE AND route IS NOT NULL AND btrim(route) <> ''
       )
       SELECT l.name,
              (SELECT jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name,
                                                  'driverCode', d.driver_code,
                                                  'mobile', d.mobile, 'vehicle', d.vehicle,
                                                  'status', d.status, 'gpsEnabled', d.gps_enabled)
                                ORDER BY d.name)
                 FROM transport_drivers d
                WHERE d.client_id = $1 AND d.route = l.name) AS drivers,
              (SELECT array_agg(DISTINCT d.vehicle) FROM transport_drivers d
                WHERE d.client_id = $1 AND d.route = l.name
                  AND d.vehicle IS NOT NULL AND btrim(d.vehicle) <> '') AS vehicles,
              (SELECT COUNT(*)::int FROM student_transport_assignments a
                WHERE a.client_id = $1 AND a.route = l.name AND a.active = TRUE) AS student_count
         FROM labels l
        ORDER BY l.name`,
      [clientId],
    );
    if (!r.rows.length) {
      return {
        data: [],
        meta: {
          available: true,
          count: 0,
          reason: 'no_routes',
          note: "No route label is recorded on this school's drivers or student transport assignments yet.",
        },
      };
    }
    return {
      data: r.rows.map((x: any) => ({
        name: x.name,
        // No separate route CODE column exists — the name is the identity.
        code: null,
        vehicles: x.vehicles ?? [],
        drivers: x.drivers ?? [],
        studentCount: x.student_count ?? 0,
      })),
      meta: { available: true, count: r.rows.length, source: 'transport_drivers.route OR student_transport_assignments.route' },
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // LIVE read surface (owner request 2026-12-21):
  //   GET /transport/live/me — parent / student own-child bus.
  //   GET /transport/live    — school authority fleet overview.
  // Honest-only: never a fabricated coordinate, never another family's bus,
  // never another campus's bus. ETA is null unless route stops exist.
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Resolve the caller's OWN ward/self ids for the live read.
   *  - parent → the school-managed `students.parent_user_id` link OR the legacy
   *    phone contract (migration 0074 / parent.service.ts wardIds).
   *  - student → `user.sub` (the student's own record; a student can never read
   *    another student's bus).
   */
  private async liveWardIds(user: AuthedUser, clientId: string, db: Db): Promise<string[]> {
    if (user.role === 'student') {
      const me = await db.query(
        `SELECT id FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
        [user.sub, clientId],
      );
      return me.rows[0] ? [user.sub] : [];
    }
    // parent (and any other role the caller is allowed through) — resolve wards.
    const u = await db.query(`SELECT phone FROM users WHERE id = $1`, [user.sub]);
    const phone = (u.rows[0]?.phone ?? '') as string;
    const r = await db.query(
      `SELECT s.id FROM students s
        WHERE s.client_id = $1 AND s.deleted_at IS NULL
          AND (s.parent_user_id = $3
               OR ($2 <> '' AND s.custom_fields->>'parent_phone' = $2))`,
      [clientId, phone, user.sub],
    );
    return r.rows.map((x) => x.id);
  }

  /**
   * GET /transport/live/me — the parent's own children's / the student's own
   * bus, live. For each ward: route, vehicle, driver, the driver's LATEST fix
   * (honest status), trip-active flag, route stops (+ ETA to next stop), and
   * the school's coordinates (nullable — no column until migration 0081).
   *
   * Honest status contract (never a fake location):
   *  - no assignment / no active trip / no fix → status 'no_signal', no lat/lng.
   *  - fix older than 120s → status 'stale' + lastFixAt, no lat/lng.
   *  - fix fresh → status 'active' + lat/lng/speed/heading.
   */
  async liveMe(user: AuthedUser, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    if (user.role !== 'parent' && user.role !== 'student') {
      throw new ForbiddenException({
        code: 'ROLE',
        message: 'Only a parent or student may read their own bus (live/me)',
      });
    }
    const clientId = await this.resolveClient(user, db);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const wards = await this.liveWardIds(user, clientId, db);
    if (!wards.length) {
      if (user.role === 'student') {
        return { data: null, meta: { available: false, reason: 'no-assignment' } };
      }
      return { data: [] };
    }

    const r = await db.query(
      `SELECT s.id AS student_id, s.full_name AS student_name,
              sta.route, sta.driver_id,
              d.name AS driver_name, d.mobile AS driver_mobile, d.vehicle,
              l.lat, l.lng, l.speed, l.heading, l.ts,
              EXTRACT(EPOCH FROM (now() - l.ts)) AS age_seconds,
              EXISTS (SELECT 1 FROM trips t
                       WHERE t.driver_id = sta.driver_id
                         AND t.client_id = s.client_id
                         AND t.status = 'active') AS trip_active,
              c.name AS school_name, c.lat AS school_lat, c.lng AS school_lng
         FROM students s
         LEFT JOIN student_transport_assignments sta
           ON sta.student_id = s.id AND sta.active = TRUE
         LEFT JOIN transport_drivers d ON d.id = sta.driver_id
         LEFT JOIN driver_locations l ON l.driver_id = d.id
         JOIN clients c ON c.id = s.client_id
        WHERE s.id = ANY($1::uuid[]) AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY s.full_name`,
      [wards, clientId],
    );

    const STALE_SECONDS = 120; // honest stale threshold
    const data = await Promise.all(
      r.rows.map(async (x: any) => {
        const assignment = x.route ?? null;
        const tripActive = !!x.trip_active;
        const age = x.age_seconds != null ? Number(x.age_seconds) : null;
        const fixAge = x.ts != null ? Math.max(0, age ?? 0) : null;

        let status: 'active' | 'stale' | 'no_signal' = 'no_signal';
        let lastFixAt: string | null = x.ts ?? null;
        if (assignment && tripActive && x.ts != null && fixAge !== null && fixAge <= STALE_SECONDS) {
          status = 'active';
        } else if (assignment && tripActive && x.ts != null && fixAge !== null && fixAge > STALE_SECONDS) {
          status = 'stale';
        }

        // ETA — only when route stops exist AND we have a fresh fix.
        let stops: any[] = [];
        let etaSeconds: number | null = null;
        if (assignment) {
          const sr = await db.query(
            `SELECT name, lat, lng FROM route_stops
              WHERE client_id = $1 AND route = $2
              ORDER BY stop_order`,
            [clientId, assignment],
          );
          stops = sr.rows;
          if (status === 'active') {
            etaSeconds = computeNextStopEtaSeconds(
              Number(x.lat),
              Number(x.lng),
              x.speed != null ? Number(x.speed) : null,
              sr.rows,
            );
          }
        }

        return {
          studentId: x.student_id,
          studentName: x.student_name,
          status,
          tripActive,
          route: assignment,
          vehicle: x.vehicle ?? null,
          driverId: x.driver_id ?? null,
          driverName: x.driver_name ?? null,
          driverMobile: x.driver_mobile ?? null,
          lastFixAt,
          fix: status === 'active'
            ? {
                lat: Number(x.lat),
                lng: Number(x.lng),
                speed: x.speed != null ? Number(x.speed) : null,
                heading: x.heading != null ? Number(x.heading) : null,
                recordedAt: x.ts ?? null,
                ageSeconds: fixAge,
              }
            : null,
          stops: stops.map((s: any) => ({ name: s.name, lat: s.lat, lng: s.lng })),
          etaSeconds,
          school: {
            name: x.school_name ?? null,
            lat: x.school_lat ?? null,
            lng: x.school_lng ?? null,
          },
        };
      }),
    );

    if (user.role === 'student') {
      return { data: data[0] ?? null, meta: { available: data[0]?.route != null, reason: data[0]?.route == null ? 'no-assignment' : undefined } };
    }
    return { data };
  }

  /**
   * GET /transport/live — the school authority's fleet overview: every ACTIVE
   * trip's last fix + driver + route + studentCount + staleness, campus-scoped.
   * super_admin / admin → every campus; super_principal → its user_campuses set;
   * school_admin / vice_principal → the token's single campus.
   */
  async live(user: AuthedUser, reqDb?: PoolClient) {
    const db: Db = reqDb ?? this.pool;
    // D-80 role set: school_admin / super_principal / admin / vice_principal
    // (+ super_admin bypass) — the SAME school-wide read gate as `locations`.
    this.assertTransportReader(user);

    const campuses = await resolveReadCampuses(db as Pool, user);
    if (!campuses.length) return { data: [] };

    const r = await db.query(
      `SELECT t.id AS trip_id, t.started_at, t.vehicle, t.route,
              d.id AS driver_id, d.name AS driver_name, d.mobile AS driver_mobile,
              l.lat, l.lng, l.speed, l.heading, l.ts,
              EXTRACT(EPOCH FROM (now() - l.ts)) AS age_seconds,
              (SELECT count(*) FROM student_transport_assignments sta
                WHERE sta.client_id = t.client_id
                  AND sta.active = TRUE
                  AND (sta.driver_id = t.driver_id
                       OR (t.driver_id IS NULL AND sta.route = t.route))) AS student_count
         FROM trips t
         JOIN transport_drivers d ON d.id = t.driver_id
         LEFT JOIN driver_locations l ON l.driver_id = t.driver_id
        WHERE t.status = 'active' AND t.client_id = ANY($1::uuid[])
        ORDER BY t.started_at DESC`,
      [campuses],
    );

    return {
      data: r.rows.map((x: any) => ({
        tripId: x.trip_id,
        tripStartedAt: x.started_at ?? null,
        driverId: x.driver_id,
        driverName: x.driver_name ?? null,
        driverMobile: x.driver_mobile ?? null,
        vehicle: x.vehicle ?? null,
        route: x.route ?? null,
        studentCount: Number(x.student_count ?? 0),
        stale: x.ts == null || (x.age_seconds != null && Number(x.age_seconds) > 120),
        lastFixAt: x.ts ?? null,
        lastFix: x.lat != null && x.lng != null
          ? {
              lat: Number(x.lat),
              lng: Number(x.lng),
              speed: x.speed != null ? Number(x.speed) : null,
              heading: x.heading != null ? Number(x.heading) : null,
              recordedAt: x.ts ?? null,
              ageSeconds: x.age_seconds != null ? Number(x.age_seconds) : null,
            }
          : null,
      })),
    };
  }

  /**
   * Idempotent retention prune: delete driver_locations (+ trip_locations)
   * rows older than `transport.location.retention_days` (platform setting,
   * default 7 — never hardcoded). Pure helper — takes the pool, no DI ripple.
   * Returns the number of rows pruned per table.
   */
  async pruneOldDriverLocations(reqDb?: PoolClient): Promise<{ driverLocations: number; tripLocations: number }> {
    const db: Db = reqDb ?? this.pool;
    const retentionDays = await platformSettingInt(db as Pool, 'transport.location.retention_days', 'days', 7);
    const cutoff = `now() - ($1::int * interval '1 day')`;

    const dl = await db.query(
      `DELETE FROM driver_locations WHERE ts < ${cutoff}`,
      [retentionDays],
    );
    const tl = await db.query(
      `DELETE FROM trip_locations WHERE ts < ${cutoff}`,
      [retentionDays],
    );
    return { driverLocations: dl.rowCount ?? 0, tripLocations: tl.rowCount ?? 0 };
  }
}
