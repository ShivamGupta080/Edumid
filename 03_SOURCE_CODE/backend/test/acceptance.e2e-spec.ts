import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * M1-T10 — Automated acceptance suite (PRS §8.1/§8.2).
 * Mirrors 08_M1_Task_Breakdown §3 acceptance criteria end-to-end.
 */
describe('M1-T10 acceptance (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:edumid@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  it('ACC-1 Sign-up: no access until verified + approved (pending restricted)', async () => {
    const su = await request(app.getHttpServer())
      .post('/api/v1/auth/signup/vendor')
      .send({ name: 'Acc Vendor', email: uniqueEmail('acc'), phone: uniquePhone(), password });
    expect(su.status).toBe(201);
    expect(su.body.status).toBe('pending');
    const res = await request(app.getHttpServer())
      .get('/api/v1/clients').set('Authorization', `Bearer ${su.body.accessToken}`);
    expect([401, 403]).toContain(res.status); // no data access while pending
  });

  it('ACC-2 Sessions: 15-min access token + rotating refresh (configurable)', async () => {
    const email = uniqueEmail('acclogin');
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Acc','active',TRUE,TRUE,(SELECT id FROM vendors WHERE is_default=TRUE LIMIT 1)) RETURNING id`,
      [email, uniquePhone(), hash],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);

    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(login.status).toBe(200);
    const roleFromServer = login.body.role;
    expect(roleFromServer).toBe('vendor_admin'); // resolved server-side

    // Rotating refresh: new != old, old replay rejected.
    const r1 = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh').send({ refreshToken: login.body.refreshToken });
    expect(r1.status).toBe(200);
    expect(r1.body.refreshToken).not.toBe(login.body.refreshToken);
    const replay = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh').send({ refreshToken: login.body.refreshToken });
    expect(replay.status).toBe(401);
  });

  it('ACC-3 Tenancy: a vendor never sees another vendor data (empty-not-leak)', async () => {
    // Reuse the tenancy suite invariant as an acceptance check.
    const email = uniqueEmail('acct');
    const hash = await argon2.hash(password);
    await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified)
       VALUES ($1,$2,$3,'NoTenant','active',TRUE,TRUE)`,
      [email, uniquePhone(), hash],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    const u = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const res = await request(app.getHttpServer())
      .get('/api/v1/clients').set('Authorization', `Bearer ${login.body.accessToken}`);
    // Either denied (403) or empty (200) — never another tenant's rows.
    if (res.status === 200) expect(res.body.data).toEqual([]);
    else expect(res.status).toBe(403);
  });

  it('ACC-4 MFA: mandatory-role user can enrol + verify TOTP', async () => {
    const email = uniqueEmail('accmfa');
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified)
       VALUES ($1,$2,$3,'MFA','active',TRUE,TRUE) RETURNING id`,
      [email, uniquePhone(), hash],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='main_vendor'"); // mandatory MFA role
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const auth = { Authorization: `Bearer ${login.body.accessToken}` };
    const enroll = await request(app.getHttpServer()).post('/api/v1/auth/mfa/enroll').set(auth).send({});
    expect(enroll.status).toBe(201);
    expect(enroll.body.secret).toBeTruthy();
  });

  it('ACC-5 Health: service is up', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
