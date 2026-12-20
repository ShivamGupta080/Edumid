import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

const WEBHOOK_SECRET = 'test-webhook-secret-for-e2e';
const signWebhook = (raw: string) => crypto.createHmac('sha256', WEBHOOK_SECRET).update(raw).digest('hex');
const capturedEvent = (eventId: string, paymentId: string, amountPaise: number) => ({
  entity: 'event', id: eventId, type: 'payment.captured',
  payload: { payment: { entity: { id: paymentId, amount: amountPaise, currency: 'INR', status: 'captured' } } },
});

/**
 * M5 — quote-accept → print-order-confirm → production-release → print-start.
 * Four distinct audited actions (§3.7); separate state machines (§2.3).
 */
describe('M5 orders & production (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  }, 60000);
  afterAll(async () => { await app.close(); await pool.end(); });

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
    const email = `or-${vendorCode.toLowerCase()}-${suffix}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const project = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by) VALUES ($1,'P','id_card','draft',$2) RETURNING id`,
      [clientId, u.rows[0].id],
    );
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, projectId: project.rows[0].id as string };
  }

  it('happy path: quote → accept → confirm order → release → start printing (4 audited actions)', async () => {
    const { token, projectId } = await seedVendor('mID8001', 'sc8001');
    const quote = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/quotes`).set('Authorization', `Bearer ${token}`)
      .send({ total_amount: 50000, items: [{ description: '500 ID cards', qty: 500, unit_price: 100 }] });
    expect(quote.status).toBe(201);
    const quoteId = quote.body.data.quote_id;

    const accepted = await request(app.getHttpServer())
      .post(`/api/v1/quotes/${quoteId}/accept`).set('Authorization', `Bearer ${token}`);
    expect(accepted.body.data.status).toBe('accepted');

    const order = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/print-orders`).set('Authorization', `Bearer ${token}`)
      .send({ quote_id: quoteId });
    expect(order.body.data.status).toBe('confirmed');
    // D-09: order_no is now collision-proof — `PO<base-sequence><6 hex>` (the old
    // `count(*)+1` raced to the SAME number under concurrent checkouts and 500'd on
    // print_orders_order_no_key). Still system-generated, unique, never reused.
    expect(order.body.data.order_no).toMatch(/^PO\d+[0-9A-F]{6}$/);
    const orderId = order.body.data.id;

    const released = await request(app.getHttpServer())
      .post(`/api/v1/print-orders/${orderId}/release`).set('Authorization', `Bearer ${token}`);
    expect(released.body.data.status).toBe('released');
    const jobId = released.body.data.job_id;

    const printing = await request(app.getHttpServer())
      .post(`/api/v1/production-jobs/${jobId}/start-printing`).set('Authorization', `Bearer ${token}`);
    expect(printing.body.data.status).toBe('in_progress');

    // all 4 actions audited (append-only audit_events) — scoped to this order
    const audits = await pool.query(
      `SELECT action FROM audit_events WHERE target LIKE 'print_order:${orderId}'
          OR target LIKE 'job:${jobId}' OR action = 'quote.accepted'
       ORDER BY id`,
    );
    const actions = audits.rows.map((r) => r.action);
    expect(actions).toContain('quote.accepted');
    expect(actions).toContain('print_order.confirmed');
    expect(actions).toContain('production.released');
    expect(actions).toContain('production.print_started');
  });

  it('release blocked without a server-verified advance; allowed after verified webhook (C69/C82)', async () => {
    const { token, projectId } = await seedVendor('mID8005', 'sc8005');
    const clientRes = await pool.query('SELECT client_id FROM projects WHERE id = $1', [projectId]);
    const clientId = clientRes.rows[0].client_id;

    // issue an invoice for the client (advance 50% of 100000 = 50000)
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 100000 });
    const invoiceId = inv.body.data.id;

    const quote = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/quotes`).set('Authorization', `Bearer ${token}`)
      .send({ total_amount: 100000 });
    const quoteId = quote.body.data.quote_id;
    await request(app.getHttpServer()).post(`/api/v1/quotes/${quoteId}/accept`).set('Authorization', `Bearer ${token}`);
    const order = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/print-orders`).set('Authorization', `Bearer ${token}`)
      .send({ quote_id: quoteId });
    const orderId = order.body.data.id;

    // no verified advance → release blocked (C69/C82, BR-090)
    const blocked = await request(app.getHttpServer())
      .post(`/api/v1/print-orders/${orderId}/release`).set('Authorization', `Bearer ${token}`);
    expect(blocked.status).toBe(402);
    expect(blocked.body.code).toBe('ADVANCE_NOT_VERIFIED');

    // initiate + server-verify a 50% advance via signed webhook
    // unique-per-run identifiers — a fixed gateway_ref/event_id on a shared dev DB
    // makes the webhook an idempotent duplicate no-op on re-runs (never credits the
    // fresh invoice → release 402). Same hygiene as unique school_code (skill pitfall).
    const gatewayRef = `pay_rel_${Date.now()}`;
    const evtId = `evt_rel_${Date.now()}`;
    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoiceId}/initiate-payment`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 50000, gateway_ref: gatewayRef });
    const raw = JSON.stringify(capturedEvent(evtId, gatewayRef, 5000000));
    await request(app.getHttpServer())
      .post('/api/v1/finance/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', signWebhook(raw))
      .send(raw);

    const released = await request(app.getHttpServer())
      .post(`/api/v1/print-orders/${orderId}/release`).set('Authorization', `Bearer ${token}`);
    expect(released.body.data.status).toBe('released');
  });

  it('QC record with valid/invalid disposition (C31)', async () => {
    const { token, projectId } = await seedVendor('mID8004', 'sc8004');
    const quote = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/quotes`).set('Authorization', `Bearer ${token}`).send({});
    const accepted = await request(app.getHttpServer())
      .post(`/api/v1/quotes/${quote.body.data.quote_id}/accept`).set('Authorization', `Bearer ${token}`);
    const order = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/print-orders`).set('Authorization', `Bearer ${token}`)
      .send({ quote_id: quote.body.data.quote_id });
    const released = await request(app.getHttpServer())
      .post(`/api/v1/print-orders/${order.body.data.id}/release`).set('Authorization', `Bearer ${token}`);
    const jobId = released.body.data.job_id;

    const qc = await request(app.getHttpServer())
      .post(`/api/v1/production-jobs/${jobId}/qc`).set('Authorization', `Bearer ${token}`)
      .send({ failure_code: 'COLOR_MISMATCH', failed_qty: 5, disposition: 'reprint' });
    expect(qc.body.data.disposition).toBe('reprint');

    const bad = await request(app.getHttpServer())
      .post(`/api/v1/production-jobs/${jobId}/qc`).set('Authorization', `Bearer ${token}`)
      .send({ disposition: 'whatever' });
    expect(bad.status).toBe(400);
  });

  it('print-order requires an ACCEPTED quote (bad state blocked)', async () => {
    const { token, projectId } = await seedVendor('mID8002', 'sc8002');
    const quote = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/quotes`).set('Authorization', `Bearer ${token}`).send({ total_amount: 1 });
    const quoteId = quote.body.data.quote_id;
    // try confirming order on a DRAFT quote → blocked
    const po = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/print-orders`).set('Authorization', `Bearer ${token}`)
      .send({ quote_id: quoteId });
    expect(po.status).toBe(400);
    expect(po.body.code).toBe('QUOTE_NOT_ACCEPTED');
  });

  it('cannot accept an already-accepted quote (state machine)', async () => {
    const { token, projectId } = await seedVendor('mID8003', 'sc8003');
    const quote = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/quotes`).set('Authorization', `Bearer ${token}`).send({});
    const quoteId = quote.body.data.quote_id;
    await request(app.getHttpServer()).post(`/api/v1/quotes/${quoteId}/accept`).set('Authorization', `Bearer ${token}`);
    const again = await request(app.getHttpServer())
      .post(`/api/v1/quotes/${quoteId}/accept`).set('Authorization', `Bearer ${token}`);
    expect(again.status).toBe(400);
    expect(again.body.code).toBe('BAD_STATE');
  });
});
