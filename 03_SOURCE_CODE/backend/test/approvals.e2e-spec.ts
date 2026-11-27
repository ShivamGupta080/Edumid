import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';

/** M2 — vendor signup approvals (super_admin) e2e: closes the pending-forever gap. */
describe('M2 vendor approvals (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function seedSuperAdmin() {
    const email = `sa-${Date.now()}-${Math.floor(Math.random() * 1e9)}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, is_super_admin)
       VALUES ($1,$2,$3,'Super Admin','active',TRUE,TRUE,TRUE) RETURNING id`,
      [email, uniquePhone(), hash],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='super_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password });
    return { token: login.body.accessToken as string, userId: u.rows[0].id as string };
  }

  /** Seed a vendor + a pending applicant attached to it, with a pending application. */
  async function seedApplicant(vendorCode: string, requestedRole = 'vendor_admin') {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `V ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const email = `ap-${vendorCode.toLowerCase()}-${Date.now()}-${Math.floor(Math.random() * 1e5)}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Applicant','pending',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const appRow = await pool.query(
      `INSERT INTO vendor_applications (applicant_user_id, requested_role, status)
       VALUES ($1,$2,'pending') RETURNING id`,
      [u.rows[0].id, requestedRole],
    );
    return { applicantId: u.rows[0].id as string, applicationId: appRow.rows[0].id as string, email };
  }

  it('lists vendor applications joined with applicant email/name and status', async () => {
    const { token } = await seedSuperAdmin();
    const { applicantId, email } = await seedApplicant('mID9101');
    const res = await request(app.getHttpServer())
      .get('/api/v1/vendor/applications').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const found = res.body.data.find((a: any) => a.applicant_id === applicantId);
    expect(found).toBeTruthy();
    expect(found.email).toBe(email);
    expect(found.status).toBe('pending');
    expect(found.requested_role).toBe('vendor_admin');
  });

  it('approve → application approved, applicant activated, role assigned', async () => {
    const { token } = await seedSuperAdmin();
    const { applicantId, applicationId } = await seedApplicant('mID9102');

    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/approve`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('approved');

    const appRow = await pool.query(`SELECT status, final_role FROM vendor_applications WHERE id = $1`, [applicationId]);
    expect(appRow.rows[0].status).toBe('approved');
    expect(appRow.rows[0].final_role).toBe('vendor_admin');

    const user = await pool.query(`SELECT status FROM users WHERE id = $1`, [applicantId]);
    expect(user.rows[0].status).toBe('active');

    const role = await pool.query(
      `SELECT r.key FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1`,
      [applicantId],
    );
    expect(role.rows.map((r: any) => r.key)).toContain('vendor_admin');
  });

  it('reject → application rejected, applicant stays pending', async () => {
    const { token } = await seedSuperAdmin();
    const { applicantId, applicationId } = await seedApplicant('mID9103');

    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/reject`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('rejected');

    const appRow = await pool.query(`SELECT status FROM vendor_applications WHERE id = $1`, [applicationId]);
    expect(appRow.rows[0].status).toBe('rejected');
    const user = await pool.query(`SELECT status FROM users WHERE id = $1`, [applicantId]);
    expect(user.rows[0].status).toBe('pending');
  });

  it('cannot approve an already-approved application (state machine)', async () => {
    const { token } = await seedSuperAdmin();
    const { applicationId } = await seedApplicant('mID9104');
    await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/approve`).set('Authorization', `Bearer ${token}`);
    const again = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/approve`).set('Authorization', `Bearer ${token}`);
    expect(again.status).toBe(400);
  });

  it('non-super_admin cannot access approvals (platform scope)', async () => {
    // regular vendor_admin token
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`mID9105`, `V mID9105`],
    );
    const email = `ap-9105-${Date.now()}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, v.rows[0].id],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password });
    const res = await request(app.getHttpServer())
      .get('/api/v1/vendor/applications').set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(res.status).toBe(403);
  });

  it('unauthenticated → 401', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/vendor/applications');
    expect(res.status).toBe(401);
  });
});
