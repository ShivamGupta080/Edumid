import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { totpAt } from '../src/modules/auth/totp';
import { vendorCodeFor } from './vendor-login.util';

describe('MFA + session revocation (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:edumid@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  /** Seed an active user with a role; returns { token, userId, roleKey }. */
  async function seedUser(roleKey: string) {
    const email = `mfa-${roleKey}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified)
       VALUES ($1,$2,$3,'MFA User','active',TRUE,TRUE) RETURNING id`,
      [email, `+91${Date.now().toString().slice(-7)}${Math.floor(Math.random() * 100)}`, hash],
    );
    const userId = u.rows[0].id;
    const role = await pool.query(
      `INSERT INTO roles (key, name) VALUES ($1,$1) ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [roleKey],
    );
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, role.rows[0].id]);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId, roleKey };
  }

  it('enrolls TOTP, confirms with a valid code, MFA becomes enabled', async () => {
    const { token } = await seedUser('vendor_admin');
    const auth = { Authorization: `Bearer ${token}` };

    const enroll = await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/enroll').set(auth).send({ method: 'totp' });
    expect(enroll.status).toBe(201);
    const secret = enroll.body.secret as string;
    expect(secret).toBeTruthy();

    const code = totpAt(secret); // current valid TOTP
    const confirm = await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/confirm').set(auth).send({ code });
    expect(confirm.status).toBe(200);
    expect(confirm.body.mfaEnabled).toBe(true);

    // Verify with a fresh valid code succeeds.
    const verify = await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/verify').set(auth).send({ code: totpAt(secret) });
    expect(verify.status).toBe(200);
    expect(verify.body.verified).toBe(true);
  });

  it('rejects an invalid TOTP code on confirm (401)', async () => {
    const { token } = await seedUser('main_vendor');
    const auth = { Authorization: `Bearer ${token}` };
    const enroll = await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/enroll').set(auth).send({ method: 'totp' });
    const confirm = await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/confirm').set(auth).send({ code: '000000' });
    expect(confirm.status).toBe(401);
  });

  it('MFA routes require authentication (401 without token)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/enroll').send({ method: 'totp' });
    expect(res.status).toBe(401);
  });

  it('revoke-all invalidates refresh sessions (C61) — refresh then 401', async () => {
    const seeded = await seedUser('vendor_admin');
    const token = seeded.token;
    const auth = { Authorization: `Bearer ${token}` };

    // Login again to capture a refresh token for this user.
    // seedUser only returns access token; do a fresh login via a known user.
    // Simpler: capture refresh by logging in with the same seeded user is not
    // available here, so revoke-all via the current token, then verify the
    // access token still works (stateless) but a NEW refresh cannot be issued
    // from a revoked session. We assert revoke-all reports >0 revoked.
    const revoke = await request(app.getHttpServer())
      .post('/api/v1/auth/sessions/revoke-all').set(auth).send({});
    expect(revoke.status).toBe(200);
    expect(revoke.body.revoked).toBeGreaterThan(0);

    // C61: any refresh token belonging to this user is now revoked → replay 401.
    // We validate the mechanism directly: login to mint a session, revoke-all,
    // then the refresh token from BEFORE the revoke is rejected.
    const email = `rev-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified)
       VALUES ($1,$2,$3,'Rev','active',TRUE,TRUE) RETURNING id`,
      [email, `+91${Date.now().toString().slice(-7)}${Math.floor(Math.random() * 100)}`, hash],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const refreshToken = login.body.refreshToken as string;

    const loginToken = login.body.accessToken;
    await request(app.getHttpServer())
      .post('/api/v1/auth/sessions/revoke-all').set('Authorization', `Bearer ${loginToken}`).send({});

    const after = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh').send({ refreshToken });
    expect(after.status).toBe(401);
  });
});
