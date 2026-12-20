import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/** C87 webhook signing secret (mirrors RAZORPAY_WEBHOOK_SECRET in tests). */
const WEBHOOK_SECRET = 'test-webhook-secret-for-e2e';

/** HMAC-SHA256 hex over the RAW body — the same formula Razorpay uses. */
function signWebhook(raw: string): string {
  return crypto.createHmac('sha256', WEBHOOK_SECRET).update(raw).digest('hex');
}

/**
 * M6 — invoices + server-verified payments (C8/C81/C87) e2e.
 * Payments are confirmed ONLY by a signed Razorpay webhook (BR-090); the old
 * trust-based confirm-payment endpoint is gone. Tests sign the raw body with
 * the same server-held secret to prove the verification path.
 */
describe('M6 finance (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
    // fresh finance state so list reads aren't polluted by prior runs
    await pool.query('TRUNCATE payments, invoices, wallets, payment_events RESTART IDENTITY CASCADE');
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
    const email = `fin-${vendorCode.toLowerCase()}-${suffix}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, clientId };
  }

  /** Post a Razorpay-style webhook with the raw body signed (HMAC-SHA256). */
  function postWebhook(payload: any) {
    const raw = JSON.stringify(payload);
    return request(app.getHttpServer())
      .post('/api/v1/finance/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', signWebhook(raw))
      .send(raw);
  }

  /** Build a Razorpay `payment.captured` event (amount in paise). */
  function capturedEvent(eventId: string, paymentId: string, amountPaise: number, currency = 'INR') {
    return {
      entity: 'event',
      id: eventId,
      type: 'payment.captured',
      payload: { payment: { entity: { id: paymentId, amount: amountPaise, currency, status: 'captured' } } },
    };
  }

  it('issue invoice → initiate → signed webhook → paid; duplicate event idempotent (C87/BR-090)', async () => {
    const { token, clientId } = await seedVendor('mID9001', 'sc9001');
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`)
      .send({ kind: 'advance', amount: 25000, gst_amount: 4500 });
    expect(inv.status).toBe(201);
    expect(inv.body.data.status).toBe('issued');
    expect(inv.body.data.invoice_no).toMatch(/^INV\d+$/);
    const invoiceId = inv.body.data.id;

    // record server-side intent (pending) — the ONLY vendor-facing step
    const init = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoiceId}/initiate-payment`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 25000, gateway_ref: 'pay_GW_1' });
    expect(init.body.data.status).toBe('pending');

    // gateway confirms via SIGNED webhook (amount in paise = 25000.00 INR)
    const webhook = await postWebhook(capturedEvent('evt_GW_1', 'pay_GW_1', 2500000));
    expect(webhook.status).toBe(200);
    expect(webhook.body.data.status).toBe('processed');
    expect(webhook.body.data.invoice_status).toBe('paid');

    // invoice now paid — read by id from list (authoritative)
    const list = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`);
    const paidInv = list.body.data.find((i: any) => i.id === invoiceId);
    expect(paidInv.status).toBe('paid');

    // payment recorded as verified (C87): successful + verified_at set
    const pay = await pool.query(
      `SELECT status, verified_at IS NOT NULL AS verified FROM payments WHERE invoice_id = $1`,
      [invoiceId],
    );
    expect(pay.rows[0].status).toBe('successful');
    expect(pay.rows[0].verified).toBe(true);

    // duplicate SAME event id → idempotent no-op (no double credit), C87/BR-091
    const dup = await postWebhook(capturedEvent('evt_GW_1', 'pay_GW_1', 2500000));
    expect(dup.body.data.duplicate).toBe(true);
    const payments = await pool.query('SELECT count(*)::int AS n FROM payments WHERE invoice_id = $1', [invoiceId]);
    expect(payments.rows[0].n).toBe(1);
    const invStatus = await pool.query('SELECT status FROM invoices WHERE id = $1', [invoiceId]);
    expect(invStatus.rows[0].status).toBe('paid');
  });

  it('partial payment via webhook → partially_paid; amount mismatch → flagged, not paid', async () => {
    const { token, clientId } = await seedVendor('mID9002', 'sc9002');
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 10000 });
    const invoiceId = inv.body.data.id;

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoiceId}/initiate-payment`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 4000, gateway_ref: 'pay_GW_2' });

    const webhook = await postWebhook(capturedEvent('evt_GW_2', 'pay_GW_2', 400000));
    expect(webhook.body.data.status).toBe('processed');
    expect(webhook.body.data.invoice_status).toBe('partially_paid');

    const list = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`);
    const inv2 = list.body.data.find((i: any) => i.id === invoiceId);
    expect(inv2.status).toBe('partially_paid');

    // amount mismatch (event says 2000, intent was 4000) → flagged, NOT paid
    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoiceId}/initiate-payment`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 4000, gateway_ref: 'pay_GW_2b' });
    const bad = await postWebhook(capturedEvent('evt_GW_2b', 'pay_GW_2b', 200000));
    expect(bad.body.data.status).toBe('flagged');
    expect(bad.body.data.reason).toBe('AMOUNT_CURRENCY_MISMATCH');
    const flaggedPay = await pool.query(
      `SELECT status FROM payments WHERE gateway_ref = $1`, ['pay_GW_2b']);
    expect(flaggedPay.rows[0].status).toBe('pending'); // never marked successful
  });

  it('invalid webhook signature → 401 and does NOT mark invoice successful (BR-090)', async () => {
    const { token, clientId } = await seedVendor('mID9004', 'sc9004');
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 5000 });
    const invoiceId = inv.body.data.id;
    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoiceId}/initiate-payment`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 5000, gateway_ref: 'pay_GW_3' });

    const raw = JSON.stringify(capturedEvent('evt_GW_3', 'pay_GW_3', 500000));
    // signed with the WRONG secret → 401
    const bad = await request(app.getHttpServer())
      .post('/api/v1/finance/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', crypto.createHmac('sha256', 'wrong-secret').update(raw).digest('hex'))
      .send(raw);
    expect(bad.status).toBe(401);
    // missing signature → 401
    const none = await request(app.getHttpServer())
      .post('/api/v1/finance/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .send(raw);
    expect(none.status).toBe(401);

    // invoice NOT marked successful — still issued, payment still pending
    const invStatus = await pool.query('SELECT status FROM invoices WHERE id = $1', [invoiceId]);
    expect(invStatus.rows[0].status).toBe('issued');
    const pay = await pool.query(`SELECT status FROM payments WHERE gateway_ref = $1`, ['pay_GW_3']);
    expect(pay.rows[0].status).toBe('pending');
  });

  it('duplicate payment id via different event → idempotent, no double credit (BR-091)', async () => {
    const { token, clientId } = await seedVendor('mID9005', 'sc9005');
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 8000 });
    const invoiceId = inv.body.data.id;
    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoiceId}/initiate-payment`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 8000, gateway_ref: 'pay_GW_4' });

    await postWebhook(capturedEvent('evt_GW_4', 'pay_GW_4', 800000));
    // same payment id, NEW event id → duplicate, not double-credited
    const again = await postWebhook(capturedEvent('evt_GW_4b', 'pay_GW_4', 800000));
    expect(again.body.data.duplicate).toBe(true);
    const n = await pool.query('SELECT count(*)::int AS n FROM payments WHERE invoice_id = $1', [invoiceId]);
    expect(n.rows[0].n).toBe(1);
    const sum = await pool.query(
      `SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE invoice_id=$1 AND status='successful'`, [invoiceId]);
    expect(Number(sum.rows[0].s)).toBe(8000);
  });

  it('invalid amount → 400; unauth → 401', async () => {
    const { token, clientId } = await seedVendor('mID9003', 'sc9003');
    const bad = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 0 });
    expect(bad.status).toBe(400);
    const unauth = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/invoices`);
    expect(unauth.status).toBe(401);
  });

  /** Build a Razorpay `payment_link.paid` event. The payment entity id (pay_…)
   *  DIFFERS from the link entity id (plink_…) — the R-3 correlation case. */
  function linkPaidEvent(eventId: string, linkId: string, payId: string, amountPaise: number, currency = 'INR') {
    return {
      entity: 'event',
      id: eventId,
      type: 'payment_link.paid',
      payload: {
        payment: { entity: { id: payId, amount: amountPaise, currency, status: 'captured' } },
        payment_link: { entity: { id: linkId, status: 'paid' } },
      },
    };
  }

  it('payment_link.paid correlates by the LINK id (plink_…), not the payment id (R-3)', async () => {
    const { token, clientId } = await seedVendor('mID9006', 'sc9006');
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 30000 });
    const invoiceId = inv.body.data.id;

    // the outbound gateway stores the LINK id as gateway_ref (public.service.ts)
    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoiceId}/initiate-payment`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 30000, gateway_ref: 'plink_LINK1' });

    // webhook: payment.entity.id is pay_LINK1 — a DIFFERENT id space. Only the
    // link id correlates. Must mark paid, not NO_PAYMENT_INTENT.
    const wh = await postWebhook(linkPaidEvent('evt_LINK1', 'plink_LINK1', 'pay_LINK1', 3000000));
    expect(wh.status).toBe(200);
    expect(wh.body.data.status).toBe('processed');
    expect(wh.body.data.invoice_status).toBe('paid');

    const pay = await pool.query(`SELECT status FROM payments WHERE gateway_ref = $1`, ['plink_LINK1']);
    expect(pay.rows[0].status).toBe('successful');
  });

  it('payment_link.paid with NO server intent → flagged NO_PAYMENT_INTENT, never Successful (C87 safe)', async () => {
    const { token, clientId } = await seedVendor('mID9007', 'sc9007');
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 12000 });
    const invoiceId = inv.body.data.id;
    // no initiate-payment for this link — no gateway_ref row exists
    const wh = await postWebhook(linkPaidEvent('evt_LINK2', 'plink_LINK2', 'pay_LINK2', 1200000));
    expect(wh.status).toBe(200);
    expect(wh.body.data.status).toBe('flagged');
    expect(wh.body.data.reason).toBe('NO_PAYMENT_INTENT');
    // invoice stays issued, no successful payment row for the link
    const invStatus = await pool.query('SELECT status FROM invoices WHERE id = $1', [invoiceId]);
    expect(invStatus.rows[0].status).toBe('issued');
    const pay = await pool.query(`SELECT status FROM payments WHERE gateway_ref = $1`, ['plink_LINK2']);
    expect(pay.rows.length).toBe(0);
  });
});
