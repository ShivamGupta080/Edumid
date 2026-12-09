import { BadRequestException } from '@nestjs/common';
import { FinanceService, InitiatePaymentDto } from './finance.service';

/**
 * Finance initiate-payment wiring (C87/C81) — Razorpay OUTBOUND env-gating.
 * Mock the pg pool and a fake gateway, assert on the SQL/params + gateway call.
 * No real data; every fixture is synthetic. The webhook-only-success rule is
 * covered by the finance e2e — this spec only exercises the OUTBOUND intent.
 */
describe('FinanceService — Razorpay outbound intent', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  const vendor = { sub: 'user-v1', role: 'vendor_admin', vendor: 'vendor-1', client: null };
  const INV = {
    id: 'inv-1',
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
    const res = await svc.initiatePayment(vendor, 'inv-1', dto);

    const ins = pool.calls.find((c) => c.sql.includes('INTO payments'))!;
    expect(ins.params[3]).toBe('rzp_custom_ref'); // client-supplied, unchanged
    expect(gateway.createPaymentLink).not.toHaveBeenCalled();
    expect(res.data.payment_link).toBeNull();
  });

  it('DISABLED → still REQUIRES a client gateway_ref (validation, no gateway call)', async () => {
    const pool = mockPool(intentHandlers());
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, disabledPayments as any, gateway as any);
    await expect(svc.initiatePayment(vendor, 'inv-1', { amount: 3500 } as any)).rejects.toThrow(BadRequestException);
    expect(gateway.createPaymentLink).not.toHaveBeenCalled();
    expect(pool.calls.some((c) => c.sql.includes('INTO payments'))).toBe(false);
  });

  it('ENABLED → creates a real link (amount paise, invoice ref) and stores the link id as gateway_ref', async () => {
    const pool = mockPool(intentHandlers());
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, enabledPayments as any, gateway as any);

    // No client gateway_ref — the server generates it (outbound).
    const res = await svc.initiatePayment(vendor, 'inv-1', { amount: 3500, currency: 'INR' });

    expect(gateway.createPaymentLink).toHaveBeenCalledTimes(1);
    const args = gateway.createPaymentLink.mock.calls[0][0];
    expect(args.amountPaise).toBe(350000); // ₹3500 → 350000 paise
    expect(args.currency).toBe('INR');
    expect(args.customer).toEqual({ name: 'Sunrise Public School' });
    expect(args.orderRef).toBe('INV100001'); // invoice number correlation ref
    expect(args.callbackUrl).toMatch(/^https:\/\/www\.edumid\.com\/payment\/inv-1$/);

    const ins = pool.calls.find((c) => c.sql.includes('INTO payments'))!;
    expect(ins.params[3]).toBe('plink_test'); // gateway_ref = the link id
    expect(res.data.payment_link).toBe('https://pay.razorpay.com/plink_test');
  });

  it('ENABLED → a paid invoice is refused BEFORE creating a link (no gateway call)', async () => {
    const pool = mockPool(intentHandlers({ status: 'paid' }));
    const { gateway } = fakeGateway();
    const svc = new FinanceService(pool as any, enabledPayments as any, gateway as any);
    await expect(svc.initiatePayment(vendor, 'inv-1', { amount: 3500 } as any)).rejects.toThrow(BadRequestException);
    expect(gateway.createPaymentLink).not.toHaveBeenCalled();
    expect(pool.calls.some((c) => c.sql.includes('INTO payments'))).toBe(false);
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

    expect(res.data).toEqual(INVOICE_ROWS);
    expect(res.meta).toBeUndefined();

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
});
