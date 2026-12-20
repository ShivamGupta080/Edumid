import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * #6 — Dispatch & delivery (C46/C26/C10) e2e.
 * Full chain: order released → PM marks Ready for Dispatch → dispatch staff
 * record courier/tracking (partial) → tracking update → Principal confirms
 * full receipt → Teacher confirms student-wise distribution → order closed.
 */
describe('M6 dispatch & delivery (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:**@localhost:5432/edumid' });
  }, 60000);
  afterAll(async () => { await app.close(); await pool.end(); });

  /** Vendor (vendor_admin) + client + project — owns the order side. */
  async function seedVendor(vendorCode: string, schoolCode: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `V ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const suffix = Date.now();
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${schoolCode}-${suffix}`, `School`, vendorId],
    );
    const clientId = c.rows[0].id as string;
    const email = `${vendorCode.toLowerCase()}-${suffix}@test.com`;
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'VendorAdmin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), await argon2.hash(password), vendorId],
    );
    await pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE key='vendor_admin' ON CONFLICT DO NOTHING`,
      [u.rows[0].id],
    );
    const project = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by) VALUES ($1,'P','id_card','draft',$2) RETURNING id`,
      [clientId, u.rows[0].id],
    );
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    if (!login.body?.accessToken) throw new Error(`vendor login failed: ${login.status}`);
    return { token: login.body.accessToken as string, projectId: project.rows[0].id as string, clientId, vendorId };
  }

  /** Production Manager for the same vendor — marks ready + dispatches. */
  async function seedPM(vendorId: string, tag: string) {
    const email = `pm-${tag}-${Date.now()}@test.com`;
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'PM','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), await argon2.hash(password), vendorId],
    );
    await pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE key='production_manager' ON CONFLICT DO NOTHING`,
      [u.rows[0].id],
    );
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string };
  }

  /** Principal (school_admin) for the school client — confirms receipt. */
  async function seedPrincipal(clientId: string, tag: string) {
    const email = `pr-${tag}-${Date.now()}@test.com`;
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,'Principal','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), await argon2.hash(password), clientId],
    );
    await pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE key='school_admin' ON CONFLICT DO NOTHING`,
      [u.rows[0].id],
    );
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string };
  }

  /** Teacher for the school client — confirms distribution. */
  async function seedTeacher(clientId: string, tag: string) {
    const email = `tc-${tag}-${Date.now()}@test.com`;
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,'Teacher','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), await argon2.hash(password), clientId],
    );
    await pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE key='teacher' ON CONFLICT DO NOTHING`,
      [u.rows[0].id],
    );
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string };
  }

  /** Build a released order with a known quantity (quote qty). */
  async function seedReleasedOrder(token: string, projectId: string, qty: number) {
    const quote = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/quotes`).set('Authorization', `Bearer ${token}`)
      .send({ total_amount: qty * 100, items: [{ description: `${qty} cards`, qty, unit_price: 100 }] });
    if (!quote.body?.data?.quote_id) {
      throw new Error(`quote creation failed: ${quote.status}`);
    }
    const quoteId = quote.body.data.quote_id;
    await request(app.getHttpServer()).post(`/api/v1/quotes/${quoteId}/accept`).set('Authorization', `Bearer ${token}`);
    const order = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/print-orders`).set('Authorization', `Bearer ${token}`)
      .send({ quote_id: quoteId });
    const orderId = order.body.data.id;
    await request(app.getHttpServer())
      .post(`/api/v1/print-orders/${orderId}/release`).set('Authorization', `Bearer ${token}`);
    return orderId as string;
  }

  it('full chain: ready-for-dispatch → partial dispatch → tracking → full receipt → distribute → closed', async () => {
    const vendor = await seedVendor('mID7001', 'sc7001');
    const pm = await seedPM(vendor.vendorId, '7001');
    const principal = await seedPrincipal(vendor.clientId, '7001');
    const teacher = await seedTeacher(vendor.clientId, '7001');

    const orderId = await seedReleasedOrder(vendor.token, vendor.projectId, 100);

    // 1. PM marks Ready for Dispatch.
    const ready = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/ready-for-dispatch`).set('Authorization', `Bearer ${pm.token}`)
      .send({ packed_qty: 100, dispatch_docs: { invoice: true } });
    expect(ready.status).toBe(201);
    expect(ready.body.data.status).toBe('ready_for_dispatch');

    // 2. Partial dispatch: 60 via VRL.
    const d1 = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/dispatch`).set('Authorization', `Bearer ${pm.token}`)
      .send({ channel: 'VRL', carrier_name: 'VRL Logistics', tracking_no: 'VRL-123', qty: 60, receiver_type: 'principal' });
    expect(d1.status).toBe(201);
    expect(d1.body.data.status).toBe('partially_dispatched');
    expect(d1.body.data.dispatched_qty).toBe(60);
    expect(d1.body.data.pending_qty).toBe(40);

    // 3. Remaining 40 via Shiprocket (API scope — manual fallback when disabled).
    const d2 = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/dispatch`).set('Authorization', `Bearer ${pm.token}`)
      .send({ channel: 'SHIPROCKET', carrier_name: 'Shiprocket', qty: 40 });
    expect(d2.status).toBe(201);
    expect(d2.body.data.status).toBe('dispatched');

    // 4. Shipments listed (order now dispatched).
    const list = await request(app.getHttpServer())
      .get(`/api/v1/orders/${orderId}/shipments`).set('Authorization', `Bearer ${pm.token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(2  );
    const s1 = list.body.data.find((s: any) => s.channel_code === 'VRL');
    expect(s1.tracking_no).toBe('VRL-123');

    // 5. Vendor updates tracking (in_transit).
    await request(app.getHttpServer())
      .patch(`/api/v1/orders/shipments/${s1.id}/tracking`).set('Authorization', `Bearer ${pm.token}`)
      .send({ status: 'in_transit', courier_status: 'In Transit' });

    // 6. Principal confirms full receipt of shipment 1.
    const rec = await request(app.getHttpServer())
      .post(`/api/v1/orders/shipments/${s1.id}/receipt`).set('Authorization', `Bearer ${principal.token}`)
      .send({ action: 'confirm_full', level: 'principal' });
    expect(rec.status).toBe(201);
    expect(rec.body.data.action).toBe('confirm_full');

    // 7. Principal confirms full receipt of shipment 2 → order delivered.
    const s2 = list.body.data.find((s: any) => s.channel_code === 'SHIPROCKET');
    const rec2 = await request(app.getHttpServer())
      .post(`/api/v1/orders/shipments/${s2.id}/receipt`).set('Authorization', `Bearer ${principal.token}`)
      .send({ action: 'confirm_full', level: 'principal' });
    expect(rec2.body.data.order_status).toBe('delivered');

    // 8. Teacher distributes all 100 student-wise → order closed (C26).
    const dist = await request(app.getHttpServer())
      .post(`/api/v1/orders/shipments/${s1.id}/receipt`).set('Authorization', `Bearer ${teacher.token}`)
      .send({ action: 'distribute', level: 'teacher', qty: 60 });
    expect(dist.status).toBe(201);
    const dist2 = await request(app.getHttpServer())
      .post(`/api/v1/orders/shipments/${s2.id}/receipt`).set('Authorization', `Bearer ${teacher.token}`)
      .send({ action: 'distribute', level: 'teacher', qty: 40 });
    expect(dist2.body.data.order_status).toBe('closed');

    // 9. Audit trail recorded (dispatch.mark_ready, dispatch.recorded, receipt.*).
    const audits = await pool.query(
      `SELECT action FROM audit_events WHERE target LIKE 'print_order:${orderId}' OR target LIKE 'shipment:%' ORDER BY id`,
    );
    const actions = audits.rows.map((r) => r.action);
    expect(actions).toContain('dispatch.mark_ready');
    expect(actions).toContain('dispatch.recorded');
    expect(actions).toContain('receipt.confirmed_full');
    expect(actions).toContain('receipt.distributed');
    expect(actions).toContain('order.closed');
  });

  it('partial dispatch cannot exceed remaining qty → 400 BAD_QTY', async () => {
    const vendor = await seedVendor('mID7002', 'sc7002');
    const pm = await seedPM(vendor.vendorId, '7002');
    const orderId = await seedReleasedOrder(vendor.token, vendor.projectId, 50);
    await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/ready-for-dispatch`).set('Authorization', `Bearer ${pm.token}`)
      .send({});
    const over = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/dispatch`).set('Authorization', `Bearer ${pm.token}`)
      .send({ channel: 'COURIER', qty: 999 });
    expect(over.status).toBe(400);
    expect(over.body.code).toBe('BAD_QTY');
  });

  it('mark-ready blocked while QC has failed quantities (C31/C46)', async () => {
    const vendor = await seedVendor('mID7003', 'sc7003');
    const pm = await seedPM(vendor.vendorId, '7003');
    const orderId = await seedReleasedOrder(vendor.token, vendor.projectId, 30);
    // record a scrap QC → blocks dispatch
    const job = await pool.query(`SELECT id FROM production_jobs WHERE print_order_id = $1`, [orderId]);
    await request(app.getHttpServer())
      .post(`/api/v1/production-jobs/${job.rows[0].id}/qc`).set('Authorization', `Bearer ${pm.token}`)
      .send({ failure_code: 'MISALIGNED', failed_qty: 3, disposition: 'scrap' });
    const ready = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/ready-for-dispatch`).set('Authorization', `Bearer ${pm.token}`)
      .send({});
    expect(ready.status).toBe(400);
    expect(ready.body.code).toBe('QC_BLOCKING');
  });

  it('vendor_admin cannot mark ready (no dispatch.mark_ready) → 403', async () => {
    const vendor = await seedVendor('mID7004', 'sc7004');
    const orderId = await seedReleasedOrder(vendor.token, vendor.projectId, 10);
    const ready = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/ready-for-dispatch`).set('Authorization', `Bearer ${vendor.token}`)
      .send({});
    expect(ready.status).toBe(403);
  });

  it('unauthenticated → 401', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/orders/00000000-0000-0000-0000-000000000000/shipments');
    expect(res.status).toBe(401);
  });
});
