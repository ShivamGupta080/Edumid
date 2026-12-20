import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-77 (security): the commercial (client) finance routes carried
 * `@RequireScope('client')` ONLY. Every client-scoped role — student, parent,
 * teacher, coordinator, driver — carries a `client` claim, so any of them could
 *
 *   GET  /api/v1/client/invoices            — the SCHOOL's whole invoice ledger
 *                                             (invoice_no, kind, status, amount,
 *                                             gst_amount, currency, paid_amount)
 *   POST /api/v1/client/payments/initiate   — start a payment intent against the
 *                                             school's invoice
 *
 * with a 200/201. PRS §15.3 lists both routes under **Principal** only
 * (complaints is the one entry there that also allows Teacher/Student).
 * `recordPaymentIntent`'s own comment states the division of labour: "The
 * caller enforces role/tenant; this only enforces money rules" — so the missing
 * role gate is the caller's, and it was absent in both methods.
 *
 * The allow-list is the school-authority set already used by the school-access /
 * proof modules (NATIVE_AUTHORITIES) plus the platform roles: school_admin,
 * super_principal, admin, super_admin. `vice_principal` is deliberately OUT:
 * PRS §15.3 is Principal-only and the owner spec 0057 revoked `receipt.confirm`
 * from VP ("VP NO checkout"); the VP app's own header says "No finance screens
 * (per the prototype: same set minus invoices/quotes)". `accountant` is NOT in
 * the roles table at all (only the vendor-side refund-processor string exists in
 * docs-wallet), so no finance access of its own is being removed here.
 */
describe('Finance client-scope role gate (D-77)', () => {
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
      [`${tag}-${Date.now()}`, 'D-77 Test School', v.rows[0].id],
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

  async function seedInvoice(clientId: string) {
    const id = randomUUID();
    await pool.query(
      `INSERT INTO invoices (id, client_id, invoice_no, kind, status, amount, gst_amount, currency, issued_at)
       VALUES ($1,$2,$3,'id_cards','issued',1180.00,180.00,'INR',now())`,
      [id, clientId, `D77-${Date.now()}-${Math.floor(Math.random() * 1e6)}`],
    );
    return id;
  }

  const ledger = (token: string) =>
    request(app.getHttpServer()).get('/api/v1/client/invoices').set('Authorization', `Bearer ${token}`);
  const initiate = (token: string, invoice_id: string) =>
    request(app.getHttpServer())
      .post('/api/v1/client/payments/initiate')
      .set('Authorization', `Bearer ${token}`)
      .send({ invoice_id, amount: 1180, currency: 'INR', gateway_ref: `D77GR-${Date.now()}-${Math.floor(Math.random() * 1e6)}` });

  // ---------- controls: the intended audience keeps working ----------

  it('school_admin (Principal) reads the school ledger (control: no over-block)', async () => {
    const clientId = await seedSchool('fin1');
    const inv = await seedInvoice(clientId);
    const { token } = await seedUser(clientId, 'school_admin');
    const res = await ledger(token);
    expect(res.status).toBe(200);
    expect(res.body.data.map((r: any) => r.id)).toContain(inv);
  });

  it('super_admin (Owner) reads the school ledger (control)', async () => {
    const clientId = await seedSchool('fin2');
    await seedInvoice(clientId);
    const { token } = await seedUser(clientId, 'super_admin');
    const res = await ledger(token);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('school_admin (Principal) starts a payment intent on its own invoice (control)', async () => {
    const clientId = await seedSchool('fin3');
    const inv = await seedInvoice(clientId);
    const { token } = await seedUser(clientId, 'school_admin');
    const res = await initiate(token, inv);
    expect(res.status).toBe(201);
    const row = await pool.query(`SELECT status, amount FROM payments WHERE invoice_id = $1`, [inv]);
    expect(row.rowCount).toBe(1);
    // Intent only — NEVER successful (BR-090: only the verified webhook marks paid).
    expect(row.rows[0].status).toBe('pending');
  });

  // ---------- the exposure: client-scoped roles that must not see the ledger ----------

  it('a STUDENT token cannot read the school ledger (403)', async () => {
    const clientId = await seedSchool('fin4');
    await seedInvoice(clientId);
    const { token } = await seedUser(clientId, 'student');
    const res = await ledger(token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a PARENT token cannot read the school ledger (403)', async () => {
    const clientId = await seedSchool('fin5');
    await seedInvoice(clientId);
    const { token } = await seedUser(clientId, 'parent');
    const res = await ledger(token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a TEACHER token cannot read the school ledger (403)', async () => {
    const clientId = await seedSchool('fin6');
    await seedInvoice(clientId);
    const { token } = await seedUser(clientId, 'teacher');
    const res = await ledger(token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a VICE_PRINCIPAL token cannot read the school ledger (403 — PRS §15.3 Principal-only)', async () => {
    const clientId = await seedSchool('fin7');
    await seedInvoice(clientId);
    const { token } = await seedUser(clientId, 'vice_principal');
    const res = await ledger(token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a STUDENT token cannot start a payment intent, and no payment row appears (403)', async () => {
    const clientId = await seedSchool('fin8');
    const inv = await seedInvoice(clientId);
    const { token } = await seedUser(clientId, 'student');
    const res = await initiate(token, inv);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
    const row = await pool.query(`SELECT 1 FROM payments WHERE invoice_id = $1`, [inv]);
    expect(row.rowCount).toBe(0);
  });

  it('a TEACHER token cannot start a payment intent (403)', async () => {
    const clientId = await seedSchool('fin9');
    const inv = await seedInvoice(clientId);
    const { token } = await seedUser(clientId, 'teacher');
    const res = await initiate(token, inv);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a PARENT token cannot start a payment intent (403)', async () => {
    const clientId = await seedSchool('finA');
    const inv = await seedInvoice(clientId);
    const { token } = await seedUser(clientId, 'parent');
    const res = await initiate(token, inv);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('anon → 401 on both routes', async () => {
    const l = await request(app.getHttpServer()).get('/api/v1/client/invoices');
    expect(l.status).toBe(401);
    const p = await request(app.getHttpServer())
      .post('/api/v1/client/payments/initiate')
      .send({ invoice_id: randomUUID(), amount: 10 });
    expect(p.status).toBe(401);
  });
});
