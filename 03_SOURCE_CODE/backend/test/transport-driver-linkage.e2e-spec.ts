import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * Transport driver linkage (NEXT_SCOPE_PACKAGE §5, owner-ruled backend build).
 *
 * The owner ruling AUTHORIZES the backend half: a users account (role=driver) linked to a
 * transport_drivers row (migration 0031) so report() server-resolves the caller's OWN driver —
 * a driver can never post a fix for, or overwrite, another driver's row. A school admin can bind
 * route/vehicle on a driver in their OWN school (C22 — no cross-campus). All driver actions audited.
 *
 * The driver MOBILE app and LIVE GPS tracking stay EXCLUDED (no Flutter change, B3/C75 privacy
 * unapproved) — this spec is backend-only.
 *
 *   POST /transport/locations — driver token: server-resolves own driver_id (body driverId ignored
 *                               if absent, 403 if it mismatches own). School-admin token: client path.
 *   PATCH /transport/drivers/:id — school admin binds route/vehicle (school-scoped).
 */
describe('Transport driver linkage (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
    // TEST HYGIENE: fixed test-driver ids + the driver-scoped unique partial index
    // idx_trips_one_active (ONE active trip per driver, client-agnostic) mean a prior run's
    // left-over active trip would block startTrip (unique violation) on the next run. End any
    // stale active trip on the fixed synthetic drivers so each run starts clean (idempotent).
    await pool.query(
      `UPDATE trips SET status='ended', ended_at=now(), end_reason='admin'
        WHERE status='active' AND driver_id IN ('tld1','tld6','tld9','tld10','tld11','tld12',
              'tld13','tld14','tld15','tld16','tld17','tld18')`,
    );
    // C75 kill switch (owner ruling): live location is OFF by default (server
    // setting live_location.enabled=false). This spec exercises the ENABLED
    // path (post-approval), so seed the platform setting ON (idempotent).
    await pool.query(
      `INSERT INTO settings (scope, scope_id, role_key, key, value, updated_by)
       SELECT 'platform', NULL, NULL, 'live_location.enabled', '{"enabled":true}', NULL
       WHERE NOT EXISTS (SELECT 1 FROM settings
         WHERE scope='platform' AND scope_id IS NULL AND role_key IS NULL AND key='live_location.enabled')`,
    );
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  async function seedSchool(schoolCode: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [schoolCode, `V ${schoolCode}`],
    );
    const vendorId = v.rows[0].id;
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id, name`,
      [`${schoolCode}-${Date.now()}`, 'Test School', vendorId],
    );
    return { clientId: c.rows[0].id as string, clientName: c.rows[0].name as string };
  }

  async function seedSchoolUser(clientId: string, roleKey: string, fixedId?: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (id, email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES (COALESCE($5, gen_random_uuid()), $1,$2,$3,$4,'active',TRUE,TRUE,$6) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, fixedId ?? null, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId };
  }

  /** Seed a transport_drivers row optionally linked to a user (migration 0031 user_id). */
  async function seedDriver(clientId: string, id: string, name: string, userId?: string) {
    await pool.query(
      `INSERT INTO transport_drivers (id, client_id, name, driver_code, mobile, vehicle, route, status, gps_enabled, user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'Active',TRUE,$8)
       ON CONFLICT (id) DO UPDATE SET
         client_id = EXCLUDED.client_id, user_id = EXCLUDED.user_id, name = EXCLUDED.name,
         driver_code = EXCLUDED.driver_code, mobile = EXCLUDED.mobile, vehicle = EXCLUDED.vehicle,
         route = EXCLUDED.route`,
      [id, clientId, name, `DRV-${id.toUpperCase()}`, '+91 90000 00000', 'UP-16-B-9999', 'r1', userId ?? null],
    );
  }

  async function driverRow(id: string) {
    const r = await pool.query('SELECT id, route, vehicle, user_id, client_id FROM transport_drivers WHERE id = $1', [id]);
    return r.rows[0];
  }

  /** Safeguard 1+2: record explicit consent (v1) and open the driver's ONE active trip. */
  async function consentAndStart(token: string) {
    const consent = await request(app.getHttpServer())
      .post('/api/v1/transport/consent').set('Authorization', `Bearer ${token}`)
      .send({ given: true, noticeVersion: 'v1' });
    expect(consent.status).toBe(200);
    const start = await request(app.getHttpServer())
      .post('/api/v1/transport/trips/start').set('Authorization', `Bearer ${token}`)
      .send({});
    expect(start.status).toBe(200);
    return start.body.data as { id: string; status: string };
  }

  it('driver posts a fix for its OWN row (server-resolved, no body driverId needed)', async () => {
    const school = await seedSchool('TL-A');
    const { token, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld1', 'Driver One');
    // link the driver login to the registry row (server resolves own driver via user_id)
    await pool.query(`UPDATE transport_drivers SET user_id=$1 WHERE id='tld1'`, [userId]);

    // Safeguard 1+2: location is shared ONLY between Start and End — open a trip first.
    const trip = await consentAndStart(token);

    const res = await request(app.getHttpServer())
      .post('/api/v1/transport/locations').set('Authorization', `Bearer ${token}`)
      .send({ lat: 28.5355, lng: 77.3910, speed: 8.3, heading: 45 });
    expect(res.status).toBe(200);
    expect(res.body.data.driver_id).toBe('tld1');
    const row = await driverRow('tld1');
    expect(row.user_id).toBe(userId);
    // The raw point is appended to the ACTIVE trip (safeguard 5 summary) and counted.
    const loc = await pool.query(`SELECT COUNT(*)::int AS n FROM trip_locations WHERE trip_id=$1 AND driver_id='tld1'`, [trip.id]);
    expect(loc.rows[0].n).toBe(1);
    const tr = await pool.query(`SELECT points_count FROM trips WHERE id=$1`, [trip.id]);
    expect(tr.rows[0].points_count).toBe(1);
  });

  it('driver fix WITHOUT an active trip is rejected (409 NO_ACTIVE_TRIP, safeguard 2)', async () => {
    const school = await seedSchool('TL-NOTRIP');
    const { token, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld9', 'Driver NoTrip');
    await pool.query(`UPDATE transport_drivers SET user_id=$1 WHERE id='tld9'`, [userId]);
    // Consent alone does NOT open a trip; a fix before Start must be refused.
    await request(app.getHttpServer())
      .post('/api/v1/transport/consent').set('Authorization', `Bearer ${token}`)
      .send({ given: true, noticeVersion: 'v1' }).expect(200);

    const res = await request(app.getHttpServer())
      .post('/api/v1/transport/locations').set('Authorization', `Bearer ${token}`)
      .send({ lat: 28.5, lng: 77.4 });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('NO_ACTIVE_TRIP');
  });

  it('location STOPS when the trip ends (fix after endTrip -> 409, safeguard 2)', async () => {
    const school = await seedSchool('TL-END');
    const { token, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld10', 'Driver End');
    await pool.query(`UPDATE transport_drivers SET user_id=$1 WHERE id='tld10'`, [userId]);
    const trip = await consentAndStart(token);
    await request(app.getHttpServer())
      .post(`/api/v1/transport/trips/${trip.id}/end`).set('Authorization', `Bearer ${token}`)
      .send({ reason: 'driver' }).expect(200);

    const res = await request(app.getHttpServer())
      .post('/api/v1/transport/locations').set('Authorization', `Bearer ${token}`)
      .send({ lat: 28.5, lng: 77.4 });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('NO_ACTIVE_TRIP');
  });

  it('startTrip REQUIRES current-version consent (never consented -> 403 CONSENT_REQUIRED)', async () => {
    const school = await seedSchool('TL-NOC');
    const { token, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld11', 'Driver NoConsent');
    await pool.query(`UPDATE transport_drivers SET user_id=$1 WHERE id='tld11'`, [userId]);

    const res = await request(app.getHttpServer())
      .post('/api/v1/transport/trips/start').set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CONSENT_REQUIRED');
  });

  it('startTrip after consent WITHDRAWAL is refused (403 CONSENT_REQUIRED)', async () => {
    const school = await seedSchool('TL-WD');
    const { token, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld12', 'Driver Withdraw');
    await pool.query(`UPDATE transport_drivers SET user_id=$1 WHERE id='tld12'`, [userId]);
    const trip = await consentAndStart(token);
    // Withdraw consent -> ends the active trip and blocks any new trip.
    await request(app.getHttpServer())
      .post('/api/v1/transport/consent').set('Authorization', `Bearer ${token}`)
      .send({ given: false, noticeVersion: 'v1' }).expect(200);
    const ended = await pool.query(`SELECT status FROM trips WHERE id=$1`, [trip.id]);
    expect(ended.rows[0].status).toBe('ended');

    const res = await request(app.getHttpServer())
      .post('/api/v1/transport/trips/start').set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CONSENT_REQUIRED');
  });

  it('driver CANNOT spoof another driver row (mismatched body driverId -> 403)', async () => {
    const school = await seedSchool('TL-B');
    const { token, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld2', 'Driver Two');
    await seedDriver(school.clientId, 'tld3', 'Driver Three');
    await pool.query(`UPDATE transport_drivers SET user_id=$1 WHERE id='tld2'`, [userId]);
    // clear any stale fix from a prior run (the DB persists between runs)
    await pool.query(`DELETE FROM driver_locations WHERE driver_id='tld3'`);

    const res = await request(app.getHttpServer())
      .post('/api/v1/transport/locations').set('Authorization', `Bearer ${token}`)
      .send({ driverId: 'tld3', lat: 28.5, lng: 77.4 });
    expect(res.status).toBe(403);
    // tld3 must NOT have received a fix
    const other = await pool.query(`SELECT lat FROM driver_locations WHERE driver_id='tld3'`);
    expect(other.rows.length).toBe(0);
  });

  it('a driver with no linked registry row is rejected (403, not a spoofable path)', async () => {
    const school = await seedSchool('TL-C');
    const { token } = await seedSchoolUser(school.clientId, 'driver');
    // no transport_drivers row linked to this user
    const res = await request(app.getHttpServer())
      .post('/api/v1/transport/locations').set('Authorization', `Bearer ${token}`)
      .send({ lat: 28.5, lng: 77.4 });
    expect(res.status).toBe(403);
  });

  it('a school admin can PATCH bind route/vehicle on a driver in its OWN school', async () => {
    const school = await seedSchool('TL-D');
    const { token } = await seedSchoolUser(school.clientId, 'school_admin');
    await seedDriver(school.clientId, 'tld4', 'Driver Four');
    const res = await request(app.getHttpServer())
      .patch('/api/v1/transport/drivers/tld4').set('Authorization', `Bearer ${token}`)
      .send({ route: 'r2', vehicle: 'UP-16-C-1234' });
    expect(res.status).toBe(200);
    const row = await driverRow('tld4');
    expect(row.route).toBe('r2');
    expect(row.vehicle).toBe('UP-16-C-1234');
    // audited
    const audit = await pool.query(
      `SELECT action FROM audit_events WHERE target='transport_drivers:tld4' ORDER BY id DESC LIMIT 1`);
    expect(audit.rows[0]?.action).toBe('transport.driver.bind');
  });

  it('a school admin CANNOT bind another school\'s driver (isolation, 404)', async () => {
    const a = await seedSchool('TL-E');
    const b = await seedSchool('TL-F');
    const { token } = await seedSchoolUser(b.clientId, 'school_admin'); // school B
    await seedDriver(a.clientId, 'tld5', 'Driver Five');                // school A's driver
    const res = await request(app.getHttpServer())
      .patch('/api/v1/transport/drivers/tld5').set('Authorization', `Bearer ${token}`)
      .send({ route: 'r9' });
    expect(res.status).toBe(404);
  });

  it('a driver fix report is audited', async () => {
    const school = await seedSchool('TL-G');
    const { token, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld6', 'Driver Six');
    await pool.query(`UPDATE transport_drivers SET user_id=$1 WHERE id='tld6'`, [userId]);
    await consentAndStart(token); // a fix is only reachable inside an active trip
    await request(app.getHttpServer())
      .post('/api/v1/transport/locations').set('Authorization', `Bearer ${token}`)
      .send({ lat: 28.5, lng: 77.4 });
    const audit = await pool.query(
      `SELECT action FROM audit_events WHERE target='transport_drivers:tld6' ORDER BY id DESC LIMIT 1`);
    expect(audit.rows[0]?.action).toBe('transport.fix.report');
  });

  it('GET /transport/driver/me returns the driver\'s OWN row (route/vehicle/status + fix)', async () => {
    const school = await seedSchool('TL-H');
    const { token, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld7', 'Driver Seven');
    await pool.query(`UPDATE transport_drivers SET user_id=$1 WHERE id='tld7'`, [userId]);
    // a prior fix so the joined latest-fix fields are populated
    await pool.query(`DELETE FROM driver_locations WHERE driver_id='tld7'`);
    await pool.query(
      `INSERT INTO driver_locations (driver_id, client_id, lat, lng, speed, heading, ts)
       VALUES ('tld7',$1,28.5,77.4,7.2,30,now()) ON CONFLICT (driver_id) DO UPDATE SET lat=EXCLUDED.lat`,
      [school.clientId],
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/transport/driver/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe('tld7');
    expect(res.body.data.route).toBe('r1');
    expect(res.body.data.vehicle).toBe('UP-16-B-9999');
    expect(res.body.data.status).toBe('Active');
    expect(res.body.data.lat).toBe(28.5);
    expect(res.body.data.stale).toBe(false);
  });

  it('GET /transport/driver/me rejects a driver with no linked registry row (403 DRIVER_NOT_LINKED)', async () => {
    const school = await seedSchool('TL-I');
    const { token } = await seedSchoolUser(school.clientId, 'driver');
    // no transport_drivers row linked to this user
    const res = await request(app.getHttpServer())
      .get('/api/v1/transport/driver/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.code ?? res.body.message).toContain('DRIVER_NOT_LINKED');
  });

  it('GET /transport/driver/me rejects a NON-driver (no transport.driver.view_own, 403)', async () => {
    const school = await seedSchool('TL-J');
    const { token } = await seedSchoolUser(school.clientId, 'school_admin');
    await seedDriver(school.clientId, 'tld8', 'Driver Eight');
    const res = await request(app.getHttpServer())
      .get('/api/v1/transport/driver/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  // ── driver↔user binding (PATCH /transport/drivers/:id { userId }) ────────────────
  // 2026-12-21: transport_drivers.user_id had NO write path, so a real driver login was
  // 403 DRIVER_NOT_LINKED on driver/me, consent and trips/start. This is the end-to-end proof.

  it('a school admin BINDS a driver-role user → the driver login works end-to-end', async () => {
    const school = await seedSchool('TL-K');
    const { token: adminToken } = await seedSchoolUser(school.clientId, 'school_admin');
    const { token: driverToken, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld13', 'Driver Thirteen'); // no user_id yet
    expect((await driverRow('tld13')).user_id).toBeNull();

    // BEFORE the bind: the driver login is honest-blocked.
    const before = await request(app.getHttpServer())
      .get('/api/v1/transport/driver/me').set('Authorization', `Bearer ${driverToken}`);
    expect(before.status).toBe(403);
    expect(before.body.code).toBe('DRIVER_NOT_LINKED');

    const bind = await request(app.getHttpServer())
      .patch('/api/v1/transport/drivers/tld13').set('Authorization', `Bearer ${adminToken}`)
      .send({ userId, vehicle: 'UP-16-K-0001' });
    expect(bind.status).toBe(200);
    expect(bind.body.data.user_id).toBe(userId);
    expect((await driverRow('tld13')).user_id).toBe(userId);
    // audited, with the linked user in meta
    const audit = await pool.query(
      `SELECT action, meta FROM audit_events WHERE target='transport_drivers:tld13' ORDER BY id DESC LIMIT 1`);
    expect(audit.rows[0]?.action).toBe('transport.driver.bind');
    expect(audit.rows[0]?.meta?.userId).toBe(userId);

    // AFTER the bind the SAME driver token is unblocked: driver/me + consent + trip start.
    const me = await request(app.getHttpServer())
      .get('/api/v1/transport/driver/me').set('Authorization', `Bearer ${driverToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.id).toBe('tld13');
    expect(me.body.data.user_id).toBe(userId);
    const trip = await consentAndStart(driverToken);
    expect(trip.status).toBe('active');
  });

  it('bind REJECTS a same-school user WITHOUT the driver role (400 DRIVER_USER_INVALID)', async () => {
    const school = await seedSchool('TL-L');
    const { token } = await seedSchoolUser(school.clientId, 'school_admin');
    const { userId } = await seedSchoolUser(school.clientId, 'teacher');
    await seedDriver(school.clientId, 'tld14', 'Driver Fourteen');
    const res = await request(app.getHttpServer())
      .patch('/api/v1/transport/drivers/tld14').set('Authorization', `Bearer ${token}`)
      .send({ userId });
    expect([400, 403]).toContain(res.status);
    expect(res.body.code).toBe('DRIVER_USER_INVALID');
    expect((await driverRow('tld14')).user_id).toBeNull();
  });

  it("bind REJECTS another school's driver user (403 DRIVER_USER_INVALID, C22)", async () => {
    const a = await seedSchool('TL-M');
    const b = await seedSchool('TL-N');
    const { token } = await seedSchoolUser(a.clientId, 'school_admin');
    const { userId } = await seedSchoolUser(b.clientId, 'driver'); // a DIFFERENT school's login
    await seedDriver(a.clientId, 'tld15', 'Driver Fifteen');
    const res = await request(app.getHttpServer())
      .patch('/api/v1/transport/drivers/tld15').set('Authorization', `Bearer ${token}`)
      .send({ userId });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('DRIVER_USER_INVALID');
    expect((await driverRow('tld15')).user_id).toBeNull();
  });

  it('PATCH { userId: null } UNLINKS the login (user_id NULL → driver/me 403 again)', async () => {
    const school = await seedSchool('TL-O');
    const { token: adminToken } = await seedSchoolUser(school.clientId, 'school_admin');
    const { token: driverToken, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld16', 'Driver Sixteen', userId);
    expect((await driverRow('tld16')).user_id).toBe(userId);

    const res = await request(app.getHttpServer())
      .patch('/api/v1/transport/drivers/tld16').set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: null });
    expect(res.status).toBe(200);
    expect(res.body.data.user_id).toBeNull();
    expect((await driverRow('tld16')).user_id).toBeNull();

    const me = await request(app.getHttpServer())
      .get('/api/v1/transport/driver/me').set('Authorization', `Bearer ${driverToken}`);
    expect(me.status).toBe(403);
    expect(me.body.code).toBe('DRIVER_NOT_LINKED');
  });

  it('a route/vehicle-only PATCH leaves the existing user_id link untouched', async () => {
    const school = await seedSchool('TL-R');
    const { token: adminToken } = await seedSchoolUser(school.clientId, 'school_admin');
    const { userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld19', 'Driver Nineteen', userId);
    const res = await request(app.getHttpServer())
      .patch('/api/v1/transport/drivers/tld19').set('Authorization', `Bearer ${adminToken}`)
      .send({ route: 'r7' });
    expect(res.status).toBe(200);
    expect(res.body.data.user_id).toBe(userId);
    expect((await driverRow('tld19')).user_id).toBe(userId);
  });

  // ── C75 kill switch (live_location.enabled) ─────────────────────────────────────
  it('C75 kill switch: OFF → 403 LIVE_LOCATION_DISABLED, ON → 200 (no fix written while OFF)', async () => {
    const school = await seedSchool('TL-P');
    const { token, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld17', 'Driver Seventeen', userId);
    await pool.query(`DELETE FROM driver_locations WHERE driver_id='tld17'`);
    await consentAndStart(token); // a fix is only reachable inside an active trip

    const setSwitch = async (on: boolean) => {
      const v = JSON.stringify({ enabled: on });
      const up = await pool.query(
        `UPDATE settings SET value = $1::jsonb, updated_at = now()
          WHERE scope='platform' AND scope_id IS NULL AND role_key IS NULL AND key='live_location.enabled'`,
        [v],
      );
      if (up.rowCount === 0) {
        await pool.query(
          `INSERT INTO settings (scope, scope_id, role_key, key, value, updated_by)
           VALUES ('platform', NULL, NULL, 'live_location.enabled', $1::jsonb, NULL)`, [v]);
      }
    };

    await setSwitch(false);
    const off = await request(app.getHttpServer())
      .post('/api/v1/transport/locations').set('Authorization', `Bearer ${token}`)
      .send({ lat: 28.5355, lng: 77.3910 });
    expect(off.status).toBe(403);
    expect(off.body.code).toBe('LIVE_LOCATION_DISABLED');
    const none = await pool.query(`SELECT COUNT(*)::int AS n FROM driver_locations WHERE driver_id='tld17'`);
    expect(none.rows[0].n).toBe(0);

    await setSwitch(true);
    const on = await request(app.getHttpServer())
      .post('/api/v1/transport/locations').set('Authorization', `Bearer ${token}`)
      .send({ lat: 28.5355, lng: 77.3910 });
    expect(on.status).toBe(200);
    expect(on.body.data.driver_id).toBe('tld17');
  });

  // ── driver/me trip fields (orphan-trip recovery) ────────────────────────────────
  it('driver/me exposes activeTripId / activeTripStartedAt / lastFixAt (null → set → null after end)', async () => {
    const school = await seedSchool('TL-Q');
    const { token, userId } = await seedSchoolUser(school.clientId, 'driver');
    await seedDriver(school.clientId, 'tld18', 'Driver Eighteen', userId);
    await pool.query(`DELETE FROM driver_locations WHERE driver_id='tld18'`);

    const me0 = await request(app.getHttpServer())
      .get('/api/v1/transport/driver/me').set('Authorization', `Bearer ${token}`);
    expect(me0.status).toBe(200);
    expect(me0.body.data.activeTripId).toBeNull();
    expect(me0.body.data.activeTripStartedAt).toBeNull();
    expect(me0.body.data.lastFixAt).toBeNull();
    // pre-existing fields still there
    expect(me0.body.data.id).toBe('tld18');
    expect(typeof me0.body.data.stale).toBe('boolean');

    const trip = await consentAndStart(token);
    await request(app.getHttpServer())
      .post('/api/v1/transport/locations').set('Authorization', `Bearer ${token}`)
      .send({ lat: 28.6, lng: 77.5 }).expect(200);

    const me1 = await request(app.getHttpServer())
      .get('/api/v1/transport/driver/me').set('Authorization', `Bearer ${token}`);
    expect(me1.body.data.activeTripId).toBe(trip.id);
    expect(me1.body.data.activeTripStartedAt).toBeTruthy();
    expect(me1.body.data.lastFixAt).toBeTruthy();

    await request(app.getHttpServer())
      .post(`/api/v1/transport/trips/${trip.id}/end`).set('Authorization', `Bearer ${token}`)
      .send({ reason: 'driver' }).expect(200);

    const me2 = await request(app.getHttpServer())
      .get('/api/v1/transport/driver/me').set('Authorization', `Bearer ${token}`);
    expect(me2.body.data.activeTripId).toBeNull();
    expect(me2.body.data.activeTripStartedAt).toBeNull();
    expect(me2.body.data.lastFixAt).toBeTruthy(); // the last fix survives the trip end
  });
});
