import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * J3 — Reprint journey (role → real business endpoint → real persistence).
 * PRS §3.7 C1/C8/C31/C38/C57: a school-origin reprint is raised by a school-side
 * requester, school-approved (C1 two-stage, reprint.school_approve), resolved by a
 * vendor-side approver (C38 liability + C57 price), released to production as a
 * linked reprint sub-batch (C8=A), and billed only after the school confirms the
 * charge (C57). Every transition is audited (reprint_audit) and persisted.
 *
 * Driven against the REAL HTTP surface (supertest) with REAL login tokens and
 * asserted against REAL DB rows (reprint_requests + reprint_audit +
 * production_jobs) — not mocks.
 */
describe('J3 reprint journey: submit → school-approve → resolve → release → bill (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5433/edumid' });
  }, 60000);
  afterAll(async () => { await app.close(); await pool.end(); });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  /** Vendor (sub_vendor) + client + vendor_admin token. */
  async function seedVendor(schoolCode: string) {
    const suffix = Date.now();
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`jr-${schoolCode}`, `V ${schoolCode}`],
    );
    const vendorId = v.rows[0].id as string;
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, servicing_vendor_id, status)
       VALUES ($1,$2,$3,$3,'active') RETURNING id`,
      [`${schoolCode}-${suffix}-${Math.floor(Math.random() * 1e6)}`, 'Journey School', vendorId],
    );
    const clientId = c.rows[0].id as string;
    const email = uniqueEmail('jrv');
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Vendor Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, await roleId('vendor_admin')]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, vendorId, clientId, userId: u.rows[0].id as string };
  }

  /** School-side user (client-scoped token). */
  async function seedSchoolUser(clientId: string, roleKey: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId };
  }

  /** Project + print_order (confirmed) that the reprint references (C31 order NOT NULL). */
  async function seedConfirmedOrder(clientId: string, vendorToken: string, createdBy: string) {
    const project = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,'Journey Project','id_card','active',$2) RETURNING id`,
      [clientId, createdBy],
    );
    const projectId = project.rows[0].id as string;
    const quote = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/quotes`).set('Authorization', `Bearer ${vendorToken}`)
      .send({ total_amount: 50000, items: [{ description: '500 ID cards', qty: 500, unit_price: 100 }] });
    expect(quote.status).toBe(201);
    const quoteId = quote.body.data.quote_id;
    await request(app.getHttpServer()).post(`/api/v1/quotes/${quoteId}/accept`).set('Authorization', `Bearer ${vendorToken}`);
    const order = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/print-orders`).set('Authorization', `Bearer ${vendorToken}`)
      .send({ quote_id: quoteId });
    expect(order.body.data.status).toBe('confirmed');
    return { orderId: order.body.data.id as string, projectId };
  }

  async function seedStudent(clientId: string) {
    const r = await pool.query(
      `INSERT INTO students (client_id, admission_no, roll_no, full_name, status) VALUES ($1,$2,1,'Ada Lovelace','active') RETURNING id`,
      [clientId, `JR-${Date.now()}-${Math.floor(Math.random() * 1e6)}`],
    );
    return r.rows[0].id as string;
  }

  /** C57: a platform reprint rate must exist or a school-responsible resolve 400s. */
  async function seedPlatformRate(unitPrice: number) {
    await pool.query(
      `INSERT INTO reprint_rates (scope, vendor_id, unit_price, max_price, set_by, active)
       VALUES ('platform', NULL, $1, $2, NULL, TRUE)`,
      [unitPrice, unitPrice * 2],
    );
  }

  it('J3 happy path: pending → school-approve → resolve(billable) → in_production → billed', async () => {
    const { token: vendorToken, clientId, userId } = await seedVendor('jrA');
    const { orderId } = await seedConfirmedOrder(clientId, vendorToken, userId);
    const studentId = await seedStudent(clientId);
    const principal = await seedSchoolUser(clientId, 'school_admin');
    await seedPlatformRate(50);

    // 1. Principal raises a school-origin reprint (channel defaults to 'app').
    const created = await request(app.getHttpServer())
      .post('/api/v1/reprint').set('Authorization', `Bearer ${principal.token}`)
      .send({ order_id: orderId, original_student_id: studentId, reason: 'school_data_error', quantity: 2 });
    expect(created.status).toBe(201);
    const reprintId = created.body.data.id;
    expect(created.body.data.status).toBe('pending');
    expect(created.body.data.request_channel).toBe('app');

    // 2. C1 two-stage: a school-origin reprint CANNOT be resolved before school-approve.
    const early = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/resolve`).set('Authorization', `Bearer ${vendorToken}`)
      .send({ decision: 'approved' });
    expect(early.status).toBe(403);
    expect(early.body.code).toBe('SCHOOL_APPROVAL_REQUIRED');

    // 3. Principal school-approves (reprint.school_approve).
    const approved = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/school-approve`).set('Authorization', `Bearer ${principal.token}`)
      .send({ note: 'verified data error' });
    expect(approved.status).toBe(200);
    expect(approved.body.data.school_approved_at).not.toBeNull();
    // idempotency guard: a second school-approve is rejected.
    const again = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/school-approve`).set('Authorization', `Bearer ${principal.token}`)
      .send({});
    expect(again.status).toBe(400);
    expect(again.body.code).toBe('ALREADY_SCHOOL_APPROVED');

    // 4. Vendor resolves → school responsibility; billable ONLY once charge communicated (C57).
    const notCommunicated = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/resolve`).set('Authorization', `Bearer ${vendorToken}`)
      .send({ decision: 'approved' });
    expect(notCommunicated.status).toBe(200);
    expect(notCommunicated.body.data.charge_responsibility).toBe('school');
    expect(notCommunicated.body.data.billable).toBe(false); // school not yet told the charge
    expect(notCommunicated.body.data.unit_price).toBe(50);
    expect(notCommunicated.body.data.total_charge).toBe(100); // 50 × 2

    // 5. Not billable yet → billing blocked (C57).
    const earlyBill = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/bill`).set('Authorization', `Bearer ${vendorToken}`)
      .send({ school_confirmed: true });
    expect(earlyBill.status).toBe(400);
    expect(earlyBill.body.code).toBe('NOT_BILLABLE');

    // 6. Re-resolve WITH charge_communicated → billable (audited as an adjustment, C31).
    const communicated = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/resolve`).set('Authorization', `Bearer ${vendorToken}`)
      .send({ decision: 'approved', charge_communicated: true });
    expect(communicated.status).toBe(200);
    expect(communicated.body.data.billable).toBe(true);

    // 7. C8=A release to production → linked reprint sub-batch (production_jobs row).
    const released = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/release-production`).set('Authorization', `Bearer ${vendorToken}`);
    expect(released.status).toBe(200);
    expect(released.body.data.status).toBe('in_production');
    const subbatchId = released.body.data.subbatch_id as string;
    const job = await pool.query('SELECT print_order_id, reprint_id, status FROM production_jobs WHERE id = $1', [subbatchId]);
    expect(job.rows[0].reprint_id).toBe(reprintId);
    expect(job.rows[0].print_order_id).toBe(orderId);
    expect(job.rows[0].status).toBe('released');
    // double-release blocked (no longer 'approved').
    const reRelease = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/release-production`).set('Authorization', `Bearer ${vendorToken}`);
    expect(reRelease.status).toBe(400);
    expect(reRelease.body.code).toBe('NOT_APPROVED');

    // 8. C57 bill after school confirms → status billed.
    const billed = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/bill`).set('Authorization', `Bearer ${vendorToken}`)
      .send({ school_confirmed: true });
    expect(billed.status).toBe(200);
    expect(billed.body.data.status).toBe('billed');

    // PERSISTENCE: the terminal DB row reflects the full journey.
    const row = (await pool.query('SELECT * FROM reprint_requests WHERE id = $1', [reprintId])).rows[0];
    expect(row.status).toBe('billed');
    expect(row.charge_responsibility).toBe('school');
    expect(row.billable).toBe(true);
    expect(Number(row.total_charge)).toBe(100);
    expect(row.school_approved_at).not.toBeNull();
    expect(row.billed_at).not.toBeNull();
    expect(row.linked_subbatch_id).toBe(subbatchId);

    // AUDIT: every transition recorded (create/approve/adjustment/production.release/bill).
    const audits = await pool.query('SELECT action FROM reprint_audit WHERE reprint_id = $1 ORDER BY created_at, action', [reprintId]);
    const actions = audits.rows.map((r) => r.action);
    expect(actions).toContain('create');
    expect(actions).toContain('school.approve');
    expect(actions).toContain('approve');
    expect(actions).toContain('adjustment');
    expect(actions).toContain('production.release');
    expect(actions).toContain('bill');
  }, 60000);

  it('J3 free replacement: production_defect resolves vendor-responsible and is NEVER billable', async () => {
    const { token: vendorToken, clientId, userId } = await seedVendor('jrB');
    const { orderId } = await seedConfirmedOrder(clientId, vendorToken, userId);
    const studentId = await seedStudent(clientId);
    const principal = await seedSchoolUser(clientId, 'school_admin');

    const created = await request(app.getHttpServer())
      .post('/api/v1/reprint').set('Authorization', `Bearer ${principal.token}`)
      .send({ order_id: orderId, original_student_id: studentId, reason: 'production_defect', quantity: 1 });
    expect(created.status).toBe(201);
    const reprintId = created.body.data.id;

    await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/school-approve`).set('Authorization', `Bearer ${principal.token}`)
      .send({});
    const resolved = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/resolve`).set('Authorization', `Bearer ${vendorToken}`)
      .send({ decision: 'approved', charge_communicated: true });
    expect(resolved.status).toBe(200);
    // C38: production defect → vendor responsibility, FREE to the school.
    expect(resolved.body.data.charge_responsibility).toBe('vendor');
    expect(resolved.body.data.billable).toBe(false);

    // billing a free replacement is blocked even with school confirmation.
    const bill = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/bill`).set('Authorization', `Bearer ${vendorToken}`)
      .send({ school_confirmed: true });
    expect(bill.status).toBe(400);
    expect(bill.body.code).toBe('NOT_BILLABLE');

    const row = (await pool.query('SELECT status, charge_responsibility, billable FROM reprint_requests WHERE id = $1', [reprintId])).rows[0];
    expect(row.status).toBe('approved');
    expect(row.charge_responsibility).toBe('vendor');
    expect(row.billable).toBe(false);
  }, 60000);

  it('J3 requester-only cancel (C6=A): a pending reprint can be cancelled by its requester', async () => {
    const { token: vendorToken, clientId, userId } = await seedVendor('jrC');
    const { orderId } = await seedConfirmedOrder(clientId, vendorToken, userId);
    const studentId = await seedStudent(clientId);
    const principal = await seedSchoolUser(clientId, 'school_admin');

    const created = await request(app.getHttpServer())
      .post('/api/v1/reprint').set('Authorization', `Bearer ${principal.token}`)
      .send({ order_id: orderId, original_student_id: studentId, reason: 'duplicate_request', quantity: 1 });
    const reprintId = created.body.data.id;

    // a non-requester school user cannot cancel — but here the principal IS the requester.
    const cancelled = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/cancel`).set('Authorization', `Bearer ${principal.token}`)
      .send({ cancel_reason: 'raised in error' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('cancelled');

    // a cancelled reprint cannot be resolved.
    const resolve = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${reprintId}/resolve`).set('Authorization', `Bearer ${vendorToken}`)
      .send({ decision: 'approved' });
    expect(resolve.status).toBe(400);
    expect(resolve.body.code).toBe('CANCELLED');
  }, 60000);
});