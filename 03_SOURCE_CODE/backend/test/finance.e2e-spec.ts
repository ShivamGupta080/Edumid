import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';

/** M6 — invoices + server-verified payments (C8/C81/C87) e2e. */
describe('M6 finance (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
    // fresh finance state so list reads aren't polluted by prior runs
    await pool.query('TRUNCATE payments, invoices, wallets RESTART IDENTITY CASCADE');
  });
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
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password });
    return { token: login.body.accessToken as string, clientId };
  }

  it('issue invoice → confirm payment → paid; duplicate callback ignored (C87)', async () => {
    const { token, clientId } = await seedVendor('mID9001', 'sc9001');
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`)
      .send({ kind: 'advance', amount: 25000, gst_amount: 4500 });
    expect(inv.status).toBe(201);
    expect(inv.body.data.status).toBe('issued');
    expect(inv.body.data.invoice_no).toMatch(/^INV\d+$/);
    const invoiceId = inv.body.data.id;

    const pay = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoiceId}/confirm-payment`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 25000, gateway_ref: 'GW-REF-1' });
    expect(pay.body.data.status).toBe('successful');

    // invoice now paid — read by id from list (authoritative)
    const list = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`);
    const paidInv = list.body.data.find((i: any) => i.id === invoiceId);
    expect(paidInv.status).toBe('paid');

    // duplicate gateway_ref → ignored (no double payment), C87
    const dup = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoiceId}/confirm-payment`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 25000, gateway_ref: 'GW-REF-1' });
    expect(dup.body.data.duplicate).toBe(true);
    const payments = await pool.query('SELECT count(*)::int AS n FROM payments WHERE invoice_id = $1', [invoiceId]);
    expect(payments.rows[0].n).toBe(1);
  });

  it('partial payment → partially_paid', async () => {
    const { token, clientId } = await seedVendor('mID9002', 'sc9002');
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 10000 });
    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${inv.body.data.id}/confirm-payment`).set('Authorization', `Bearer ${token}`)
      .send({ amount: 4000, gateway_ref: 'GW-REF-2' });
    const list = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/invoices`).set('Authorization', `Bearer ${token}`);
    const inv2 = list.body.data.find((i: any) => i.id === inv.body.data.id);
    expect(inv2.status).toBe('partially_paid');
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
});
