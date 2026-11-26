import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';

describe('Login + rotating refresh (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:edumid@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  /** Seed an active, verified user with a role so login succeeds. */
  async function seedActiveUser(email: string): Promise<string> {
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Active Vendor','active',TRUE,TRUE,
               (SELECT id FROM vendors WHERE is_default = TRUE LIMIT 1))
       RETURNING id`,
      [email, `+91${Date.now().toString().slice(-10)}`, hash],
    );
    const userId = u.rows[0].id;
    // Assign vendor_admin role.
    const role = await pool.query("SELECT id FROM roles WHERE key = 'vendor_admin'");
    const roleId = role.rows[0]?.id
      ?? (await pool.query("INSERT INTO roles (key, name, is_system) VALUES ('vendor_admin','Vendor Admin',TRUE) RETURNING id")).rows[0].id;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, roleId]);
    return userId;
  }

  it('rejects a client-supplied role outright (400) — backend resolves role', async () => {
    const email = `login-role-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password, role: 'super_admin' }); // forbidden field
    expect(res.status).toBe(400); // forbidNonWhitelisted: role never accepted from client
  });

  it('logs in with valid credentials; role comes from server', async () => {
    const email = `login-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password }); // no role field — server resolves it
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.role).toBe('vendor_admin'); // server-resolved
  });

  it('rejects invalid credentials (401) uniformly', async () => {
    const email = `login-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'WrongPass!23' });
    expect(res.status).toBe(401);
  });

  it('rejects a pending (unverified) account on login (401)', async () => {
    const email = `pending-${Date.now()}@test.com`;
    // Sign-up leaves account pending.
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup/vendor')
      .send({ name: 'Pending', email, phone: `+91${Date.now().toString().slice(-10)}`, password });
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email, password });
    expect(res.status).toBe(401);
  });

  it('rotates refresh token; old token replay is rejected', async () => {
    const email = `rot-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email, password });
    const { refreshToken } = login.body;

    const r1 = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh').send({ refreshToken });
    expect(r1.status).toBe(200);
    const newRefresh = r1.body.refreshToken;
    expect(newRefresh).toBeTruthy();
    expect(newRefresh).not.toBe(refreshToken); // rotated

    // Reuse of the OLD (now revoked) refresh token must be rejected.
    const replay = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh').send({ refreshToken });
    expect(replay.status).toBe(401);

    // The new token still works.
    const r2 = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh').send({ refreshToken: newRefresh });
    expect(r2.status).toBe(200);
  });

  it('logout revokes the refresh token (subsequent refresh 401)', async () => {
    const email = `out-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email, password });
    const { refreshToken } = login.body;

    const out = await request(app.getHttpServer())
      .post('/api/v1/auth/logout').send({ refreshToken });
    expect([200, 204]).toContain(out.status);

    const after = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh').send({ refreshToken });
    expect(after.status).toBe(401);
  });
});
