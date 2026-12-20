import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/** In-app SCHOOL signup (owner ruling 2026-12-05) — vendor queue e2e.
 *  Flow: applicant signs up (public, with a vendor code) → request lands in
 *  THAT vendor's queue → vendor approves → school (clients) + school-side
 *  account provisioned → the new school user can log in. Routing is always
 *  server-side (vendor code → resolved vendor; never a client-supplied id). */
describe('School signup vendor queue (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  /** Create a Main Vendor + an active main_vendor user (token carries the vendor claim). */
  async function seedMainVendor(vendorCode: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'main_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `Main ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const email = `ssmv-${vendorCode.toLowerCase()}-${Date.now()}-${Math.floor(Math.random() * 1e5)}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Main Vendor','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query(`SELECT id FROM roles WHERE key='main_vendor'`);
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, vendorId };
  }

  const signupBody = (code: string, email: string, vendorCode?: string) => ({
    schoolName: `SS School ${code}`,
    schoolCode: `SS${code}-${Date.now()}`,
    email,
    password,
    adminName: 'SS Admin',
    phone: uniquePhone(),
    intendedRole: 'school_admin',
    ...(vendorCode ? { vendorCode } : {}),
  });

  it('rejects a non-vendor caller (school-side role) from the queue with 403 VENDOR_ONLY', async () => {
    // A school_admin user has NO vendor claim -> 403.
    const email = `ss-principal-${Date.now()}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified)
       VALUES ($1,$2,$3,'P','active',TRUE,TRUE) RETURNING id`,
      [email, uniquePhone(), hash],
    );
    const role = await pool.query(`SELECT id FROM roles WHERE key='school_admin'`);
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const res = await request(app.getHttpServer())
      .get('/api/v1/school-signup').set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('VENDOR_ONLY');
  });

  it('routes a vendor-coded signup to that vendor and lists it in the queue', async () => {
    const { token, vendorId } = await seedMainVendor('mIDSS1');
    const email = `ss-app-${Date.now()}-${Math.floor(Math.random() * 1e5)}@test.com`;
    const signup = await request(app.getHttpServer())
      .post('/api/v1/auth/signup/school').send(signupBody('1', email, 'mIDSS1'));
    expect(signup.status).toBe(201);
    expect(signup.body.status).toBe('pending');
    const requestId = signup.body.requestId as string;

    // The request row is owned by THIS vendor.
    const row = await pool.query(
      'SELECT owner_vendor_id, status FROM school_signup_requests WHERE id=$1', [requestId],
    );
    expect(row.rows[0].owner_vendor_id).toBe(vendorId);
    expect(row.rows[0].status).toBe('pending');

    // The vendor's queue lists it.
    const queue = await request(app.getHttpServer())
      .get('/api/v1/school-signup').set('Authorization', `Bearer ${token}`);
    expect(queue.status).toBe(200);
    const ids = (queue.body as any[]).map((r: any) => r.id);
    expect(ids).toContain(requestId);
  });

  it('vendor approval provisions the school + school-side account, which can log in', async () => {
    const { token } = await seedMainVendor('mIDSS2');
    const email = `ss-ok-${Date.now()}-${Math.floor(Math.random() * 1e5)}@test.com`;
    const signup = await request(app.getHttpServer())
      .post('/api/v1/auth/signup/school').send(signupBody('2', email, 'mIDSS2'));
    expect(signup.status).toBe(201);
    const requestId = signup.body.requestId as string;

    const approve = await request(app.getHttpServer())
      .post(`/api/v1/school-signup/${requestId}/approve`).set('Authorization', `Bearer ${token}`);
    expect(approve.status).toBe(200);
    expect(approve.body.status).toBe('approved');
    const schoolId = approve.body.schoolId as string;
    const userId = approve.body.userId as string;

    // clients (school) row + user + role exist.
    const school = await pool.query('SELECT id, owner_vendor_id FROM clients WHERE id=$1', [schoolId]);
    expect(school.rowCount).toBe(1);
    const usr = await pool.query('SELECT owner_vendor_id, client_id, email_verified FROM users WHERE id=$1', [userId]);
    expect(usr.rows[0].client_id).toBe(schoolId);
    expect(usr.rows[0].email_verified).toBe(true);
    const roles = await pool.query(
      `SELECT r.key FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=$1`, [userId],
    );
    expect(roles.rows.map((r: any) => r.key)).toContain('school_admin');

    // The new school-side account can log in immediately (email_verified=TRUE).
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(login.status).toBe(200);
    expect(login.body.role).toBe('school_admin');
  });

  it('vendor rejection marks the request rejected and it leaves the pending queue', async () => {
    const { token } = await seedMainVendor('mIDSS3');
    const email = `ss-rej-${Date.now()}-${Math.floor(Math.random() * 1e5)}@test.com`;
    const signup = await request(app.getHttpServer())
      .post('/api/v1/auth/signup/school').send(signupBody('3', email, 'mIDSS3'));
    expect(signup.status).toBe(201);
    const requestId = signup.body.requestId as string;

    const reject = await request(app.getHttpServer())
      .post(`/api/v1/school-signup/${requestId}/reject`).set('Authorization', `Bearer ${token}`)
      .send({ reason: 'not in service area' });
    expect(reject.status).toBe(200);
    expect(reject.body.status).toBe('rejected');

    const queue = await request(app.getHttpServer())
      .get('/api/v1/school-signup').set('Authorization', `Bearer ${token}`);
    const ids = (queue.body as any[]).map((r: any) => r.id);
    expect(ids).not.toContain(requestId);
  });
});
