import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-104 (security — the D-84/D-85/D-86/D-101 class, same module): `GET
 * /school/settings` carried `@RequireScope('client')` and nothing else, and
 * `SchoolDataService.schoolSettings()` applied no role gate at all, so EVERY
 * client-scoped token (student / parent / teacher / staff / coordinator /
 * driver) read the school's D8 parent+student channel toggles.
 *
 * What the payload is: the four P1-3 §20.8 / D8 switches (per school, ON by
 * default) — `parents.photo_upload`, `parents.correction`,
 * `students.photo_upload`, `students.correction`. Low sensitivity (booleans, no
 * PII / money / roster), but it is the school's configuration surface and it is
 * the identical bug shape as D-84…D-101 on this controller.
 *
 * Caller matrix (re-grep'd this run, NOT inherited): `schoolSettings` /
 * `school/settings` has ZERO call sites in `03_SOURCE_CODE/mobile/lib`,
 * `03_SOURCE_CODE/mobile/test` and `03_SOURCE_CODE/web/src`. No shipped screen
 * reads the toggles — the parent/student D8 enforcement is server-side in the
 * upload/correction paths (`clientSettingEnabled`), not read from this route by
 * a client. So the fix is a pure ROLE gate, not a projection: there is no
 * consumer whose screen could break (the run-186 over-block lesson does not
 * apply here because there is no consumer at all).
 *
 * Allow-list = the WRITE audience. The toggle is Principal-only to change
 * (`PATCH /school/settings` carries `@RequirePermission('settings.manage')`,
 * held by school_admin / super_principal / admin / super_admin — measured on
 * :5433 — and NOT by vice_principal / school_coordinator / teacher / staff).
 * Reading the toggles is the same settings screen, so the read uses the same
 * set (`SCHOOL_SETTINGS_ROLES` = the module's existing ADMIN_MANAGE_ROLES,
 * aliased, not a second copy — the D-92 drift class) and `super_admin` (Owner)
 * is admitted by the `isSuperAdmin()` bypass.
 */
describe('school D8 channel settings are not readable by every client-scoped role (D-104)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  let clientId = '';
  let foreignClientId = '';
  let vendorId = '';
  const tokens: Record<string, string> = {};
  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });

    // `vendors.vendor_code` / `clients.school_code` are varchar(24) — short tag.
    const tag = `D104${String(Date.now()).slice(-9)}`;
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [tag, `V ${tag}`],
    );
    vendorId = v.rows[0].id as string;
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-S`, 'D-104 Test School', vendorId],
    );
    clientId = c.rows[0].id as string;

    const admin = await seedUser('school_admin');

    // OUR campus: one channel explicitly OFF, so the read is proven to return
    // THIS school's real row (not a blanket "all true" default answer).
    await pool.query(
      `INSERT INTO settings (scope, scope_id, role_key, key, value, updated_by)
       VALUES ('client',$1,NULL,'parents.correction','{"enabled":false}'::jsonb,$2)`,
      [clientId, admin.userId],
    );

    // A SECOND school: its channel is OFF too. If the read leaked across
    // campuses, OUR answer would flip to false as well.
    const c2 = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-F`, 'D-104 Foreign School', vendorId],
    );
    foreignClientId = c2.rows[0].id as string;
    await pool.query(
      `INSERT INTO settings (scope, scope_id, role_key, key, value, updated_by)
       VALUES ('client',$1,NULL,'parents.photo_upload','{"enabled":false}'::jsonb,$2)`,
      [foreignClientId, admin.userId],
    );

    const sp = await seedUser('super_principal');
    // A super_principal resolves its campus SET from `user_campuses` (never
    // users.client_id) — without this row its set is EMPTY and the read answers
    // a default-true empty-not-leak instead of exercising the real query.
    await pool.query('INSERT INTO user_campuses (user_id, client_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [sp.userId, clientId]);

    for (const role of ['vice_principal', 'school_coordinator', 'teacher', 'staff', 'student', 'parent', 'driver', 'super_admin', 'admin']) {
      await seedUser(role);
    }
    tokens.school_admin = admin.token;
  });

  afterAll(async () => {
    // Cleanup FIRST, then close the app/pool (jest runs afterAll in DECLARATION
    // order). Every delete is scoped to THIS run's own uuids — a `name LIKE`
    // sweep would also match rows a previously failed run left behind and trip
    // their FK.
    // FK order: settings/user_campuses (→ users, clients) → user_roles → users →
    // clients → vendors.
    try {
      const mine = [clientId, foreignClientId].filter(Boolean);
      if (mine.length) {
        await pool.query('DELETE FROM settings WHERE scope_id = ANY($1::uuid[])', [mine]);
        await pool.query('DELETE FROM user_campuses WHERE client_id = ANY($1::uuid[])', [mine]);
        await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = ANY($1::uuid[]))', [mine]);
        await pool.query('DELETE FROM users WHERE client_id = ANY($1::uuid[])', [mine]);
        await pool.query('DELETE FROM clients WHERE id = ANY($1::uuid[])', [mine]);
      }
      if (vendorId) await pool.query('DELETE FROM vendors WHERE id = $1', [vendorId]);
    } finally {
      await app.close();
      await pool.end();
    }
  });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  async function seedUser(roleKey: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    // The REAL D-021 token shape: a school-provisioned login carries BOTH the
    // client claim AND the school's vendor claim (run-182 lesson — a gate keyed
    // on `user.vendor` would let it straight through).
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, owner_vendor_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, clientId, vendorId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const token = login.body?.accessToken as string | undefined;
    if (!token) throw new Error(`seedUser(${roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
    tokens[roleKey] = token;
    return { token, userId };
  }

  const get = (token: string, path: string) =>
    request(app.getHttpServer()).get(path).set('Authorization', `Bearer ${token}`);

  const EXPECTED = {
    parents: { photo_upload: true, correction: false },
    students: { photo_upload: true, correction: true },
  };

  it('CONTROLS: Principal and Super Principal keep the D8 toggle read, scoped to their OWN campus', async () => {
    for (const role of ['school_admin', 'super_principal']) {
      const res = await get(tokens[role], '/api/v1/school/settings');
      expect(res.status).toBe(200);
      // The row OUR campus stores (parents.correction = false) is what answers;
      // the FOREIGN campus row (parents.photo_upload = false) does not leak in.
      expect(res.body.data).toEqual(EXPECTED);
    }
  });

  it('CONTROL: the Owner (super_admin, outside the allow-list) still reads via the isSuperAdmin bypass', async () => {
    // `super_admin` is deliberately NOT in SCHOOL_SETTINGS_ROLES — it is admitted
    // by the bypass. Pin it so a change to that bypass cannot silently 403 the
    // Owner (the run-186 failure mode).
    const res = await get(tokens.super_admin, '/api/v1/school/settings');
    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
  });

  it('CONTROL: the platform admin (inside the allow-list, all-campus reader) keeps the read', async () => {
    // `admin` sits in ADMIN_MANAGE_ROLES and holds settings.manage, so it is a
    // legitimate reader; its campus set is ALL live campuses, so the payload is
    // the cross-campus aggregate, not EXPECTED. Pin only that it is not 403.
    const res = await get(tokens.admin, '/api/v1/school/settings');
    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
  });

  it('RED: teacher, staff, Vice Principal and Coordinator are refused (they hold no settings.manage)', async () => {
    for (const role of ['teacher', 'staff', 'vice_principal', 'school_coordinator']) {
      const res = await get(tokens[role], '/api/v1/school/settings');
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('NOT_AUTHORISED');
    }
  });

  it('RED: student, parent and driver are refused the school configuration surface', async () => {
    // Prove the denial holds for the real both-claim token shape before
    // asserting the refusal — a scope-only gate is satisfied by every one of
    // these tokens, which is exactly the defect.
    const claims = JSON.parse(Buffer.from(tokens.student.split('.')[1], 'base64url').toString());
    expect(claims.role).toBe('student');
    expect(claims.client).toBe(clientId);
    expect(claims.vendor).toBe(vendorId);

    for (const role of ['student', 'parent', 'driver']) {
      const res = await get(tokens[role], '/api/v1/school/settings');
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('NOT_AUTHORISED');
    }
  });

  it('CONTROL: anonymous is 401 (no id-oracle, no over-block of the authorized read)', async () => {
    expect((await request(app.getHttpServer()).get('/api/v1/school/settings')).status).toBe(401);
  });
});
