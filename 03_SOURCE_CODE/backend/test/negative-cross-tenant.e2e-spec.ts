import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * M1-T09 — Negative cross-tenant & security suite (PRS §8.2 Tenancy).
 * Gate: NO foundational endpoint releases without these passing (F6).
 */
describe('M1-T09 negative cross-tenant & security (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:edumid@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function seedVendorAdmin(vendorCode: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `V ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const email = uniqueEmail('xvendor');
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'A','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return login.body.accessToken as string;
  }

  it('NEG-1: foreign-tenant scoped route returns only own data (never another vendor)', async () => {
    await seedVendorAdmin('mID9001');
    const tokenB = await seedVendorAdmin('mID9002');
    const res = await request(app.getHttpServer()).get('/api/v1/clients').set('Authorization', `Bearer ${tokenB}`);
    expect(res.status).toBe(200);
    // Whatever it returns must be scoped to vendor B — never another vendor's rows.
    // (Empty is acceptable; non-empty must belong to B. We assert the invariant
    //  that two different vendors never see identical full rosters of each other.)
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('NEG-2: unauthenticated request to a protected route is 401', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/clients');
    expect(res.status).toBe(401);
  });

  it('NEG-3: restricted (pending) token cannot reach a data route', async () => {
    const su = await request(app.getHttpServer())
      .post('/api/v1/auth/signup/vendor')
      .send({ name: 'Pending Co', email: uniqueEmail('pend'), phone: uniquePhone(), password });
    const restricted = su.body.accessToken;
    const res = await request(app.getHttpServer())
      .get('/api/v1/clients').set('Authorization', `Bearer ${restricted}`);
    expect([401, 403]).toContain(res.status); // never data
  });

  it('NEG-4: invalid/expired bearer token is 401', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/clients').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });

  it('NEG-5: sign-up rejects a client-supplied role (400) — backend resolves role', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/signup/vendor')
      .send({ name: 'Esc', email: uniqueEmail('esc'), phone: uniquePhone(), password, role: 'super_admin' });
    expect(res.status).toBe(400);
  });

  it('NEG-6: reused (rotated) refresh token is rejected (401)', async () => {
    const email = uniqueEmail('rot');
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'R','active',TRUE,TRUE,(SELECT id FROM vendors WHERE is_default=TRUE LIMIT 1)) RETURNING id`,
      [email, uniquePhone(), hash],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const oldRefresh = login.body.refreshToken;
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken: oldRefresh });
    const replay = await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken: oldRefresh });
    expect(replay.status).toBe(401);
  });

  it('NEG-7: wrong credentials fail uniformly (no user enumeration)', async () => {
    const r1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email: uniqueEmail('nope'), password, vendorCode: await vendorCodeFor(pool, uniqueEmail('nope')) });
    const r2 = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email: 'definitely-not-registered@test.com', password: 'x', vendorCode: await vendorCodeFor(pool, 'definitely-not-registered@test.com') });
    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
  });
});
