import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

describe('Login + rotating refresh (e2e)', () => {
  // Cold portable-PG first connection can exceed jest's 5s default (skill: first-test timeout).
  jest.setTimeout(120000);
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
      [email, uniquePhone(), hash],
    );
    const userId = u.rows[0].id;
    // Assign vendor_admin role.
    const role = await pool.query("SELECT id FROM roles WHERE key = 'vendor_admin'");
    const roleId = role.rows[0]?.id
      ?? (await pool.query("INSERT INTO roles (key, name, is_system) VALUES ('vendor_admin','Vendor Admin',TRUE) RETURNING id")).rows[0].id;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, roleId]);
    return userId;
  }

  /** Seed a school-scoped user (client_id) + a campus with a known school code (§D-021). */
  async function seedSchoolUser(email: string, schoolCode: string, roleKey = 'teacher'): Promise<{ clientId: string; userId: string }> {
    const hash = await argon2.hash(password);
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status)
       VALUES ($1,$2,(SELECT id FROM vendors WHERE is_default = TRUE LIMIT 1),'active')
       RETURNING id`,
      [schoolCode, `Test Campus ${Date.now()}`],
    );
    const clientId = c.rows[0].id;
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,'Active School User','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, clientId],
    );
    const userId = u.rows[0].id;
    const role = await pool.query('SELECT id FROM roles WHERE key = $1', [roleKey]);
    const roleId = role.rows[0]?.id
      ?? (await pool.query('INSERT INTO roles (key, name, is_system) VALUES ($1,$2,TRUE) RETURNING id', [roleKey, roleKey])).rows[0].id;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, roleId]);
    return { clientId, userId };
  }

  /** Seed a student roster row (admission_no unique per campus, §D-021). */
  async function seedStudent(email: string, schoolCode: string, admissionNo: string): Promise<{ clientId: string }> {
    const { clientId } = await seedSchoolUser(email, schoolCode, 'student');
    await pool.query(
      `INSERT INTO students (client_id, admission_no, full_name, status)
       VALUES ($1,$2,$3,'active')`,
      [clientId, admissionNo, `Student ${Date.now()}`],
    );
    return { clientId };
  }

  it('rejects a client-supplied role outright (400) — backend resolves role', async () => {
    const email = `login-role-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password, role: 'super_admin', vendorCode: await vendorCodeFor(pool, email) }); // forbidden field
    expect(res.status).toBe(400); // forbidNonWhitelisted: role never accepted from client
  });

  it('logs in with valid credentials; role comes from server', async () => {
    const email = `login-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password, vendorCode: await vendorCodeFor(pool, email) }); // no role field — server resolves it
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.role).toBe('vendor_admin'); // server-resolved
    // Session carries the tenant id so the client can restore role home after
    // a refresh/app-reopen without re-prompting (clientId present as a key).
    expect(res.body).toHaveProperty('clientId');
  });

  it('rejects invalid credentials (401) uniformly', async () => {
    const email = `login-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'WrongPass!23', vendorCode: await vendorCodeFor(pool, email) });
    expect(res.status).toBe(401);
  });

  it('rejects a pending (unverified) account on login (401)', async () => {
    const email = `pending-${Date.now()}@test.com`;
    // Sign-up leaves account pending.
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup/vendor')
      .send({ name: 'Pending', email, phone: uniquePhone(), password });
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(res.status).toBe(401);
  });

  it('rotates refresh token; old token replay is rejected', async () => {
    const email = `rot-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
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
      .post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const { refreshToken } = login.body;

    const out = await request(app.getHttpServer())
      .post('/api/v1/auth/logout').send({ refreshToken });
    expect([200, 204]).toContain(out.status);

    const after = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh').send({ refreshToken });
    expect(after.status).toBe(401);
  });

  // ─── §D-021 School Code authenticator ────────────────────────────────────────

  it('school code: matching code → 200, role resolved server-side', async () => {
    const email = `sc-ok-${Date.now()}@test.com`;
    const code = `SC_OK_${Date.now()}`;
    await seedSchoolUser(email, code);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login/identifier')
      .send({ identifier: email, password, schoolCode: code.toLowerCase(), vendorCode: await vendorCodeFor(pool, email) }); // case-insensitive
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.role).toBe('teacher');
  });

  it('school code: wrong code → 401 AUTH_INVALID (generic, no oracle)', async () => {
    const email = `sc-bad-${Date.now()}@test.com`;
    await seedSchoolUser(email, `SC_BAD_${Date.now()}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login/identifier')
      .send({ identifier: email, password, schoolCode: 'WRONG_CODE', vendorCode: await vendorCodeFor(pool, email) });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_INVALID');
  });

  it('school code: omitted → still 200 for a school user (backward compatible)', async () => {
    const email = `sc-none-${Date.now()}@test.com`;
    await seedSchoolUser(email, `SC_NONE_${Date.now()}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login/identifier')
      .send({ identifier: email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(res.status).toBe(200);
  });

  it('school code: not a credential for a vendor user (supplied → 200, ignored)', async () => {
    const email = `sc-vend-${Date.now()}@test.com`;
    await seedActiveUser(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login/identifier')
      .send({ identifier: email, password, schoolCode: 'ANY_CODE', vendorCode: await vendorCodeFor(pool, email) });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('vendor_admin');
  });

  it('school code + student admission number: correct pair → 200', async () => {
    const email = `sc-stu-${Date.now()}@test.com`;
    const code = `SC_STU_${Date.now()}`;
    const adm = `ADM-2026-${Date.now()}`;
    await seedStudent(email, code, adm);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login/identifier')
      .send({ identifier: email, password, schoolCode: code, admissionNo: adm, vendorCode: await vendorCodeFor(pool, email) });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('student');
  });

  it('school code + student admission number: unknown number → 401 AUTH_INVALID', async () => {
    const email = `sc-stu2-${Date.now()}@test.com`;
    const code = `SC_STU2_${Date.now()}`;
    await seedStudent(email, code, `ADM-2026-${Date.now()}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login/identifier')
      .send({ identifier: email, password, schoolCode: code, admissionNo: 'ADM-9999-9999', vendorCode: await vendorCodeFor(pool, email) });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_INVALID');
  });

  it('school code: enforced on OTP request (wrong code → AUTH_INVALID before any SMS send)', async () => {
    const email = `sc-otp-${Date.now()}@test.com`;
    await seedSchoolUser(email, `SC_OTP_${Date.now()}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/login/request')
      .send({ identifier: email, schoolCode: 'WRONG_CODE' });
    // 200 with ok:false — the gate runs BEFORE the SMS provider is touched, so
    // a wrong code never reaches OTP_SEND_FAILED and never reveals existence.
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: false, code: 'AUTH_INVALID' });
  });

  it('school code: enforced on OTP verify (wrong code → 401 AUTH_INVALID)', async () => {
    const email = `sc-otpv-${Date.now()}@test.com`;
    await seedSchoolUser(email, `SC_OTPV_${Date.now()}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/login/verify')
      .send({ identifier: email, otp: '123456', schoolCode: 'WRONG_CODE' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_INVALID');
  });
});
