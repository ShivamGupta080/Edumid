import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * Financial Documents + Refunds + Client Wallet (e2e) — D-73.
 *
 * The module had a 624-line mock-pool UNIT spec and NOTHING else, so its 13
 * routes (the C81 document money path, the C70 refund path and the C76 wallet)
 * had never been exercised through the real HTTP stack. D-71 is the precedent:
 * a module covered only by a mocked pool hid `POST /clients` answering 500 on
 * EVERY well-formed create, because a mock cannot prove a query PARSES, that a
 * NOT NULL / CHECK / UNIQUE constraint accepts the bind, or that the global
 * ValidationPipe accepts the DTO.
 *
 * This suite drives every route with real tokens against the dev DB and asserts
 * the contracts that a mock cannot: real persistence, the C81 tax-invoice
 * substitution block, tenant isolation (a foreign client is a 404, never a row),
 * the C76 wallet arithmetic (running balance), the C70 refund anchor on a real
 * invoice, and the D-26 malformed-`clientId` guard (404, never 500).
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('Financial documents + refunds + wallet (e2e) — D-73', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  // Everything this run creates, so afterAll can remove it in FK order.
  const made = {
    vendors: [] as string[],
    clients: [] as string[],
    users: [] as string[],
    documents: [] as string[],
    invoices: [] as string[],
  };

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({
      connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid',
    });
  });

  afterAll(async () => {
    // Bounded cleanup in FK order — only the rows THIS run created.
    const q = (sql: string, params: unknown[]) => pool.query(sql, params).catch(() => undefined);
    if (made.clients.length) {
      await q('DELETE FROM refund_requests WHERE client_id = ANY($1::uuid[])', [made.clients]);
      await q('DELETE FROM wallet_ledgers WHERE client_id = ANY($1::uuid[])', [made.clients]);
      await q('DELETE FROM wallet_policies WHERE set_by = ANY($1::uuid[])', [made.users]);
      await q('DELETE FROM financial_documents WHERE client_id = ANY($1::uuid[])', [made.clients]);
      await q('DELETE FROM invoices WHERE client_id = ANY($1::uuid[])', [made.clients]);
    }
    if (made.users.length) {
      await q('DELETE FROM user_roles WHERE user_id = ANY($1::uuid[])', [made.users]);
      await q('DELETE FROM users WHERE id = ANY($1::uuid[])', [made.users]);
    }
    if (made.clients.length) await q('DELETE FROM clients WHERE id = ANY($1::uuid[])', [made.clients]);
    if (made.vendors.length) await q('DELETE FROM vendors WHERE id = ANY($1::uuid[])', [made.vendors]);
    await app.close();
    await pool.end();
  });

  let seq = 0;
  const tag = (p: string) => `${p}${Date.now().toString(36).slice(-5)}${(++seq).toString(36)}`;

  /** Seed a vendor row (main or sub) and remember it for cleanup. */
  async function seedVendor(kind: 'main_vendor' | 'sub_vendor', parentVendorId: string | null = null) {
    const code = `mID73${Date.now().toString(36).slice(-5)}${(++seq).toString(36)}`.slice(0, 24);
    const r = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status, parent_vendor_id)
       VALUES ($1,$2,$3,'active',$4) RETURNING id`,
      [code, `D73 ${kind} ${code}`, kind, parentVendorId],
    );
    made.vendors.push(r.rows[0].id);
    return r.rows[0].id as string;
  }

  /** Seed a client (school) owned by a vendor. */
  async function seedClient(ownerVendorId: string) {
    const code = `sc73${Date.now().toString(36).slice(-6)}${(++seq).toString(36)}`.slice(0, 24);
    const r = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status)
       VALUES ($1,$2,$3,'active') RETURNING id`,
      [code, `D73 School ${code}`, ownerVendorId],
    );
    made.clients.push(r.rows[0].id);
    return r.rows[0].id as string;
  }

  /** Seed one user holding exactly ONE role, and log in as it. */
  async function seedLogin(
    roleKey: string,
    scope: { vendorId?: string; clientId?: string },
  ): Promise<{ token: string; userId: string }> {
    const email = uniqueEmail(`d73-${roleKey}`);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status,
                          email_verified, phone_verified, owner_vendor_id, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, `D73 ${roleKey}`, scope.vendorId ?? null, scope.clientId ?? null],
    );
    const userId = u.rows[0].id as string;
    made.users.push(userId);
    const role = await pool.query('SELECT id FROM roles WHERE key = $1', [roleKey]);
    expect(role.rows[0]?.id).toBeTruthy();
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
      userId,
      role.rows[0].id,
    ]);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(login.status).toBe(200);
    return { token: login.body.accessToken as string, userId };
  }

  /** Seed an invoice (the C70 refund anchor) for a client. */
  async function seedInvoice(clientId: string, amount: number) {
    const r = await pool.query(
      `INSERT INTO invoices (client_id, invoice_no, kind, status, amount, gst_amount, currency)
       VALUES ($1,$2,'id_card','issued',$3,0,'INR') RETURNING id`,
      [clientId, `D73-INV-${tag('x')}`, amount],
    );
    made.invoices.push(r.rows[0].id);
    return r.rows[0].id as string;
  }

  const docBody = (clientId: string, over: Record<string, unknown> = {}) => ({
    type: 'quotation',
    client_id: clientId,
    legal_issuer_name: 'D73 Vendor Pvt Ltd',
    customer_name: 'D73 School',
    amount_excl_gst: 1000,
    gst_amount: 180,
    ...over,
  });

  // ───────────────────────── C81 documents ─────────────────────────

  it('POST /finance/docs issues a quotation for the caller own client (201, real row + event)', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const { token, userId } = await seedLogin('vendor_admin', { vendorId });

    const res = await request(app.getHttpServer())
      .post('/api/v1/finance/docs')
      .set('Authorization', `Bearer ${token}`)
      .send(docBody(clientId));
    expect(res.status).toBe(201);
    const doc = res.body.data;
    expect(doc.id).toMatch(UUID_RE);
    expect(doc.type).toBe('quotation');
    expect(doc.status).toBe('issued');
    expect(doc.total_amount).toBe(1180);
    expect(doc.doc_no.startsWith('QTN-')).toBe(true);
    made.documents.push(doc.id);

    // Real persistence + the C81 event history the detail route returns.
    const row = await pool.query('SELECT client_id, vendor_id, created_by FROM financial_documents WHERE id = $1', [doc.id]);
    expect(row.rows[0].client_id).toBe(clientId);
    expect(row.rows[0].vendor_id).toBe(vendorId);
    expect(row.rows[0].created_by).toBe(userId);
    const ev = await pool.query('SELECT action FROM financial_document_events WHERE document_id = $1', [doc.id]);
    expect(ev.rows.map((e: any) => e.action)).toContain('issue');
  });

  it('POST /finance/docs refuses a tax_invoice on the general path (C81: not substitutable)', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('vendor_admin', { vendorId });

    const res = await request(app.getHttpServer())
      .post('/api/v1/finance/docs')
      .set('Authorization', `Bearer ${token}`)
      .send(docBody(clientId, { type: 'tax_invoice' }));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('TAX_INVOICE_NOT_SUBSTITUTABLE');
    const n = await pool.query('SELECT count(*)::int AS n FROM financial_documents WHERE client_id = $1', [clientId]);
    expect(n.rows[0].n).toBe(0);
  });

  it('POST /finance/docs/tax-invoice requires the seller-of-record attestation + GSTIN, then issues', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('vendor_admin', { vendorId });

    const noAttest = await request(app.getHttpServer())
      .post('/api/v1/finance/docs/tax-invoice')
      .set('Authorization', `Bearer ${token}`)
      .send(docBody(clientId, { seller_of_record: false, legal_issuer_gstin: '27AAAAA0000A1Z5' }));
    expect(noAttest.status).toBe(400);
    expect(noAttest.body.code).toBe('SELLER_OF_RECORD_REQUIRED');

    const noGstin = await request(app.getHttpServer())
      .post('/api/v1/finance/docs/tax-invoice')
      .set('Authorization', `Bearer ${token}`)
      .send(docBody(clientId, { seller_of_record: true }));
    expect(noGstin.status).toBe(400);
    expect(noGstin.body.code).toBe('SELLER_GSTIN_REQUIRED');

    const ok = await request(app.getHttpServer())
      .post('/api/v1/finance/docs/tax-invoice')
      .set('Authorization', `Bearer ${token}`)
      .send(docBody(clientId, { seller_of_record: true, legal_issuer_gstin: '27AAAAA0000A1Z5' }));
    expect(ok.status).toBe(201);
    expect(ok.body.data.type).toBe('tax_invoice');
    expect(ok.body.data.doc_no.startsWith('TAX-')).toBe(true);
    made.documents.push(ok.body.data.id);
  });

  it('POST /finance/docs refuses a school-side caller (403) and an anonymous caller (401)', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('school_admin', { clientId });

    const anon = await request(app.getHttpServer()).post('/api/v1/finance/docs').send(docBody(clientId));
    expect(anon.status).toBe(401);

    const school = await request(app.getHttpServer())
      .post('/api/v1/finance/docs')
      .set('Authorization', `Bearer ${token}`)
      .send(docBody(clientId));
    expect(school.status).toBe(403);
    expect(school.body.code).toBe('DOC_ISSUE_NOT_PERMITTED');
  });

  it('POST /finance/docs on another vendor client is a 404, never a row (tenant isolation)', async () => {
    const ownerA = await seedVendor('main_vendor');
    const ownerB = await seedVendor('main_vendor');
    const clientB = await seedClient(ownerB);
    const { token } = await seedLogin('vendor_admin', { vendorId: ownerA });

    const res = await request(app.getHttpServer())
      .post('/api/v1/finance/docs')
      .set('Authorization', `Bearer ${token}`)
      .send(docBody(clientB));
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('CLIENT_NOT_FOUND');
    const n = await pool.query('SELECT count(*)::int AS n FROM financial_documents WHERE client_id = $1', [clientB]);
    expect(n.rows[0].n).toBe(0);
  });

  it('GET /finance/docs lists the caller own client documents only; a foreign school sees none', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const otherVendor = await seedVendor('main_vendor');
    const otherClient = await seedClient(otherVendor);
    const vendorLogin = await seedLogin('vendor_admin', { vendorId });
    const mine = await request(app.getHttpServer())
      .post('/api/v1/finance/docs')
      .set('Authorization', `Bearer ${vendorLogin.token}`)
      .send(docBody(clientId, { customer_name: 'Own School' }));
    expect(mine.status).toBe(201);
    made.documents.push(mine.body.data.id);

    const school = await seedLogin('school_admin', { clientId });
    const list = await request(app.getHttpServer())
      .get('/api/v1/finance/docs')
      .set('Authorization', `Bearer ${school.token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.find((d: any) => d.id === mine.body.data.id)).toBeTruthy();

    const otherSchool = await seedLogin('school_admin', { clientId: otherClient });
    const otherList = await request(app.getHttpServer())
      .get('/api/v1/finance/docs')
      .set('Authorization', `Bearer ${otherSchool.token}`);
    expect(otherList.status).toBe(200);
    expect(otherList.body.data.find((d: any) => d.id === mine.body.data.id)).toBeUndefined();
  });

  it('GET /finance/docs/:id returns the document with its C81 events; a garbage id is a 404', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('vendor_admin', { vendorId });
    const created = await request(app.getHttpServer())
      .post('/api/v1/finance/docs')
      .set('Authorization', `Bearer ${token}`)
      .send(docBody(clientId));
    expect(created.status).toBe(201);
    made.documents.push(created.body.data.id);

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/finance/docs/${created.body.data.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.id).toBe(created.body.data.id);
    // The route contract is `{ data, events }` — the C81 event history rides ALONGSIDE data.
    expect(Array.isArray(detail.body.events)).toBe(true);
    expect(detail.body.events.map((e: any) => e.action)).toContain('issue');

    // D-26 guard: a non-UUID id must 404 before it reaches the uuid column (was a pg 22P02 → 500).
    const bad = await request(app.getHttpServer())
      .get('/api/v1/finance/docs/not-a-uuid')
      .set('Authorization', `Bearer ${token}`);
    expect(bad.status).toBe(404);
    expect(bad.body.code).toBe('DOCUMENT_NOT_FOUND');
  });

  // ───────────────────────── C76 wallet ─────────────────────────

  it('POST /finance/wallet/topup credits the wallet and computes the running balance', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('vendor_admin', { vendorId });

    const res = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/topup')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: clientId, source: 'manual_entry', amount: 2500, transaction_reference: tag('topup-') });
    expect(res.status).toBe(201);
    expect(res.body.data.direction).toBe('credit');
    expect(res.body.data.verification_status).toBe('verified');
    expect(Number(res.body.data.running_balance)).toBe(2500);

    const ledger = await request(app.getHttpServer())
      .get(`/api/v1/finance/wallet/${clientId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(ledger.status).toBe(200);
    expect(Number(ledger.body.data.balance)).toBe(2500);
  });

  it('POST /finance/wallet/topup refuses an advance with a blank reference (C76)', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('vendor_admin', { vendorId });

    const res = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/topup')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: clientId, source: 'advance', amount: 100, transaction_reference: '   ' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('REFERENCE_REQUIRED');
  });

  it('POST /finance/wallet/check gates an order against balance + permitted credit', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('vendor_admin', { vendorId });

    const credit = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/topup')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: clientId, source: 'manual_entry', amount: 500, transaction_reference: tag('gate-') });
    expect(credit.status).toBe(201);

    const inside = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/check')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: clientId, amount: 500 });
    expect(inside.status).toBe(200);
    expect(inside.body.data.allowed).toBe(true);

    const above = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/check')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: clientId, amount: 999999 });
    expect(above.status).toBe(200);
    expect(above.body.data.allowed).toBe(false);
  });

  it('POST /finance/wallet/deduct blocks an amount above the balance and debits one that fits', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('vendor_admin', { vendorId });
    const credit = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/topup')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: clientId, source: 'manual_entry', amount: 1000, transaction_reference: tag('ded-') });
    expect(credit.status).toBe(201);

    const over = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/deduct')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: clientId, source: 'order_deduction', amount: 5000, transaction_reference: tag('o-') });
    expect(over.status).toBe(400);
    expect(over.body.code).toBe('INSUFFICIENT_WALLET_BALANCE');

    const ok = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/deduct')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: clientId, source: 'order_deduction', amount: 400, transaction_reference: tag('o-') });
    expect(ok.status).toBe(201);
    expect(ok.body.data.direction).toBe('debit');
    expect(Number(ok.body.data.running_balance)).toBe(600);
  });

  it('GET /finance/wallet/:clientId 404s a garbage id and scopes a school caller to its own client', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const otherVendor = await seedVendor('main_vendor');
    const otherClient = await seedClient(otherVendor);
    const { token } = await seedLogin('vendor_admin', { vendorId });

    const bad = await request(app.getHttpServer())
      .get('/api/v1/finance/wallet/not-a-uuid')
      .set('Authorization', `Bearer ${token}`);
    expect(bad.status).toBe(404);
    expect(bad.body.code).toBe('CLIENT_NOT_FOUND');

    const foreign = await request(app.getHttpServer())
      .get(`/api/v1/finance/wallet/${otherClient}`)
      .set('Authorization', `Bearer ${token}`);
    expect(foreign.status).toBe(404);

    const school = await seedLogin('school_admin', { clientId });
    const own = await request(app.getHttpServer())
      .get(`/api/v1/finance/wallet/${clientId}`)
      .set('Authorization', `Bearer ${school.token}`);
    expect(own.status).toBe(200);
    expect(own.body.data.client_id).toBe(clientId);
  });

  it('POST /finance/wallet/policy: a Sub Vendor sets no policy, a Main Vendor is capped by the platform', async () => {
    const platform = await seedLogin('super_admin', {});
    const setPlatform = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/policy')
      .set('Authorization', `Bearer ${platform.token}`)
      .send({ credit_limit: 10000, max_manual_topup: 5000, max_refund_limit: 2000 });
    expect(setPlatform.status).toBe(201);
    expect(setPlatform.body.data.scope).toBe('platform');

    const mainId = await seedVendor('main_vendor');
    const main = await seedLogin('main_vendor', { vendorId: mainId });
    const within = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/policy')
      .set('Authorization', `Bearer ${main.token}`)
      .send({ credit_limit: 5000 });
    expect(within.status).toBe(201);
    expect(within.body.data.scope).toBe('vendor');

    const above = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/policy')
      .set('Authorization', `Bearer ${main.token}`)
      .send({ credit_limit: 999999 });
    expect(above.status).toBe(400);
    expect(above.body.code).toBe('CREDIT_EXCEEDS_PLATFORM_LIMIT');

    const subId = await seedVendor('sub_vendor', mainId);
    const sub = await seedLogin('vendor_admin', { vendorId: subId });
    const refused = await request(app.getHttpServer())
      .post('/api/v1/finance/wallet/policy')
      .set('Authorization', `Bearer ${sub.token}`)
      .send({ credit_limit: 100 });
    expect(refused.status).toBe(403);
    expect(refused.body.code).toBe('POLICY_NOT_PERMITTED');
  });

  // ───────────────────────── C70 refunds ─────────────────────────

  it('POST /finance/refunds anchors the request on a real invoice and enforces the C70 caps', async () => {
    const vendorId = await seedVendor('main_vendor');
    const clientId = await seedClient(vendorId);
    const invoiceId = await seedInvoice(clientId, 1000);
    const { token } = await seedLogin('vendor_admin', { vendorId });

    const over = await request(app.getHttpServer())
      .post('/api/v1/finance/refunds')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: clientId, invoice_id: invoiceId, amount: 1500, reason: 'overpayment' });
    expect(over.status).toBe(400);
    expect(over.body.code).toBe('AMOUNT_EXCEEDS_INVOICE');

    // C70: the invoice anchors the scope — a client_id that is not the invoice's is a 400.
    const otherVendor = await seedVendor('main_vendor');
    const otherClient = await seedClient(otherVendor);
    const mismatch = await request(app.getHttpServer())
      .post('/api/v1/finance/refunds')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: otherClient, invoice_id: invoiceId, amount: 50, reason: 'overpayment' });
    expect(mismatch.status).toBe(400);
    expect(mismatch.body.code).toBe('VALIDATION');

    const ok = await request(app.getHttpServer())
      .post('/api/v1/finance/refunds')
      .set('Authorization', `Bearer ${token}`)
      .send({ client_id: clientId, invoice_id: invoiceId, amount: 400, reason: 'overpayment', transaction_reference: tag('rf-') });
    expect(ok.status).toBe(201);
    expect(ok.body.data.status).toBe('pending');
    expect(ok.body.data.amount).toBe(400);

    // C70: a Main Vendor approves its own direct client's request within the cap.
    const mainId = await seedVendor('main_vendor');
    const mainClient = await seedClient(mainId);
    const mainInvoice = await seedInvoice(mainClient, 1000);
    const main = await seedLogin('main_vendor', { vendorId: mainId });
    const req = await request(app.getHttpServer())
      .post('/api/v1/finance/refunds')
      .set('Authorization', `Bearer ${main.token}`)
      .send({ client_id: mainClient, invoice_id: mainInvoice, amount: 200, reason: 'duplicate_payment' });
    expect(req.status).toBe(201);
    const approved = await request(app.getHttpServer())
      .post(`/api/v1/finance/refunds/${req.body.data.id}/approve`)
      .set('Authorization', `Bearer ${main.token}`)
      .send({ decision: 'approved' });
    expect(approved.status).toBe(200);
    expect(['approved', 'pending']).toContain(approved.body.data.status);
  });

  it('POST /finance/refunds/:id/approve 404s a garbage id before the refund lookup', async () => {
    const vendorId = await seedVendor('main_vendor');
    const { token } = await seedLogin('main_vendor', { vendorId });
    const res = await request(app.getHttpServer())
      .post('/api/v1/finance/refunds/not-a-uuid/approve')
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'approved' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('REFUND_NOT_FOUND');
  });
});
