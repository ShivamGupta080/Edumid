import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * PATCH /auth/profile — authenticated self-service profile update.
 * Updates the caller's own `full_name` (display name). The login identifier
 * (phone) is NOT editable here (it needs OTP verification). Audits
 * `auth.profile_update`. New route added in the M1 profile-update slice
 * (P-171 deliverable).
 */
describe('Update profile (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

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
       VALUES ($1,$2,$3,'Old Name','active',TRUE,TRUE,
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
      .patch('/api/v1/auth/profile')
      .send({ fullName: 'New Name' });
    expect(res.status).toBe(401);
  });

  it('rejects an invalid body (400 empty/missing fullName)', async () => {
    const email = `up-invalid-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const token = await loginToken(email);
    const res = await request(app.getHttpServer())
      .patch('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: '' });
    expect(res.status).toBe(400);
  });

  it('updates full_name and persists it', async () => {
    const email = `up-ok-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const token = await loginToken(email);

    const res = await request(app.getHttpServer())
      .patch('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'Renamed User' });
    expect(res.status).toBe(200);
    expect(res.body.updated).toBe(true);

    // Persisted in the DB (the real persistence proof).
    const row = await pool.query('SELECT full_name FROM users WHERE email = $1', [email]);
    expect(row.rows[0].full_name).toBe('Renamed User');
  });
});
