import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-80 (security): the transport module's two school-wide READS were gated by
 * `@RequireScope('client')` ONLY. Every client-scoped role — student, parent,
 * teacher, staff, coordinator, driver — carries a `client` claim, so any of them
 * could read
 *   GET /api/transport/drivers    — the school's whole driver registry
 *                                   (name, driver_code, mobile, vehicle, route,
 *                                    license, status, gps_enabled, user_id)
 *   GET /api/transport/locations  — the same registry joined with every GPS fix
 * with a 200. `assertTransportAdmin` (bind/assign) and `assertTransportLocation`
 * (report) exist and work in the SAME service; the two READ methods never
 * consulted `user.role`.
 *
 * The allow-list comes from the CALLER MATRIX, not from a guess:
 *   - mobile `lib/school/school_app.dart` (used by BOTH the Principal and the
 *     Vice Principal app) reads `transportDrivers()`
 *   - mobile `lib/principal/principal_app.dart` + `lib/owner/owner_screens.dart`
 *     read the driver registry, and `principal_live_tracking.dart` +
 *     `owner_screens.dart` read `transportLocations()`
 *   - the driver app HONEST-BLOCKS both (own row comes from
 *     GET /transport/driver/me); the parent bus read is a SEPARATE own-child
 *     route (GET /parent/transport) and the staff route checklist is
 *     GET /staff/bus-manifest/:routeId — neither uses these two.
 * So both reads are school-authority surfaces.
 */
describe('Transport school-wide reads role gate (D-80)', () => {
  let app: INestApplication;
  let pool: Pool;
  /** The platform C75 row's value BEFORE this spec ran, restored in afterAll. */
  let priorSetting: any = undefined;
  const password = 'Str0ngPass!23';

  const setLiveLocation = (on: boolean) =>
    pool.query(
      `UPDATE settings SET value=$1
        WHERE scope='platform' AND scope_id IS NULL AND role_key IS NULL AND key='live_location.enabled'`,
      [JSON.stringify({ enabled: on })],
    );

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    // C75 kill switch is OFF by default. `GET /transport/locations` refuses with
    // LIVE_LOCATION_DISABLED while OFF, so the ENABLED path must be seeded or the
    // leak cannot be observed at all (skill rule: a kill-switch'd endpoint's spec
    // opts in). Idempotent, and the prior value is captured for afterAll.
    const prior = await pool.query(
      `SELECT value FROM settings
        WHERE scope='platform' AND scope_id IS NULL AND role_key IS NULL AND key='live_location.enabled'`,
    );
    priorSetting = prior.rows[0]?.value;
    if (prior.rows[0]) await setLiveLocation(true);
    else
      await pool.query(
        `INSERT INTO settings (scope, scope_id, role_key, key, value, updated_by)
         VALUES ('platform', NULL, NULL, 'live_location.enabled', '{"enabled":true}', NULL)`,
      );
  });
  afterAll(async () => {
    // Restore the pre-run C75 state so the shared dev DB is left exactly as found.
    if (priorSetting !== undefined)
      await pool.query(
        `UPDATE settings SET value=$1
          WHERE scope='platform' AND scope_id IS NULL AND role_key IS NULL AND key='live_location.enabled'`,
        [priorSetting],
      );
    else
      await pool.query(
        `DELETE FROM settings
          WHERE scope='platform' AND scope_id IS NULL AND role_key IS NULL AND key='live_location.enabled'`,
      );
    await app.close();
    await pool.end();
  });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  /** A unique vendor + school (the `clients.school_code` partial UNIQUE index is live-only). */
  async function seedSchool(tag: string) {
    // vendor_code / school_code are varchar(24) — keep the per-run stamp short.
    const stamp = `${tag}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [stamp, `V ${tag}`],
    );
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [stamp, 'D-80 Test School', v.rows[0].id],
    );
    return c.rows[0].id as string;
  }

  async function seedUser(clientId: string, roleKey: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const token = login.body?.accessToken as string | undefined;
    if (!token) throw new Error(`seedUser(${roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
    return { token, userId };
  }

  /** transport_drivers.id is TEXT — one unique id per test so nothing collides on the shared dev DB. */
  async function seedDriver(clientId: string, id: string, name: string) {
    await pool.query(
      `INSERT INTO transport_drivers (id, client_id, name, driver_code, mobile, vehicle, route, license, status, gps_enabled)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Active',TRUE)
       ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, name = EXCLUDED.name`,
      [id, clientId, name, `D80-${id}`, '+91 90000 00080', 'UP-16-D-0080', 'd80-route', 'DL-D80-0001'],
    );
  }

  const get = (path: string, token?: string) => {
    const r = request(app.getHttpServer()).get(path);
    return token ? r.set('Authorization', `Bearer ${token}`) : r;
  };

  // ---- controls: the gate must NOT over-block the approved callers ----

  it('school_admin (Principal) still reads the driver registry (control)', async () => {
    const clientId = await seedSchool('d80a');
    await seedDriver(clientId, 'd80drv_a', 'Driver A');
    const { token } = await seedUser(clientId, 'school_admin');
    const res = await get('/api/v1/transport/drivers', token);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0].driver_code).toBe('D80-d80drv_a');
  });

  it('vice_principal still reads the driver registry (control — SchoolApp dashboard caller)', async () => {
    const clientId = await seedSchool('d80b');
    await seedDriver(clientId, 'd80drv_b', 'Driver B');
    const { token } = await seedUser(clientId, 'vice_principal');
    const res = await get('/api/v1/transport/drivers', token);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('school_admin still reads the GPS map (control)', async () => {
    const clientId = await seedSchool('d80c');
    await seedDriver(clientId, 'd80drv_c', 'Driver C');
    const { token } = await seedUser(clientId, 'school_admin');
    const res = await get('/api/v1/transport/locations', token);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('super_admin (platform oversight) still reads both (control)', async () => {
    const clientId = await seedSchool('d80d');
    const { token } = await seedUser(clientId, 'super_admin');
    expect((await get('/api/v1/transport/drivers', token)).status).toBe(200);
    expect((await get('/api/v1/transport/locations', token)).status).toBe(200);
  });

  // ---- the defect: non-authority client-scoped roles must be refused ----

  it('a STUDENT token cannot read the school driver registry (403)', async () => {
    const clientId = await seedSchool('d80e');
    await seedDriver(clientId, 'd80drv_e', 'Driver E');
    const { token } = await seedUser(clientId, 'student');
    const res = await get('/api/v1/transport/drivers', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a PARENT token cannot read the school driver registry (403)', async () => {
    const clientId = await seedSchool('d80f');
    await seedDriver(clientId, 'd80drv_f', 'Driver F');
    const { token } = await seedUser(clientId, 'parent');
    const res = await get('/api/v1/transport/drivers', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a TEACHER token cannot read the school driver registry (403)', async () => {
    const clientId = await seedSchool('d80g');
    await seedDriver(clientId, 'd80drv_g', 'Driver G');
    const { token } = await seedUser(clientId, 'teacher');
    const res = await get('/api/v1/transport/drivers', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a DRIVER token cannot read OTHER drivers from the registry (403 — own row is /transport/driver/me)', async () => {
    const clientId = await seedSchool('d80h');
    await seedDriver(clientId, 'd80drv_h', 'Driver H');
    const { token } = await seedUser(clientId, 'driver');
    const res = await get('/api/v1/transport/drivers', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a STUDENT token cannot read the GPS map (403)', async () => {
    const clientId = await seedSchool('d80i');
    await seedDriver(clientId, 'd80drv_i', 'Driver I');
    const { token } = await seedUser(clientId, 'student');
    const res = await get('/api/v1/transport/locations', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a PARENT token cannot read the GPS map (403)', async () => {
    const clientId = await seedSchool('d80j');
    await seedDriver(clientId, 'd80drv_j', 'Driver J');
    const { token } = await seedUser(clientId, 'parent');
    const res = await get('/api/v1/transport/locations', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a TEACHER token cannot read the GPS map (403)', async () => {
    const clientId = await seedSchool('d80k');
    await seedDriver(clientId, 'd80drv_k', 'Driver K');
    const { token } = await seedUser(clientId, 'teacher');
    const res = await get('/api/v1/transport/locations', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('the role gate OUTRANKS the C75 kill switch (no feature-state oracle: NOT_AUTHORISED, not LIVE_LOCATION_DISABLED)', async () => {
    const clientId = await seedSchool('d80l');
    await seedDriver(clientId, 'd80drv_l', 'Driver L');
    const { token } = await seedUser(clientId, 'student');
    await setLiveLocation(false);
    try {
      const res = await get('/api/v1/transport/locations', token);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('NOT_AUTHORISED');
    } finally {
      await setLiveLocation(true);
    }
  });

  it('vice_principal still reads the GPS map (control — SchoolApp → TransportScreen → LiveTrackingScreen)', async () => {
    const clientId = await seedSchool('d80m');
    await seedDriver(clientId, 'd80drv_m', 'Driver M');
    const { token } = await seedUser(clientId, 'vice_principal');
    const res = await get('/api/v1/transport/locations', token);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('a SCHOOL_COORDINATOR token cannot read the school driver registry (403)', async () => {
    const clientId = await seedSchool('d80n');
    await seedDriver(clientId, 'd80drv_n', 'Driver N');
    const { token } = await seedUser(clientId, 'school_coordinator');
    const res = await get('/api/v1/transport/drivers', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('anon → 401 on both routes', async () => {
    expect((await get('/api/v1/transport/drivers')).status).toBe(401);
    expect((await get('/api/v1/transport/locations')).status).toBe(401);
  });
});
