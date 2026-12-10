import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { PublicService } from './public.service';
import { CatalogData, CatalogItem, loadCatalog, projectCatalogItem } from './catalog';

/**
 * Public commerce specs (C67/C79/C82/C87) — mock the pg pool and assert on the
 * SQL + params the service issues (same style as attendance/commission specs).
 * No real student data; every fixture is synthetic. Where the real shared
 * catalogue is validated (single source of truth), the real file is loaded.
 */
describe('PublicService', () => {
  type Row = Record<string, unknown>;
  type Handler = (sql: string, params: any[]) => { rows?: Row[]; rowCount?: number } | undefined;

  const DEFAULT_VENDOR = 'vendor-default';

  /** Catalogue fixture with Active, Draft and Archived items (like P-1001/P-1007/P-1010). */
  function makeCatalog(): CatalogData {
    const items: CatalogItem[] = [
      { id: 'P-ACTIVE', sku: 'SKU-A', name: 'Active Card', category: 'ID Cards', status: 'Active', unit: 'per card', moq: 50, rate: { b2c: 140, portal: 140, b2b: 110 }, variants: [] },
      { id: 'P-DRAFT', sku: 'SKU-D', name: 'Draft Badge', category: 'Badges', status: 'Draft', unit: 'per badge', moq: 10, rate: { b2c: 95 }, variants: [] },
      { id: 'P-ARCH', sku: 'SKU-X', name: 'Archived Ticket', category: 'ID Cards', status: 'Archived', unit: 'per ticket', moq: 50, rate: { b2c: 110 }, variants: [] },
      { id: 'D-DIG', sku: 'SKU-M', name: 'Mobile Cert', category: 'Certificates', line: 'digital', status: 'Active', unit: 'per certificate', moq: 1, rate: { mobile: 40 }, variants: [] },
    ];
    const byId: Record<string, CatalogItem> = {};
    items.forEach((i) => (byId[i.id] = i));
    return {
      ALL: items,
      PRINT: items.filter((i) => i.line !== 'digital'),
      DIGITAL: items.filter((i) => i.line === 'digital'),
      byId: (id) => byId[id] ?? null,
      rateFor: (item, ch) => item.rate?.[ch] ?? item.rate?.b2c ?? 0,
    };
  }

  /** A pool mock whose responses are driven by per-test SQL handlers. */
  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const dispatch = (sql: string, params: any[]) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ? r.rows.length : 0) };
      }
      return { rows: [], rowCount: 0 };
    };
    const client = {
      query: jest.fn(async (sql: string, params: any[] = []) => dispatch(sql, params)),
      release: jest.fn(),
    };
    const pool = {
      query: jest.fn(async (sql: string, params: any[] = []) => dispatch(sql, params)),
      connect: jest.fn(async () => client),
    };
    return { pool, client, calls };
  }

  function svc(pool: any, catalog: CatalogData = makeCatalog(), payments: any = disabledPayments(), gateway: any = fakeGateway()) {
    return new PublicService(pool, catalog, payments, gateway);
  }

  /** Razorpay OUTBOUND disabled — the default in every existing checkout test. */
  function disabledPayments(): any {
    return { hasRazorpayOutbound: () => false };
  }

  /** Razorpay OUTBOUND enabled — keys set, real link created. */
  function enabledPayments(): any {
    return { hasRazorpayOutbound: () => true };
  }

  /** A gateway stub that records createPaymentLink args and returns a fixed link. */
  function fakeGateway(link: any = { id: 'plink_test', short_url: 'https://pay.razorpay.com/plink_test' }) {
    const calls: any[] = [];
    const gateway = {
      createPaymentLink: jest.fn(async (args: any) => {
        calls.push(args);
        return link;
      }),
      createOrder: jest.fn(),
    };
    return { gateway, calls } as any;
  }

  /** The default-vendor lookup + full checkout write chain, returning a public_orders row. */
  function checkoutHandlers(opts: { vendorId?: string } = {}): Handler[] {
    const vendorId = opts.vendorId ?? DEFAULT_VENDOR;
    return [
      // idempotency pre-check → no duplicate
      (sql: string) => (sql.includes('FROM public_orders WHERE idempotency_key') ? { rows: [] } : undefined),
      // C67 subsidiary resolution → the DEFAULT main vendor
      (sql: string) =>
        sql.includes('FROM vendors') && sql.includes("is_default = TRUE") && sql.includes("kind = 'main_vendor'")
          ? { rows: [{ id: vendorId, vendor_code: 'mID1008', name: 'EdumID Retail Subsidiary' }] }
          : undefined,
      // BEGIN / GUCs / system user
      (sql: string) => (sql === 'BEGIN' ? { rows: [] } : undefined),
      (sql: string) => (sql.includes("set_config('app.vendor_id'") ? { rows: [] } : undefined),
      (sql: string) => (sql.includes("set_config('app.is_platform'") ? { rows: [] } : undefined),
      (sql: string) => (sql.includes('INSERT INTO users') ? { rows: [{ id: 'user-sys' }] } : undefined),
      (sql: string) => (sql.includes('INSERT INTO clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql: string) => (sql.includes('INSERT INTO projects') ? { rows: [{ id: 'proj-1' }] } : undefined),
      (sql: string) => (sql.includes('count(*)::int AS n FROM print_orders') ? { rows: [{ n: 0 }] } : undefined),
      (sql: string) => (sql.includes("nextval('invoice_no_seq')") ? { rows: [{ n: 100001 }] } : undefined),
      (sql: string) => (sql.includes('INSERT INTO print_orders') ? { rows: [{ id: 'order-1', order_no: 'PO100001', status: 'confirmed' }] } : undefined),
      (sql: string) => (sql.includes('INSERT INTO invoices') ? { rows: [{ id: 'inv-1', invoice_no: 'INV100001' }] } : undefined),
      (sql: string) => (sql.includes('INSERT INTO payments') ? { rows: [{ id: 'pay-1', status: 'initiated' }] } : undefined),
      (sql: string, params: any[]) => {
        if (sql.includes('INSERT INTO public_orders')) {
          // payment_status is hardcoded 'initiated' in the SQL (C87) — not a param.
          return {
            rows: [{
              public_ref: params[0], order_id: params[1], project_id: params[2], client_id: params[3],
              vendor_id: params[4], amount_total: params[5], advance_amount: params[6],
              payment_status: 'initiated', payment_link: params[7], idempotency_key: params[8] ?? null,
            }],
          };
        }
        return undefined;
      },
      (sql: string) => (sql.includes('INSERT INTO audit_events') ? { rows: [] } : undefined),
      (sql: string) => (sql === 'COMMIT' ? { rows: [] } : undefined),
    ];
  }

  function checkoutDto(overrides: any = {}) {
    return {
      items: [{ product_id: 'P-ACTIVE', qty: 50 }],
      customer: { name: 'Aarav Sharma', email: 'aarav@example.com', phone: '9876543210', school: 'Sunrise Public School' },
      ...overrides,
    } as any;
  }

  // ─────────────────── 1. catalogue serves only Active items ───────────────────
  describe('catalogue', () => {
    it('lists every item with status + public rate and flags Draft/Archived as not purchasable', () => {
      const { pool } = mockPool();
      const res = svc(pool).catalog();
      const byId = Object.fromEntries((res.data as any[]).map((i: any) => [i.id, i]));
      expect(res.data).toHaveLength(4);
      expect(byId['P-ACTIVE'].purchasable).toBe(true);
      expect(byId['P-ACTIVE'].rate).toBe(140);
      expect(byId['P-ACTIVE'].status).toBe('Active');
      expect(byId['P-DRAFT'].status).toBe('Draft');
      expect(byId['P-DRAFT'].purchasable).toBe(false);
      expect(byId['P-ARCH'].status).toBe('Archived');
      expect(byId['P-ARCH'].purchasable).toBe(false);
      // Digital item has only a mobile rate; publicRate falls back to it → priced.
      expect(byId['D-DIG'].rate).toBe(40);
      expect(byId['D-DIG'].purchasable).toBe(true);
      expect(byId['D-DIG'].line).toBe('digital');
    });

    it('rejects a Draft item in checkout (never purchasable)', async () => {
      const { pool } = mockPool();
      await expect(svc(pool).checkout(checkoutDto({ items: [{ product_id: 'P-DRAFT', qty: 10 }] })))
        .rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects an Archived item in checkout', async () => {
      const { pool } = mockPool();
      await expect(svc(pool).checkout(checkoutDto({ items: [{ product_id: 'P-ARCH', qty: 50 }] })))
        .rejects.toBeInstanceOf(BadRequestException);
    });

    it('loads the REAL shared catalogue and treats Draft/Archived as not purchasable', () => {
      const real = loadCatalog();
      const byId = Object.fromEntries(real.ALL.map((i) => [i.id, projectCatalogItem(i)]));
      expect(real.ALL.length).toBeGreaterThanOrEqual(19); // P-1001..P-1016 + D-201..D-203
      expect(byId['P-1001'].status).toBe('Active');
      expect(byId['P-1001'].purchasable).toBe(true);
      expect(byId['P-1007'].status).toBe('Draft'); // Staff Badge · Metal
      expect(byId['P-1007'].purchasable).toBe(false);
      expect(byId['P-1010'].status).toBe('Archived'); // Exam Hall Ticket
      expect(byId['P-1010'].purchasable).toBe(false);
      expect(byId['P-1001'].rate).toBeGreaterThan(0);
    });
  });

  // ─────────────── 2. checkout routes to the Default Main Vendor (C67) ──────────────
  describe('checkout routing (C67/C79)', () => {
    it('creates the client under the DEFAULT main vendor (seller of record), not a random vendor', async () => {
      const { pool, calls } = mockPool(checkoutHandlers());
      const res = await svc(pool).checkout(checkoutDto());
      const data = res.data as any;
      // C67: subsidiary resolved as the default main vendor.
      const vendorLookup = calls.find((c) => c.sql.includes('FROM vendors') && c.sql.includes('is_default = TRUE'));
      expect(vendorLookup).toBeTruthy();
      expect(vendorLookup!.params).toEqual([]);
      // C79: client owned AND serviced by the subsidiary.
      const clientIns = calls.find((c) => c.sql.includes('INSERT INTO clients'));
      expect(clientIns!.params[2]).toBe(DEFAULT_VENDOR); // owner_vendor_id
      expect(clientIns!.params[3]).toBe(DEFAULT_VENDOR); // servicing_vendor_id
      expect(data.routed_to.vendor_id).toBe(DEFAULT_VENDOR);
      expect(data.routed_to.seller_of_record).toBe(true);
    });

    it('REFUSES (503) when the retail subsidiary is not configured — never a random vendor', async () => {
      const { pool } = mockPool([
        (sql: string) => (sql.includes('FROM public_orders WHERE idempotency_key') ? { rows: [] } : undefined),
        // vendor lookup returns NOTHING → no fallback (C67)
        (sql: string) => (sql.includes('FROM vendors') && sql.includes('is_default = TRUE') ? { rows: [] } : undefined),
      ]);
      await expect(svc(pool).checkout(checkoutDto())).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('honours the idempotency key — a replay returns the first order, no duplicate', async () => {
      const { pool } = mockPool(checkoutHandlers());
      const res = await svc(pool).checkout(checkoutDto({ idempotency_key: 'idem-1' }));
      const data = res.data as any;
      expect(data.public_ref).toBeTruthy();
      expect(data.duplicate).toBeFalsy();
      // A second call with the same key: the pre-check now finds the row.
      const { pool: pool2, calls: calls2 } = mockPool([
        (sql: string) =>
          sql.includes('FROM public_orders WHERE idempotency_key')
            ? { rows: [{ public_ref: 'ref-1', order_id: 'order-1', project_id: 'proj-1', client_id: 'client-1', vendor_id: DEFAULT_VENDOR, amount_total: 7000, advance_amount: 3500, payment_status: 'initiated', payment_link: 'https://pay/checkout/PO100001' }] }
            : undefined,
        (sql: string) => (sql.includes('FROM print_orders') ? { rows: [{ order_no: 'PO100001', status: 'confirmed' }] } : undefined),
        (sql: string) => (sql.includes('FROM projects') ? { rows: [{ status: 'draft' }] } : undefined),
        (sql: string) => (sql.includes('FROM payments') ? { rows: [] } : undefined),
        (sql: string) => (sql.includes('FROM shipments') ? { rows: [] } : undefined),
      ]);
      const res2 = await svc(pool2).checkout(checkoutDto({ idempotency_key: 'idem-1' }));
      const data2 = res2.data as any;
      expect(data2.duplicate).toBe(true);
      expect(data2.order_id).toBe('order-1');
      expect(calls2.some((c) => c.sql.includes('INSERT INTO clients'))).toBe(false); // no new write
    });
  });

  // ─────────── 3. unpaid order blocked from production; payment never Successful ───────────
  describe('payment verification (C82/C87)', () => {
    it('records the payment as INITIATED (never Successful) and the order CONFIRMED (not released)', async () => {
      const { pool, calls } = mockPool(checkoutHandlers());
      const res = await svc(pool).checkout(checkoutDto());
      const payIns = calls.find((c) => c.sql.includes('INSERT INTO payments'));
      expect(payIns).toBeTruthy();
      // C87: the status is hardcoded 'initiated' in the SQL — intent only, no fabricated success.
      expect(payIns!.sql).toContain("'initiated'");
      expect(payIns!.sql).not.toContain('successful');
      const poIns = calls.find((c) => c.sql.includes('INSERT INTO print_orders'));
      // C82: the order is created 'confirmed' — NOT released → production blocked.
      expect(poIns!.sql).toContain("'confirmed'");
      expect(poIns!.sql).not.toContain('released');
      expect(res.data.payment_status).toBe('initiated');
      expect(res.data.status).toBe('awaiting_payment');
      // The advance is the C82 default 50% of the total (140 × 50 = 7000 → 3500).
      expect(Number(res.data.advance)).toBe(3500);
      expect(Number(res.data.amount)).toBe(7000);
    });

    it('never issues any SQL that marks a payment successful without gateway verification', async () => {
      const { pool, calls } = mockPool(checkoutHandlers());
      await svc(pool).checkout(checkoutDto());
      // C87: the only 'successful' transitions happen in FinanceService webhook
      // handling (server-verified) — this public checkout must never touch them.
      const successSql = calls.filter(
        (c) => c.sql.includes('successful') || (c.sql.includes('UPDATE payments') && c.sql.includes("status")),
      );
      expect(successSql).toHaveLength(0);
    });
  });

  // ─────────── 4. Razorpay OUTBOUND wiring: env-gated link + gateway_ref ───────────
  describe('Razorpay outbound wiring (C87/C81)', () => {
    it('DISABLED → keeps the placeholder link, stores no gateway_ref, makes no gateway call', async () => {
      const { pool, calls } = mockPool(checkoutHandlers());
      const { gateway } = fakeGateway();
      const res = await svc(pool, makeCatalog(), disabledPayments(), gateway).checkout(checkoutDto());
      const data = res.data as any;

      // Placeholder exactly as before (C81, env-configurable base + amount).
      // D-09: the order number now carries a random hex suffix (collision-proof),
      // so pin the base, the base-sequence prefix and the amount — not a single
      // exact now-suffixed number.
      expect(data.payment_link).toMatch(/^https:\/\/pay\.edumid\.com\/checkout\/PO100001[0-9A-F]{6}\?amount=3500\.00$/);
      // No gateway_ref column on the intent — disabled means manual fallback.
      const payIns = calls.find((c) => c.sql.includes('INSERT INTO payments'));
      expect(payIns!.sql).not.toContain('gateway_ref');
      expect(gateway.createPaymentLink).not.toHaveBeenCalled();
    });

    it('ENABLED → calls the gateway (advance paise, customer, order_ref, callback) and stores the link id as gateway_ref', async () => {
      const { pool, calls } = mockPool(checkoutHandlers());
      const { gateway } = fakeGateway();
      const res = await svc(pool, makeCatalog(), enabledPayments(), gateway).checkout(checkoutDto());
      const data = res.data as any;

      // The real link is created for the C82 50% advance in paise.
      expect(gateway.createPaymentLink).toHaveBeenCalledTimes(1);
      const args = gateway.createPaymentLink.mock.calls[0][0];
      expect(args.amountPaise).toBe(350000); // ₹3500 → 350000 paise
      expect(args.currency).toBe('INR');
      expect(args.customer).toEqual({ name: 'Aarav Sharma', email: 'aarav@example.com', contact: '9876543210' });
      expect(args.orderRef).toBe('order-1'); // the public order id (correlation)
      // Callback points at the opaque confirmation page.
      expect(args.callbackUrl).toMatch(/^https:\/\/www\.edumid\.com\/order\/[0-9a-f]{32}$/);

      // gateway_ref = the Razorpay link id; payment_link = the short_url.
      const payIns = calls.find((c) => c.sql.includes('INSERT INTO payments'));
      expect(payIns!.sql).toContain('gateway_ref');
      expect(payIns!.params[2]).toBe('plink_test');
      const poIns = calls.find((c) => c.sql.includes('INSERT INTO public_orders'));
      expect(poIns!.params[7]).toBe('https://pay.razorpay.com/plink_test'); // payment_link
      expect(data.payment_link).toBe('https://pay.razorpay.com/plink_test');
    });

    it('ENABLED → still never emits any SQL that marks a payment successful (C87)', async () => {
      const { pool, calls } = mockPool(checkoutHandlers());
      const { gateway } = fakeGateway();
      await svc(pool, makeCatalog(), enabledPayments(), gateway).checkout(checkoutDto());
      const successSql = calls.filter(
        (c) => c.sql.includes('successful') || (c.sql.includes('UPDATE payments') && c.sql.includes('status')),
      );
      expect(successSql).toHaveLength(0);
    });
  });

  // ─────────────────────────── 5. track resolves a public ref ───────────────────────────
  describe('track', () => {
    it('resolves an order by its opaque public_ref (order + payment + dispatch)', async () => {
      const { pool } = mockPool([
        (sql: string) => (sql.includes('FROM public_orders WHERE public_ref')
          ? { rows: [{ public_ref: 'tok-abc', order_id: 'order-1', project_id: 'proj-1', client_id: 'client-1', vendor_id: DEFAULT_VENDOR, amount_total: '7000', advance_amount: '3500', payment_status: 'initiated', payment_link: 'https://pay/checkout/PO100001' }] }
          : undefined),
        (sql: string) => (sql.includes('FROM print_orders') ? { rows: [{ order_no: 'PO100001', status: 'confirmed', confirmed_at: '2026-12-01' }] } : undefined),
        (sql: string) => (sql.includes('FROM projects') ? { rows: [{ status: 'draft' }] } : undefined),
        (sql: string) => (sql.includes('FROM payments') ? { rows: [{ status: 'initiated', amount: '3500', verified_at: null, gateway_ref: null }] } : undefined),
        (sql: string) => (sql.includes('FROM shipments') ? { rows: [{ channel_code: 'COURIER', carrier_name: 'BlueDart', tracking_no: 'BD123', awb_no: 'AWB9', status: 'dispatched', dispatched_qty: 50, received_qty: 0 }] } : undefined),
      ]);
      const res = await svc(pool).track('tok-abc');
      const data = res.data as any;
      expect(data.public_ref).toBe('tok-abc');
      expect(data.order_status).toBe('confirmed');
      expect(data.payment.status).toBe('initiated');
      expect(data.payment.verified).toBe(false); // never verified without a webhook
      expect(data.production.blocked).toBe(true); // C82: unpaid → blocked
      expect(data.dispatch.tracking_no).toBe('BD123');
      expect(data.routed_to_vendor).toBe(DEFAULT_VENDOR);
    });

    it('404s for an unknown public_ref', async () => {
      const { pool } = mockPool();
      await expect(svc(pool).track('nope')).rejects.toBeInstanceOf(Error);
    });
  });
});
