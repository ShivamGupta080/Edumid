import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CommissionService } from './commission.service';

/**
 * Commission + Sales Person specs (C71/C72/C84) — mock the pg pool and assert on
 * the SQL + params the service issues (same style as attendance.service.spec.ts).
 * No real student data; every fixture is synthetic.
 */
describe('CommissionService', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  /** A pool mock whose responses are driven by per-test SQL handlers. */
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

  const superAdmin = { sub: 'user-sa', role: 'super_admin', vendor: null, client: null };
  const mainVendor = { sub: 'user-v1', role: 'vendor_admin', vendor: 'vendor-1', client: null };
  const otherVendor = { sub: 'user-v2', role: 'vendor_admin', vendor: 'vendor-2', client: null };
  // valid UUID (D-18 guard-first: a non-UUID orderId now 404s at the guard)
  const ORDER_UUID = '33333333-3333-4333-8333-333333333333';

  /** Common compute wiring: attributed order + vendor's own Sales Person. */
  function computeHandlers(opts: { delivered?: boolean; paid?: boolean; refunded?: number; attributed?: boolean } = {}) {
    const attributed = opts.attributed ?? true;
    return [
      // attribution lookup (order_commissions + sales_persons) — matched on the
      // JOIN so it never grabs the amounts query (which also reads order_commissions).
      (sql: string) =>
        sql.includes('FROM order_commissions oc') && sql.includes('LEFT JOIN sales_persons sp') &&
        sql.includes('WHERE oc.order_id = $1')
          ? {
              rows: attributed
                ? [{ id: 'oc-1', order_id: ORDER_UUID, sales_person_id: 'sp-1', status: 'pending', sp_vendor_id: 'vendor-1' }]
                : [],
            }
          : undefined,
      // the Sales Person's own active commission config (percent 10) — matched on
      // the WHERE clause only, so it never grabs the amounts CTE below.
      (sql: string) =>
        sql.includes('FROM sales_person_commissions') && sql.includes('WHERE sales_person_id = $1') &&
        sql.includes('ORDER BY updated_at DESC')
          ? { rows: [{ type: 'percent', rate: '10', max_rate: '15' }] }
          : undefined,
      // amount_excl_gst / refunded / cancelled (GST already removed here) — the
      // handler mirrors the SQL base: invoiced(base 1000) - refunded - cancelled.
      (sql: string) =>
        sql.includes('amount_excl_gst - c.refunded')
          ? {
              rows: [{
                client_id: 'client-1',
                amount_excl_gst: String(1000 - (opts.refunded ?? 0)),
                refunded: String(opts.refunded ?? 0),
                cancelled: '0',
              }],
            }
          : undefined,
      // payable gating: delivered AND verified payment
      (sql: string) =>
        sql.includes('payment_verified')
          ? { rows: [{ delivered: !!opts.delivered, payment_verified: !!opts.paid }] }
          : undefined,
      // the UPDATE persisting the computed commission — echoes the params the
      // service writes so assertions validate the COMPUTED values, not a fixture.
      (sql: string, params: any[]) =>
        sql.includes('UPDATE order_commissions') && sql.includes('computed_at = now()')
          ? {
              rows: [{
                id: 'oc-1', order_id: ORDER_UUID, sales_person_id: 'sp-1',
                amount_excl_gst: String(params[1]), commission_amount: String(params[2]),
                status: params[3],
              }],
            }
          : undefined,
    ] as Handler[];
  }

  // ── C71 rule validation ──

  it('rejects a platform rule whose rate exceeds its max_rate (C71 limit)', async () => {
    const pool = mockPool();
    const svc = new CommissionService(pool as any);
    await expect(
      svc.setRule(superAdmin, { scope: 'platform', type: 'percent', rate: 20, max_rate: 15 }),
    ).rejects.toThrow(BadRequestException);
    // No INSERT once validation fails.
    expect(pool.calls.some((c) => c.sql.includes('INTO commission_rules'))).toBe(false);
  });

  it('stores a valid platform rule and stamps set_by = the Super Admin', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('INTO commission_rules')
          ? { rows: [{ id: 'rule-1', scope: 'platform', vendor_id: null, type: 'percent', rate: '10', max_rate: '15', active: true, set_by: 'user-sa' }] }
          : undefined,
    ] as Handler[]);
    const svc = new CommissionService(pool as any);
    const res = await svc.setRule(superAdmin, { scope: 'platform', type: 'percent', rate: 10, max_rate: 15 });

    const ins = pool.calls.find((c) => c.sql.includes('INTO commission_rules'))!;
    expect(ins.params).toContain('platform');
    expect(ins.params).toContain('user-sa'); // set_by
    expect(res.data.rate).toBe(10);
    expect(res.data.max_rate).toBe(15);
  });

  it('rejects a vendor rule above the platform max, but accepts one within it (C71)', async () => {
    const handlers: Handler[] = [
      (sql: string) =>
        sql.includes("scope = 'platform' AND active = TRUE")
          ? { rows: [{ max_rate: '15' }] }
          : undefined,
      (sql: string) =>
        sql.includes('INTO commission_rules')
          ? { rows: [{ id: 'rule-v', scope: 'vendor', vendor_id: 'vendor-1', type: 'percent', rate: '12', max_rate: '15', active: true, set_by: 'user-v1' }] }
          : undefined,
    ];
    const over = mockPool(handlers);
    const svc = new CommissionService(over as any);
    await expect(
      svc.setRule(mainVendor, { scope: 'vendor', type: 'percent', rate: 18, max_rate: 18 }),
    ).rejects.toThrow(BadRequestException);

    const within = mockPool(handlers);
    const svc2 = new CommissionService(within as any);
    const res = await svc2.setRule(mainVendor, { scope: 'vendor', type: 'percent', rate: 12 });
    expect(res.data.max_rate).toBe(15); // capped by the platform max
    const ins = within.calls.find((c) => c.sql.includes('INTO commission_rules'))!;
    expect(ins.params).toContain('vendor-1');
    expect(ins.params).not.toContain('vendor-2');
  });

  it('a vendor cannot set a PLATFORM rule (C71)', async () => {
    const pool = mockPool();
    const svc = new CommissionService(pool as any);
    await expect(
      svc.setRule(mainVendor, { scope: 'platform', type: 'percent', rate: 5, max_rate: 5 }),
    ).rejects.toThrow(ForbiddenException);
  });

  // ── C71 rules read scoping ──

  it('a vendor sees platform rules + their own only; Super Admin sees all', async () => {
    const vendorPool = mockPool([
      (sql: string) =>
        sql.includes('FROM commission_rules') && sql.includes('vendor_id = $1')
          ? { rows: [{ id: 'r-p', scope: 'platform' }, { id: 'r-v', scope: 'vendor', vendor_id: 'vendor-1' }] }
          : undefined,
    ] as Handler[]);
    const vres = await new CommissionService(vendorPool as any).listRules(mainVendor);
    expect(vres.data.map((r: any) => r.id)).toEqual(['r-p', 'r-v']);
    expect(vendorPool.calls[0].params).toContain('vendor-1');

    const saPool = mockPool([
      (sql: string) => (sql.includes('FROM commission_rules') ? { rows: [{ id: 'r-p', scope: 'platform' }, { id: 'r-v2', scope: 'vendor', vendor_id: 'vendor-2' }] } : undefined),
    ] as Handler[]);
    const sares = await new CommissionService(saPool as any).listRules(superAdmin);
    expect(sares.data.length).toBe(2); // sees every vendor's rules
    expect(saPool.calls[0].sql).not.toContain('vendor_id = $1');
  });

  // ── C72 Sales Person scoping ──

  it('a vendor registers a Sales Person bound to their OWN vendor org (C72)', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('INTO sales_persons')
          ? { rows: [{ id: 'sp-1', vendor_id: 'vendor-1', main_vendor_id: null, name: 'SP One', email: null, status: 'active' }] }
          : undefined,
    ] as Handler[]);
    const svc = new CommissionService(pool as any);
    const res = await svc.createSalesPerson(mainVendor, { name: 'SP One' });
    const ins = pool.calls.find((c) => c.sql.includes('INTO sales_persons'))!;
    expect(ins.params).toContain('vendor-1'); // from the token, not the body
    expect(res.data.vendor_id).toBe('vendor-1');
  });

  it('a vendor lists ONLY their own Sales Persons; Super Admin sees all (C72)', async () => {
    const vendorPool = mockPool([
      (sql: string) =>
        sql.includes('FROM sales_persons') && sql.includes('vendor_id = $1')
          ? { rows: [{ id: 'sp-1', vendor_id: 'vendor-1', name: 'SP One', status: 'active' }] }
          : undefined,
    ] as Handler[]);
    const vres = await new CommissionService(vendorPool as any).listSalesPersons(mainVendor);
    expect(vres.data.map((s: any) => s.id)).toEqual(['sp-1']);
    expect(vendorPool.calls[0].params).toContain('vendor-1');

    const saPool = mockPool([
      (sql: string) =>
        sql.includes('FROM sales_persons')
          ? { rows: [{ id: 'sp-1', vendor_id: 'vendor-1' }, { id: 'sp-2', vendor_id: 'vendor-2' }] }
          : undefined,
    ] as Handler[]);
    const sares = await new CommissionService(saPool as any).listSalesPersons(superAdmin);
    expect(sares.data.length).toBe(2);
    expect(saPool.calls[0].sql).not.toContain('vendor_id = $1');
  });

  // ── C72 attribution ──

  it('attributes an order to a Sales Person of the caller’s own org (C72)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM sales_persons') ? { rows: [{ id: 'sp-1', vendor_id: 'vendor-1', status: 'active' }] } : undefined),
      (sql: string) => (sql.includes('FROM order_commissions') ? { rows: [] } : undefined),
      (sql: string) =>
        sql.includes('INTO order_commissions')
          ? { rows: [{ id: 'oc-1', order_id: ORDER_UUID, sales_person_id: 'sp-1', status: 'pending', commission_amount: '0' }] }
          : undefined,
    ] as Handler[]);
    const svc = new CommissionService(pool as any);
    const res = await svc.attributeOrder(mainVendor, ORDER_UUID, { sales_person_id: 'sp-1' });
    const ins = pool.calls.find((c) => c.sql.includes('INTO order_commissions'))!;
    expect(ins.params).toContain('sp-1');
    expect(ins.params).toContain('user-v1'); // attributed_by
    expect(res.data.sales_person_id).toBe('sp-1');
  });

  it('a vendor cannot attribute to ANOTHER org’s Sales Person (C72, 404)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM sales_persons') ? { rows: [{ id: 'sp-9', vendor_id: 'vendor-2', status: 'active' }] } : undefined),
    ] as Handler[]);
    const svc = new CommissionService(pool as any);
    await expect(
      svc.attributeOrder(mainVendor, ORDER_UUID, { sales_person_id: 'sp-9' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('keeps the original attribution on re-assign unless a change_reason is supplied (C72)', async () => {
    const base: Handler[] = [
      (sql: string) => (sql.includes('FROM sales_persons') ? { rows: [{ id: 'sp-2', vendor_id: 'vendor-1', status: 'active' }] } : undefined),
      (sql: string) => (sql.includes('FROM order_commissions') ? { rows: [{ id: 'oc-1', sales_person_id: 'sp-1' }] } : undefined),
    ];
    // No reason → rejected, original attribution untouched (no UPDATE).
    const noReason = mockPool(base);
    const svc = new CommissionService(noReason as any);
    await expect(
      svc.attributeOrder(mainVendor, ORDER_UUID, { sales_person_id: 'sp-2' }),
    ).rejects.toThrow(BadRequestException);
    expect(noReason.calls.some((c) => c.sql.includes('UPDATE order_commissions'))).toBe(false);

    // With a reason → reassigned, stamped attributed_by + attribution_changed_at + audited.
    const withReason = mockPool([
      ...base,
      (sql: string) =>
        sql.includes('UPDATE order_commissions')
          ? { rows: [{ id: 'oc-1', order_id: ORDER_UUID, sales_person_id: 'sp-2', attribution_reason: 'approved transfer', attributed_by: 'user-v1', attribution_changed_at: 'now' }] }
          : undefined,
    ] as Handler[]);
    const res = await new CommissionService(withReason as any).attributeOrder(mainVendor, ORDER_UUID, {
      sales_person_id: 'sp-2',
      change_reason: 'approved transfer',
    });
    const upd = withReason.calls.find((c) => c.sql.includes('UPDATE order_commissions'))!;
    expect(upd.sql).toContain('attribution_changed_at = CASE WHEN $4');
    expect(upd.params).toContain('sp-2');
    expect(upd.params).toContain('user-v1'); // attributed_by
    expect(res.data.attribution_reason).toBe('approved transfer');
    expect(withReason.calls.some((c) => c.sql.includes('INTO audit_events'))).toBe(true); // C72 audit
  });

  // ── C71 compute ──

  it('an UNATTRIBUTED order earns no commission (C72 → 404, no computation)', async () => {
    const pool = mockPool(computeHandlers({ attributed: false }));
    const svc = new CommissionService(pool as any);
    await expect(svc.computeOrderCommission(mainVendor, ORDER_UUID, {})).rejects.toThrow(NotFoundException);
    expect(pool.calls.some((c) => c.sql.includes('UPDATE order_commissions'))).toBe(false);
  });

  it('excludes GST and refunded amounts from the commission base (C71)', async () => {
    const pool = mockPool(computeHandlers({ refunded: 100 }));
    const svc = new CommissionService(pool as any);
    const res = await svc.computeOrderCommission(mainVendor, ORDER_UUID, {});

    const amt = pool.calls.find((c) => c.sql.includes('amount_excl_gst - c.refunded'))!;
    expect(amt.sql).toContain('i.amount - COALESCE(i.gst_amount, 0)'); // GST excluded from the base
    expect(amt.sql).toContain('c.refunded'); // refunded excluded from the base
    // base 1000 - 100 refunded = 900 (GST never in the base)
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE order_commissions'))!;
    expect(upd.params[1]).toBe(900); // amount_excl_gst
    expect(res.data.refunded_amount).toBe(100);
    // C71: a refunded order's commission is REVERSED (not paid on the remainder).
    expect(upd.params[3]).toBe('reversed');
    expect(upd.params[2]).toBe(0);
  });

  it('applies the percent rate to the GST-exclusive base; fixed uses the amount as-is (C71)', async () => {
    const pool = mockPool(computeHandlers({ refunded: 0 }));
    const svc = new CommissionService(pool as any);
    const res = await svc.computeOrderCommission(mainVendor, ORDER_UUID, {});
    // base 1000 (excl. GST) x 10% = 100
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE order_commissions'))!;
    expect(upd.params[1]).toBe(1000); // amount_excl_gst
    expect(upd.params[2]).toBe(100); // commission_amount = rate x amount_excl_gst
    expect(res.data.type).toBe('percent');
    expect(res.data.rate).toBe(10);

    const fixed = mockPool(computeHandlers({ refunded: 0 }));
    const resFixed = await new CommissionService(fixed as any).computeOrderCommission(mainVendor, ORDER_UUID, {
      type: 'fixed', rate: 250,
    });
    const updFixed = fixed.calls.find((c) => c.sql.includes('UPDATE order_commissions'))!;
    expect(updFixed.params[2]).toBe(250); // fixed amount per order, not a rate
    expect(resFixed.data.type).toBe('fixed');
  });

  it('holds commission PENDING until the order is BOTH delivered and payment-verified (C71)', async () => {
    // Not delivered + not paid → pending.
    const p1 = mockPool(computeHandlers({ delivered: false, paid: false }));
    const r1 = await new CommissionService(p1 as any).computeOrderCommission(mainVendor, ORDER_UUID, {});
    expect(r1.data.status).toBe('pending');
    expect(r1.data.delivered).toBe(false);
    expect(r1.data.payment_verified).toBe(false);

    // Delivered but payment NOT verified → still pending (both required).
    const p2 = mockPool([
      ...computeHandlers({ delivered: true, paid: false }).slice(0, 3),
      (sql: string) => (sql.includes('payment_verified') ? { rows: [{ delivered: true, payment_verified: false }] } : undefined),
      ...computeHandlers({}).slice(4),
    ] as Handler[]);
    const r2 = await new CommissionService(p2 as any).computeOrderCommission(mainVendor, ORDER_UUID, {});
    expect(r2.data.status).toBe('pending');

    // Delivered AND verified → payable.
    const p3 = mockPool(computeHandlers({ delivered: true, paid: true }));
    const r3 = await new CommissionService(p3 as any).computeOrderCommission(mainVendor, ORDER_UUID, {});
    expect(r3.data.status).toBe('payable');
    const gate = p3.calls.find((c) => c.sql.includes('payment_verified'))!;
    expect(gate.sql).toContain("s.status IN ('delivered','closed')"); // delivered from shipments
    expect(gate.sql).toContain("pay.status = 'successful' AND pay.verified_at IS NOT NULL"); // verified payment (C87)
  });

  it('reverses commission when the order was refunded (C71)', async () => {
    const pool = mockPool(computeHandlers({ refunded: 500 }));
    const svc = new CommissionService(pool as any);
    const res = await svc.computeOrderCommission(mainVendor, ORDER_UUID, {});
    expect(res.data.status).toBe('reversed');
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE order_commissions'))!;
    expect(upd.params[2]).toBe(0); // commission reversed to 0
    expect(upd.sql).toContain("reversed_at = CASE WHEN $4 = 'reversed'");
  });

  // ── C71/C84 report scoping ──

  it('scopes the report to the vendor’s own Sales Persons; Super Admin is platform-wide', async () => {
    const vendorPool = mockPool([
      (sql: string) => (sql.includes('GROUP BY sp.id') ? { rows: [{ sales_person_id: 'sp-1', sales_person_name: 'SP One', vendor_id: 'vendor-1', payable_earnings: '300', paid_earnings: '100', attributed_amount_excl_gst: '3000', pending_orders: 1 }] } : undefined),
      (sql: string) => (sql.includes('GROUP BY sp.vendor_id') ? { rows: [{ vendor_id: 'vendor-1', vendor_payable: '300', vendor_settled: '100', vendor_attributed_excl_gst: '3000' }] } : undefined),
    ] as Handler[]);
    const vres = await new CommissionService(vendorPool as any).report(mainVendor, {});
    expect(vres.data.scope).toBe('vendor');
    const earn = vendorPool.calls.find((c) => c.sql.includes('GROUP BY sp.id'))!;
    expect(earn.sql).toContain('sp.vendor_id = $1'); // vendor sees own only
    expect(earn.params).toContain('vendor-1');
    expect(vres.data.sales_person_earnings[0]).toMatchObject({ sales_person_id: 'sp-1', payable_earnings: 300, paid_earnings: 100 });
    expect(vres.data.vendor_commissions[0]).toMatchObject({ vendor_id: 'vendor-1', payable: 300, settled: 100 });
    // Commission figures exclude GST (amount_excl_gst) — asserted via projection above.

    const saPool = mockPool([
      (sql: string) => (sql.includes('GROUP BY sp.id') ? { rows: [{ sales_person_id: 'sp-2', sales_person_name: 'SP Two', vendor_id: 'vendor-2', payable_earnings: '50', paid_earnings: '0', attributed_amount_excl_gst: '500', pending_orders: 0 }] } : undefined),
      (sql: string) => (sql.includes('GROUP BY sp.vendor_id') ? { rows: [] } : undefined),
    ] as Handler[]);
    const sares = await new CommissionService(saPool as any).report(superAdmin, {});
    expect(sares.data.scope).toBe('platform');
    expect(saPool.calls.find((c) => c.sql.includes('GROUP BY sp.id'))!.sql).not.toContain('sp.vendor_id = $1');
  });

  it('blocks a non-vendor / non-Super-Admin caller from commission data (server-side authz)', async () => {
    const pool = mockPool();
    const svc = new CommissionService(pool as any);
    await expect(svc.report({ sub: 'u', role: 'teacher', vendor: null, client: 'client-1' } as any, {}))
      .rejects.toThrow(ForbiddenException);
  });
  // ── D-18 malformed-id guards (garbage :orderId → 404, never 500) ──

  it('attributeOrder rejects a non-UUID :orderId with 404 and never queries the DB (D-18)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM sales_persons') ? { rows: [{ id: 'sp-1', vendor_id: 'vendor-1', status: 'active' }] } : undefined),
    ] as Handler[]);
    const svc = new CommissionService(pool as any);
    await expect(svc.attributeOrder(mainVendor, 'not-a-uuid', { sales_person_id: 'sp-1' }))
      .rejects.toMatchObject({ status: 404, response: { code: 'ORDER_NOT_FOUND' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('computeOrderCommission rejects a non-UUID :orderId with 404 and never queries the DB (D-18)', async () => {
    const pool = mockPool(computeHandlers({ attributed: true }));
    const svc = new CommissionService(pool as any);
    await expect(svc.computeOrderCommission(mainVendor, 'not-a-uuid', {}))
      .rejects.toMatchObject({ status: 404, response: { code: 'ORDER_NOT_FOUND' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('a non-vendor caller is still 403 (scope outranks the malformed-id guard — no oracle leak)', async () => {
    const pool = mockPool();
    const svc = new CommissionService(pool as any);
    await expect(svc.attributeOrder({ sub: 'u', role: 'teacher', vendor: null, client: 'client-1' } as any, 'not-a-uuid', { sales_person_id: 'sp-1' }))
      .rejects.toThrow(ForbiddenException);
    expect(pool.query).not.toHaveBeenCalled();
  });
});
