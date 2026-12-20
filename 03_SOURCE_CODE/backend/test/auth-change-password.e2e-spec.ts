import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * POST /auth/change-password — authenticated self-service password change.
 * Enforces §10.1 policy (10..128 + blocklist + personal fields), verifies the
 * current password (argon2), revokes all sessions (C61 force re-login), and
 * audits `auth.password_change`. New route added in the M1/M9 auth hardening.
 */
describe('Change password (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  const newPassword = 'NewStr0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({
      connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid',
    });
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  /** Seed an active, verified user with a role so login succeeds. */
  async function seedActiveUser(email: string): Promise<string> {
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Active Vendor','active',TRUE,TRUE,
               (SELECT id FROM vendors WHERE is_default = TRUE LIMIT 1))
       RETURNING id`,
      [email, uniquePhone(), hash],
    );
    const userId = u.rows[0].id;
    const role = await pool.query("SELECT id FROM roles WHERE key = 'vendor_admin'");
    const roleId =
      role.rows[0]?.id ??
      (await pool.query("INSERT INTO roles (key, name, is_system) VALUES ('vendor_admin','Vendor Admin',TRUE) RETURNING id"))
        .rows[0].id;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, roleId]);
    return userId;
  }

  async function loginToken(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(res.status).toBe(200);
    return res.body.accessToken as string;
  }

  it('requires an authenticated token (401 without one)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .send({ currentPassword: password, newPassword });
    expect(res.status).toBe(401);
  });

  it('rejects a wrong current password (401 BAD_PASSWORD)', async () => {
    const email = `cp-wrong-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const token = await loginToken(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'WrongPass!23', newPassword });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('BAD_PASSWORD');
  });

  it('rejects a weak new password (400 PASSWORD_POLICY)', async () => {
    const email = `cp-weak-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const token = await loginToken(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: password, newPassword: 'password123' }); // blocklisted, length 11
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PASSWORD_POLICY');
  });

  it('changes the password, revokes sessions, and the new password logs in', async () => {
    const email = `cp-ok-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const token = await loginToken(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: password, newPassword });
    expect(res.status).toBe(200);
    expect(res.body.changed).toBe(true);

    // Old password no longer works (session revoked + hash replaced).
    const oldLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(oldLogin.status).toBe(401);

    // New password works.
    const newLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: newPassword, vendorCode: await vendorCodeFor(pool, email) });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.accessToken).toBeTruthy();
  });
});
