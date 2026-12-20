import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/** M2 — vendor approvals PRS C2/C41 two-stage chain (e2e).
 *  Stage 1: linked Main Vendor approves/rejects (vendor-approve/vendor-reject).
 *  Stage 2: Super Admin assigns the final role (assign-role); /approve is the
 *  Super Admin override. No protected access before both stages complete. */
describe('M2 vendor approvals two-stage (e2e)', () => {
  jest.setTimeout(60000);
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
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId: u.rows[0].id as string };
  }

  /** Create a Main Vendor + an active main_vendor user. */
  async function seedMainVendor(vendorCode: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'main_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `Main ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const email = `mv-${vendorCode.toLowerCase()}-${Date.now()}-${Math.floor(Math.random() * 1e5)}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Main Vendor','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='main_vendor'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, vendorId };
  }

  /** Pending applicant linked to the given Main Vendor. */
  async function seedApplicant(linkedVendorId: string, requestedRole = 'vendor_admin') {
    const email = `ap-${Date.now()}-${Math.floor(Math.random() * 1e5)}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Applicant','pending',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, linkedVendorId],
    );
    const appRow = await pool.query(
      `INSERT INTO vendor_applications (applicant_user_id, requested_role, status, linked_main_vendor_id)
       VALUES ($1,$2,'pending',$3) RETURNING id`,
      [u.rows[0].id, requestedRole, linkedVendorId],
    );
    return { applicantId: u.rows[0].id as string, applicationId: appRow.rows[0].id as string, email };
  }

  it('super admin lists all applications', async () => {
    const { token } = await seedSuperAdmin();
    const mv = await seedMainVendor('mID9001');
    const { applicantId, email } = await seedApplicant(mv.vendorId);
    const res = await request(app.getHttpServer())
      .get('/api/v1/vendor/applications').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const found = res.body.data.find((a: any) => a.applicant_id === applicantId);
    expect(found).toBeTruthy();
    expect(found.email).toBe(email);
    expect(found.status).toBe('pending');
    expect(found.stage).toBe('vendor_review');
  });

  it('main vendor sees only its linked applications (C11 scope)', async () => {
    const mv = await seedMainVendor('mID9002');
    const { applicantId } = await seedApplicant(mv.vendorId);
    const other = await seedMainVendor('mID9003');
    const { applicantId: otherId } = await seedApplicant(other.vendorId);
    const res = await request(app.getHttpServer())
      .get('/api/v1/vendor/applications').set('Authorization', `Bearer ${mv.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.some((a: any) => a.applicant_id === applicantId)).toBe(true);
    expect(res.body.data.some((a: any) => a.applicant_id === otherId)).toBe(false);
  });

  it('stage 1: main vendor approves → vendor_approved / role_assignment', async () => {
    const mv = await seedMainVendor('mID9004');
    const { applicationId } = await seedApplicant(mv.vendorId);
    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/vendor-approve`)
      .set('Authorization', `Bearer ${mv.token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('vendor_approved');
    expect(res.body.data.stage).toBe('role_assignment');
    const row = await pool.query(`SELECT status, stage FROM vendor_applications WHERE id = $1`, [applicationId]);
    expect(row.rows[0].status).toBe('vendor_approved');
    expect(row.rows[0].stage).toBe('role_assignment');
  });

  it('stage 2: super admin assigns final role → approved, active, role granted', async () => {
    const mv = await seedMainVendor('mID9005');
    const { applicantId, applicationId } = await seedApplicant(mv.vendorId);
    const sa = await seedSuperAdmin();
    await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/vendor-approve`)
      .set('Authorization', `Bearer ${mv.token}`);
    // Applicant still pending before role assignment (no access, MR-3).
    const before = await pool.query(`SELECT status FROM users WHERE id = $1`, [applicantId]);
    expect(before.rows[0].status).toBe('pending');
    // Super Admin assigns the final role.
    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/assign-role`)
      .set('Authorization', `Bearer ${sa.token}`)
      .send({ final_role: 'vendor_admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('approved');
    expect(res.body.data.final_role).toBe('vendor_admin');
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

  it('cannot assign final role before vendor approval → 400 VENDOR_NOT_APPROVED', async () => {
    const mv = await seedMainVendor('mID9006');
    const { applicationId } = await seedApplicant(mv.vendorId);
    const sa = await seedSuperAdmin();
    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/assign-role`)
      .set('Authorization', `Bearer ${sa.token}`)
      .send({ final_role: 'vendor_admin' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VENDOR_NOT_APPROVED');
  });

  it('assign-role rejects an invalid final role → 400 BAD_ROLE', async () => {
    const mv = await seedMainVendor('mID9007');
    const { applicationId } = await seedApplicant(mv.vendorId);
    const sa = await seedSuperAdmin();
    await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/vendor-approve`)
      .set('Authorization', `Bearer ${mv.token}`);
    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/assign-role`)
      .set('Authorization', `Bearer ${sa.token}`)
      .send({ final_role: 'bogus_role' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BAD_ROLE');
  });

  it('main vendor cannot approve another vendor application → 403', async () => {
    const mv = await seedMainVendor('mID9008');
    const other = await seedMainVendor('mID9009');
    const { applicationId } = await seedApplicant(other.vendorId);
    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/vendor-approve`)
      .set('Authorization', `Bearer ${mv.token}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_LINKED_VENDOR');
  });

  it('vendor-admin cannot vendor-approve → 403 (not the linked Main Vendor)', async () => {
    const mv = await seedMainVendor('mID9010');
    const { applicationId } = await seedApplicant(mv.vendorId);
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      ['mID9011', 'V mID9011'],
    );
    const email = `ap-9011-${Date.now()}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, v.rows[0].id],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/vendor-approve`)
      .set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(res.status).toBe(403);
  });

  it('vendor-reject → rejected, applicant stays pending', async () => {
    const mv = await seedMainVendor('mID9012');
    const { applicantId, applicationId } = await seedApplicant(mv.vendorId);
    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/vendor-reject`)
      .set('Authorization', `Bearer ${mv.token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('rejected');
    const user = await pool.query(`SELECT status FROM users WHERE id = $1`, [applicantId]);
    expect(user.rows[0].status).toBe('pending');
  });

  it('super admin override /approve → approved + requested role', async () => {
    const mv = await seedMainVendor('mID9013');
    const { applicantId, applicationId } = await seedApplicant(mv.vendorId);
    const sa = await seedSuperAdmin();
    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/approve`)
      .set('Authorization', `Bearer ${sa.token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('approved');
    const appRow = await pool.query(`SELECT status, final_role FROM vendor_applications WHERE id = $1`, [applicationId]);
    expect(appRow.rows[0].status).toBe('approved');
    expect(appRow.rows[0].final_role).toBe('vendor_admin');
    const user = await pool.query(`SELECT status FROM users WHERE id = $1`, [applicantId]);
    expect(user.rows[0].status).toBe('active');
  });

  it('cannot approve an already-approved application (state machine)', async () => {
    const mv = await seedMainVendor('mID9014');
    const { applicationId } = await seedApplicant(mv.vendorId);
    const sa = await seedSuperAdmin();
    await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/approve`).set('Authorization', `Bearer ${sa.token}`);
    const again = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/approve`).set('Authorization', `Bearer ${sa.token}`);
    expect(again.status).toBe(400);
  });

  it('permission guard: vendor_admin lacks assign_final_role → 403', async () => {
    const mv = await seedMainVendor('mID9015');
    const { applicationId } = await seedApplicant(mv.vendorId);
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      ['mID9016', 'V mID9016'],
    );
    const email = `ap-9016-${Date.now()}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, v.rows[0].id],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const res = await request(app.getHttpServer())
      .post(`/api/v1/vendor/applications/${applicationId}/assign-role`)
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .send({ final_role: 'vendor_admin' });
    expect(res.status).toBe(403);
  });

  it('unauthenticated → 401', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/vendor/applications');
    expect(res.status).toBe(401);
  });

  // ── D-52: malformed `:id` guards (previously pg 22P02 → HTTP 500) ──────────
  it('D-52: garbage :id on every approvals route → 404 APPLICATION_NOT_FOUND, never 500', async () => {
    const sa = await seedSuperAdmin();
    const mv = await seedMainVendor('mID9052');
    const cases: [string, string, Record<string, unknown>][] = [
      ['/api/v1/vendor/applications/not-a-uuid/vendor-approve', mv.token, {}],
      ['/api/v1/vendor/applications/not-a-uuid/vendor-reject', mv.token, {}],
      ['/api/v1/vendor/applications/not-a-uuid/assign-role', sa.token, { final_role: 'vendor_admin' }],
      ['/api/v1/vendor/applications/not-a-uuid/approve', sa.token, {}],
      ['/api/v1/vendor/applications/not-a-uuid/reject', sa.token, {}],
    ];
    for (const [path, token, body] of cases) {
      const res = await request(app.getHttpServer())
        .post(path)
        .set('Authorization', `Bearer ${token}`)
        .send(body);
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('APPLICATION_NOT_FOUND');
    }
  });

  it('D-52: well-formed UNKNOWN uuid still reaches pg → 404 (no over-block)', async () => {
    const sa = await seedSuperAdmin();
    const res = await request(app.getHttpServer())
      .post('/api/v1/vendor/applications/00000000-0000-0000-0000-0000000000ff/approve')
      .set('Authorization', `Bearer ${sa.token}`);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('APPLICATION_NOT_FOUND');
  });
});
