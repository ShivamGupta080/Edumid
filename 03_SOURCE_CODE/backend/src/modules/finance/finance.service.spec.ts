import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinanceService, InitiatePaymentDto } from './finance.service';

/**
 * Finance initiate-payment wiring (C87/C81) — Razorpay OUTBOUND env-gating.
 * Mock the pg pool and a fake gateway, assert on the SQL/params + gateway call.
 * No real data; every fixture is synthetic. The webhook-only-success rule is
 * covered by the finance e2e — this spec only exercises the OUTBOUND intent.
 */
describe('FinanceService — Razorpay outbound intent', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  /** Valid UUIDs — the initiatePayment :invoiceId path is UUID-guarded (garbage → 404), so fixtures must be real UUIDs. */
  const VENDOR_UUID = '5f0c2e7a-1b3d-4e8f-9a20-6c1d2e3f4a5b';
  const INV_UUID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

  const vendor = { sub: 'user-v1', role: 'vendor_admin', vendor: VENDOR_UUID, client: null };
  const INV = {
    id: INV_UUID,
    invoice_no: 'INV100001',
    status: 'issued',
    amount: '3500',
    currency: 'INR',
    client_id: 'client-1',
  };

  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ? r.rows.length : 0) };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query, calls };
  }

  /** Razorpay OUTBOUND disabled (default) → client-supplied gateway_ref kept. */
  const disabledPayments = { hasRazorpayOutbound: () => false };
  /** Razorpay OUTBOUND enabled → server-generated link id becomes gateway_ref. */
  const enabledPayments = { hasRazorpayOutbound: () => true };

  function fakeGateway() {
    const gateway = {
      createPaymentLink: jest.fn(async (_args: any) => ({
        id: 'plink_test',
        short_url: 'https://pay.razorpay.com/plink_test',
      })),
      createOrder: jest.fn(),
    };
    return { gateway, gatewayCalls: gateway.createPaymentLink.mock.calls };
  }

  /** Handlers for a successful initiatePayment: scoped invoice + no prior paid + no dup. */
  function intentHandlers(overrides: Partial<any> = {}): Handler[] {
    const inv = { ...INV, ...overrides };
    return [
      (sql: string) => (sql.includes('FROM invoices') && sql.includes('owner_vendor_id')
        ? { rows: [inv] }
        : undefined),
      (sql: string) => (sql.includes('FROM payments') && sql.includes("status='successful'")
        ? { rows: [{ paid: '0' }] }
        : undefined),
      (sql: string) => (sql.includes('FROM clients') && sql.includes('WHERE id = $1')
        ? { rows: [{ name: 'Sunrise Public School' }] }
        : undefined),
      (sql: string) => (sql.includes('FROM payments') && sql.includes('gateway_ref = $1')
        ? { rows: [] }
        : undefined),
      (sql: string) => (sql.includes('INTO payments')
        ? { rows: [{ id: 'pay-1', status: 'pending', amount: '3500', currency: 'INR' }] }
        : undefined),
    ];
  }

  it('DISABLED → keeps the client-supplied gateway_ref, no gateway call, no payment_link', async () => {
    const pool = mockPool(intentHandlers());
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, disabledPayments as any, gateway as any);

    const dto: InitiatePaymentDto = { amount: 3500, currency: 'INR', gateway: 'razorpay', gateway_ref: 'rzp_custom_ref' };
    const res = await svc.initiatePayment(vendor, INV_UUID, dto);

    const ins = pool.calls.find((c) => c.sql.includes('INTO payments'))!;
    expect(ins.params[3]).toBe('rzp_custom_ref'); // client-supplied, unchanged
    expect(gateway.createPaymentLink).not.toHaveBeenCalled();
    expect(res.data.payment_link).toBeNull();
  });

  it('DISABLED → still REQUIRES a client gateway_ref (validation, no gateway call)', async () => {
    const pool = mockPool(intentHandlers());
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, disabledPayments as any, gateway as any);
    await expect(svc.initiatePayment(vendor, INV_UUID, { amount: 3500 } as any)).rejects.toThrow(BadRequestException);
    expect(gateway.createPaymentLink).not.toHaveBeenCalled();
    expect(pool.calls.some((c) => c.sql.includes('INTO payments'))).toBe(false);
  });

  it('ENABLED → creates a real link (amount paise, invoice ref) and stores the link id as gateway_ref', async () => {
    const pool = mockPool(intentHandlers());
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, enabledPayments as any, gateway as any);

    // No client gateway_ref — the server generates it (outbound).
    const res = await svc.initiatePayment(vendor, INV_UUID, { amount: 3500, currency: 'INR' });

    expect(gateway.createPaymentLink).toHaveBeenCalledTimes(1);
    const args = gateway.createPaymentLink.mock.calls[0][0];
    expect(args.amountPaise).toBe(350000); // ₹3500 → 350000 paise
    expect(args.currency).toBe('INR');
    expect(args.customer).toEqual({ name: 'Sunrise Public School' });
    expect(args.orderRef).toBe('INV100001'); // invoice number correlation ref
    expect(args.callbackUrl).toBe(`https://www.edumid.com/payment/${INV_UUID}`);

    const ins = pool.calls.find((c) => c.sql.includes('INTO payments'))!;
    expect(ins.params[3]).toBe('plink_test'); // gateway_ref = the link id
    expect(res.data.payment_link).toBe('https://pay.razorpay.com/plink_test');
  });

  it('ENABLED → a paid invoice is refused BEFORE creating a link (no gateway call)', async () => {
    const pool = mockPool(intentHandlers({ status: 'paid' }));
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, enabledPayments as any, gateway as any);
    await expect(svc.initiatePayment(vendor, INV_UUID, { amount: 3500 } as any)).rejects.toThrow(BadRequestException);
    expect(gateway.createPaymentLink).not.toHaveBeenCalled();
    expect(pool.calls.some((c) => c.sql.includes('INTO payments'))).toBe(false);
  });

  // --- D-21 malformed-id guards (garbage :invoiceId → 404, never pg 22P02 → 500) ---

  it('GUARD → garbage :invoiceId → 404 INVOICE_NOT_FOUND, pool.query NEVER reached', async () => {
    const pool = mockPool(intentHandlers());
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, disabledPayments as any, gateway as any);
    await expect(svc.initiatePayment(vendor, 'not-a-uuid', { amount: 3500 } as any))
      .rejects.toThrow(NotFoundException);
    // The scoped invoice SELECT must NEVER run on a garbage id (empty-not-leak: no pg 22P02 → 500).
    expect(pool.query).not.toHaveBeenCalled();
    expect(pool.calls.some((c) => c.sql.includes('FROM invoices'))).toBe(false);
  });

  it('GUARD → truncated / zzz invoiceId variants → 404, query never reached', async () => {
    for (const bad of ['zzz', 'a1b2c3d4-e5f6-4a7b-8c9d', '']) {
      const pool = mockPool(intentHandlers());
      const { gateway } = fakeGateway();
      const svc = new FinanceService(pool as any, disabledPayments as any, gateway as any);
      await expect(svc.initiatePayment(vendor, bad, { amount: 3500 } as any))
        .rejects.toThrow(NotFoundException);
      expect(pool.query).not.toHaveBeenCalled();
    }
  });

  it('GUARD → valid-format-nonexistent invoiceId DOES reach pg (no over-block) → 404 INVOICE_NOT_FOUND', async () => {
    const pool = mockPool([]); // no handlers → every query returns empty rows
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, disabledPayments as any, gateway as any);
    await expect(svc.initiatePayment(vendor, INV_UUID, { amount: 3500 } as any))
      .rejects.toThrow(NotFoundException);
    expect(pool.calls.some((c) => c.sql.includes('FROM invoices'))).toBe(true); // reached the scoped SELECT
  });

  it('GUARD → non-vendor caller is denied by ROLE (403) before the id guard (no id-oracle)', async () => {
    const pool = mockPool(intentHandlers());
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, disabledPayments as any, gateway as any);
    const noVendor = { sub: 'u', role: 'school_admin', vendor: null, client: 'client-1' };
    await expect(svc.initiatePayment(noVendor as any, 'not-a-uuid', { amount: 3500 } as any))
      .rejects.toThrow(ForbiddenException);
    expect(pool.query).not.toHaveBeenCalled(); // role 403 outranks the guard → never reached the id check
  });

  it('GUARD (client path) → garbage dto.invoice_id → 404, pool.query NEVER reached', async () => {
    const pool = mockPool([]);
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, disabledPayments as any, gateway as any);
    const clientUser = { sub: 'u', role: 'school_admin', vendor: null, client: 'client-1' };
    await expect(svc.initiatePaymentForClient(clientUser as any, { invoice_id: 'not-a-uuid', amount: 3500 } as any))
      .rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled(); // guard short-circuits before the tenant SELECT
  });

  it('GUARD (client path) → missing invoice_id still → 400 VALIDATION (presence check precedes the guard)', async () => {
    const pool = mockPool([]);
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, disabledPayments as any, gateway as any);
    const clientUser = { sub: 'u', role: 'school_admin', vendor: null, client: 'client-1' };
    await expect(svc.initiatePaymentForClient(clientUser as any, { amount: 3500 } as any))
      .rejects.toThrow(BadRequestException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('D-77 GUARD (client path) → a non-authority client role is denied by ROLE before the id guard', async () => {
    const pool = mockPool([]);
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, disabledPayments as any, gateway as any);
    const teacher = { sub: 'u', role: 'teacher', vendor: null, client: 'client-1' };
    // Garbage id would be a 404 for an authority — the role denial must win, so
    // the 403/404 split cannot be used as an id-validity oracle.
    await expect(svc.initiatePaymentForClient(teacher as any, { invoice_id: 'not-a-uuid', amount: 3500 } as any))
      .rejects.toThrow(ForbiddenException);
    expect(pool.query).not.toHaveBeenCalled();
  });
});

/**
 * Finance listForClient (PRS §15.3 "GET /api/client/invoices") — the
 * client-scoped (school) read that the School Accountant app wires to. Mock the
 * pg pool and assert the SQL/params + honest-empty meta. No real data; every
 * fixture is synthetic. Tenant isolation: the WHERE clause must be driven ONLY
 * by the verified token's client claim — never a body/query-supplied id.
 */
describe('FinanceService — listForClient (client-scoped school read)', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[] } | undefined;

  const clientUser = { sub: 'user-school', role: 'school_admin', vendor: null, client: 'client-9' };
  /** Razorpay OUTBOUND disabled (default) — not exercised by this read. */
  const noOutbound = { hasRazorpayOutbound: () => false };
  const noGateway = { createPaymentLink: jest.fn(), createOrder: jest.fn() } as any;

  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [] };
      }
      return { rows: [] };
    });
    return { query, calls };
  }

  const INVOICE_ROWS = [
    {
      id: 'inv-11', invoice_no: 'INV90011', kind: 'final', status: 'issued',
      amount: '1500.00', gst_amount: '0.00', currency: 'INR', issued_at: '2026-11-01T00:00:00Z',
      paid_amount: '0',
    },
  ];

  it('no client claim → honest-empty naming the reason, no SQL run', async () => {
    const pool = mockPool();
    const svc = new FinanceService(pool as any, noOutbound as any, { createPaymentLink: jest.fn() } as any);
    const res = await svc.listForClient({ sub: 'u', role: 'school_admin', vendor: null, client: null });
    expect(res).toEqual({ data: [], meta: { reason: 'no_client_scope' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('scopes the SQL to the token client claim and returns live rows', async () => {
    const pool = mockPool([(sql: string) => (sql.includes('FROM invoices') ? { rows: INVOICE_ROWS } : undefined)]);
    const svc = new FinanceService(pool as any, noOutbound as any, { createPaymentLink: jest.fn() } as any);
    const res = await svc.listForClient(clientUser);

    // BW2: the ledger row is enriched with the honest `dueDate:null` (no
    // due_date column on invoices) + the linked print order number.
    expect(res.data).toEqual([{ ...INVOICE_ROWS[0], dueDate: null, orderNo: null }]);
    expect(res.meta).toEqual({ dueDateAvailable: false });

    const q = pool.calls[0];
    expect(q.sql).toContain('FROM invoices');
    expect(q.sql).toContain('WHERE client_id = $1');
    expect(q.params).toEqual(['client-9']); // ONLY the token's client claim — no body id
    expect(q.sql).toContain('paid_amount'); // receipts (paid) subquery
    expect(q.sql).toContain('ORDER BY created_at DESC');
    expect(q.sql).toContain('LIMIT 100');
  });

  it('empty ledger → honest-empty naming the reason (never a fabricated row)', async () => {
    const pool = mockPool([(sql: string) => (sql.includes('FROM invoices') ? { rows: [] } : undefined)]);
    const svc = new FinanceService(pool as any, noOutbound as any, { createPaymentLink: jest.fn() } as any);
    const res = await svc.listForClient(clientUser);
    expect(res).toEqual({ data: [], meta: { reason: 'no_invoices' } });
  });

  it('D-77: a non-authority client role is denied by ROLE before any SQL (403)', async () => {
    const pool = mockPool();
    const svc = new FinanceService(pool as any, noOutbound as any, { createPaymentLink: jest.fn() } as any);
    // The ledger is Principal-facing (PRS §15.3): a client-scoped teacher must be
    // denied by role — never an empty-ledger answer (that would still leak size).
    await expect(svc.listForClient({ sub: 'u', role: 'teacher', vendor: null, client: 'client-9' }))
      .rejects.toThrow(ForbiddenException);
    expect(pool.query).not.toHaveBeenCalled();
  });
});

/**
 * D-22 malformed-id guards on the VENDOR-scoped `:clientId` invoice routes
 * (`POST`/`GET /clients/:clientId/invoices`). `issueInvoice` + `list` passed the
 * raw `:clientId` into `assertClient` (`SELECT 1 FROM clients WHERE id=$1 …`)
 * with NO UUID-format guard → garbage id → pg 22P02 → 500. The guard throws 404
 * CLIENT_NOT_FOUND BEFORE any pg query (empty-not-leak), placed AFTER the
 * vendor-scope check (no id-oracle) — same assertUuidId pattern as D-21.
 */
describe('FinanceService — D-22 vendor-scoped :clientId invoice guards', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  const VENDOR_UUID = '5f0c2e7a-1b3d-4e8f-9a20-6c1d2e3f4a5b';
  const CLIENT_UUID = 'c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f';

  const vendor = { sub: 'user-v1', role: 'vendor_admin', vendor: VENDOR_UUID, client: null };

  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ? r.rows.length : 0) };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query, calls };
  }

  const noOutbound = { hasRazorpayOutbound: () => false };
  const gateway = { createPaymentLink: jest.fn(), createOrder: jest.fn() } as any;

  it('GUARD (issueInvoice) → garbage :clientId → 404 CLIENT_NOT_FOUND, pool.query NEVER reached', async () => {
    const pool = mockPool();
    const svc = new FinanceService(pool as any, noOutbound as any, gateway);
    await expect(svc.issueInvoice(vendor, 'not-a-uuid', { amount: 100 } as any))
      .rejects.toThrow(NotFoundException);
    // assertClient's `SELECT 1 FROM clients WHERE id=$1` must NEVER run on a garbage id.
    expect(pool.query).not.toHaveBeenCalled();
    expect(pool.calls.some((c) => c.sql.includes('FROM clients'))).toBe(false);
  });

  it('GUARD (issueInvoice) → truncated / zzz clientId variants → 404, query never reached', async () => {
    for (const bad of ['zzz', 'a1b2c3d4-e5f6-4a7b-8c9d', '']) {
      const pool = mockPool();
      const svc = new FinanceService(pool as any, noOutbound as any, gateway);
      await expect(svc.issueInvoice(vendor, bad, { amount: 100 } as any))
        .rejects.toThrow(NotFoundException);
      expect(pool.query).not.toHaveBeenCalled();
    }
  });

  it('GUARD (issueInvoice) → valid-format-nonexistent clientId DOES reach pg (no over-block) → 404 CLIENT_NOT_FOUND', async () => {
    const pool = mockPool(); // no handlers → assertClient returns rowCount 0 → false
    const svc = new FinanceService(pool as any, noOutbound as any, gateway);
    await expect(svc.issueInvoice(vendor, CLIENT_UUID, { amount: 100 } as any))
      .rejects.toThrow(NotFoundException);
    expect(pool.calls.some((c) => c.sql.includes('FROM clients'))).toBe(true); // reached assertClient
  });

  it('GUARD (list) → garbage :clientId → 404 CLIENT_NOT_FOUND, pool.query NEVER reached', async () => {
    const pool = mockPool();
    const svc = new FinanceService(pool as any, noOutbound as any, gateway);
    await expect(svc.list(vendor, 'not-a-uuid')).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('GUARD (list) → valid-format-nonexistent clientId → honest empty (reaches pg, no over-block)', async () => {
    const pool = mockPool();
    const svc = new FinanceService(pool as any, noOutbound as any, gateway);
    const res = await svc.list(vendor, CLIENT_UUID);
    expect(res).toEqual({ data: [] });
    expect(pool.calls.some((c) => c.sql.includes('FROM clients'))).toBe(true);
  });

  it('GUARD (list) → non-vendor caller is denied by scope before the id guard (no id-oracle)', async () => {
    const pool = mockPool();
    const svc = new FinanceService(pool as any, noOutbound as any, gateway);
    const noVendor = { sub: 'u', role: 'school_admin', vendor: null, client: 'client-1' };
    // list's scope check returns honest-empty for a non-vendor (belt-and-suspenders
    // under the controller's @RequireScope('vendor')) — the id guard runs AFTER it.
    const res = await svc.list(noVendor as any, 'not-a-uuid');
    expect(res).toEqual({ data: [] });
    expect(pool.query).not.toHaveBeenCalled();
  });
});
