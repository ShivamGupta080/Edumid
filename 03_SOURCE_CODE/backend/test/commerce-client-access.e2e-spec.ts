import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-78 (security, the next instance of D-76's sweep): the commerce (client-scope)
 * routes carried `@RequireScope('client')` ONLY, so every client-scoped role —
 * student, parent, teacher, driver — could read the SCHOOL's operational
 * commercial surface and one of them could WRITE it:
 *
 *   GET  /api/v1/client/orders      — every print order of the school
 *   GET  /api/v1/client/quotes      — every quote of the school, incl. total_amount (pricing)
 *   GET  /api/v1/client/shipments   — every delivery of the school
 *   GET  /api/v1/forms              — the school's ID-card form definitions
 *   POST /api/v1/forms              — UPSERT the school's form definitions (a WRITE)
 *
 * The service header says the audience itself: "Client-scoped commerce reads for
 * SCHOOL roles (Principal)", and `saveForms`'s docstring says "The Principal owns
 * the ID-card form definitions".
 *
 * The allow-list is NOT copied from the finance module (D-77) — the CALLER MATRIX
 * decided it: `school_coordinator`'s app loads `/client/orders` and
 * `/client/shipments` (track-only screens), so coordinator keeps those two reads;
 * quotes (pricing) and forms (read AND the upsert write) are consumed only by the
 * Principal/Owner apps, so they stay on the Principal set. `vice_principal` has no
 * commerce caller at all and is excluded, as in D-77.
 */
describe('Commerce client-scope role gate (D-78)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  async function seedSchool(tag: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`${tag}-${Date.now()}`, `V ${tag}`],
    );
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-${Date.now()}`, 'D-78 Test School', v.rows[0].id],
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

  const get = (path: string, token: string) =>
    request(app.getHttpServer()).get(`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
  const saveForms = (token: string, settings: unknown) =>
    request(app.getHttpServer())
      .post('/api/v1/forms')
      .set('Authorization', `Bearer ${token}`)
      .send({ settings });

  // ---------- controls: the approved consumers keep working ----------

  it('school_admin (Principal) reads orders (control)', async () => {
    const clientId = await seedSchool('com1');
    const { token } = await seedUser(clientId, 'school_admin');
    const res = await get('/client/orders', token);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('school_coordinator still reads orders and shipments (control: track-only screens)', async () => {
    const clientId = await seedSchool('com2');
    const { token } = await seedUser(clientId, 'school_coordinator');
    const o = await get('/client/orders', token);
    expect(o.status).toBe(200);
    const s = await get('/client/shipments', token);
    expect(s.status).toBe(200);
  });

  it('school_admin reads quotes and forms, and can save the school form settings (control)', async () => {
    const clientId = await seedSchool('com3');
    const { token } = await seedUser(clientId, 'school_admin');
    expect((await get('/client/quotes', token)).status).toBe(200);
    expect((await get('/forms', token)).status).toBe(200);
    const res = await saveForms(token, { fields: [{ key: 'name', label: 'Name' }] });
    expect(res.status).toBe(201);
    const row = await pool.query(`SELECT settings FROM form_settings WHERE client_id = $1`, [clientId]);
    expect(row.rowCount).toBe(1);
    expect(row.rows[0].settings.fields[0].key).toBe('name');
  });

  // ---------- the exposure ----------

  it('a STUDENT token cannot read the school orders (403)', async () => {
    const clientId = await seedSchool('com4');
    const { token } = await seedUser(clientId, 'student');
    const res = await get('/client/orders', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a PARENT token cannot read the school orders (403)', async () => {
    const clientId = await seedSchool('com5');
    const { token } = await seedUser(clientId, 'parent');
    expect((await get('/client/orders', token)).status).toBe(403);
  });

  it('a TEACHER token cannot read the school shipments (403)', async () => {
    const clientId = await seedSchool('com6');
    const { token } = await seedUser(clientId, 'teacher');
    const res = await get('/client/shipments', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a STUDENT token cannot read the school quotes (403 — pricing)', async () => {
    const clientId = await seedSchool('com7');
    const { token } = await seedUser(clientId, 'student');
    expect((await get('/client/quotes', token)).status).toBe(403);
  });

  it('a school_coordinator cannot read the school quotes (403 — track-only role, no pricing screen)', async () => {
    const clientId = await seedSchool('com8');
    const { token } = await seedUser(clientId, 'school_coordinator');
    const res = await get('/client/quotes', token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a TEACHER token cannot read the school form definitions (403)', async () => {
    const clientId = await seedSchool('com9');
    const { token } = await seedUser(clientId, 'teacher');
    expect((await get('/forms', token)).status).toBe(403);
  });

  it('a TEACHER token cannot WRITE the school form settings, and no row appears (403)', async () => {
    const clientId = await seedSchool('comA');
    const { token } = await seedUser(clientId, 'teacher');
    const res = await saveForms(token, { hijacked: true });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
    const row = await pool.query(`SELECT 1 FROM form_settings WHERE client_id = $1`, [clientId]);
    expect(row.rowCount).toBe(0);
  });

  it('a STUDENT token cannot WRITE the school form settings (403)', async () => {
    const clientId = await seedSchool('comB');
    const { token } = await seedUser(clientId, 'student');
    expect((await saveForms(token, { hijacked: true })).status).toBe(403);
  });

  it('anon → 401 on the commerce reads and the forms write', async () => {
    expect((await request(app.getHttpServer()).get('/api/v1/client/orders')).status).toBe(401);
    expect((await request(app.getHttpServer()).get('/api/v1/forms')).status).toBe(401);
    expect((await request(app.getHttpServer()).post('/api/v1/forms').send({ settings: { a: 1 } })).status).toBe(401);
  });
});
