import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { SettlementService } from './settlement.service';

/**
 * Vendor Settlement + Expenses + Period Closing specs (C77/C83/C85/C84) — mock the
 * pg pool and assert on the SQL + params the service issues (same style as
 * commission.service.spec.ts). No real student data; every fixture is synthetic.
 */
describe('SettlementService', () => {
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
    return { query, calls, connect: jest.fn(async () => ({ query, release: jest.fn() })) };
  }

  const superAdmin = { sub: 'user-sa', role: 'super_admin', vendor: null, client: null };
  const mainVendor = { sub: 'user-v1', role: 'vendor_admin', vendor: 'vendor-1', client: null };
  /** Real UUID — the settlement decide route now guards a malformed :id (D-55). */
  const WR_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  const subVendor = { sub: 'user-v2', role: 'vendor_admin', vendor: 'vendor-2', client: null };

  // ── C77 withdrawal: minimum payout threshold + verified eligible funds ──

  it('rejects a withdrawal below the Super Admin minimum payout threshold (C77)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM settings') ? { rows: [{ value: 5000 }] } : undefined),
      // ledger net_payable high enough — only the threshold should stop this.
      (sql: string) => (sql.includes('FROM vendor_settlement_ledgers') && sql.includes('AND period = $2')
        ? { rows: [{ net_payable: '10000', status: 'open' }] }
        : undefined),
      (sql: string) => (sql.includes('FROM vendors') ? { rows: [{ kind: 'main_vendor', parent_vendor_id: null }] } : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);

    await expect(svc.requestWithdrawal(mainVendor, { period: '2026-11', amount: 3000 })).rejects.toThrow(
      BadRequestException,
    );
    // No INSERT once the threshold gate fails.
    expect(pool.calls.some((c) => c.sql.includes('INTO withdrawal_requests'))).toBe(false);
  });

  it('rejects a withdrawal when no verified eligible funds are payable (C77)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM settings') ? { rows: [{ value: 1000 }] } : undefined),
      (sql: string) => (sql.includes('FROM vendor_settlement_ledgers') && sql.includes('AND period = $2')
        ? { rows: [{ net_payable: '0', status: 'open' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    await expect(svc.requestWithdrawal(mainVendor, { period: '2026-11', amount: 2000 })).rejects.toThrow(
      BadRequestException,
    );
    expect(pool.calls.some((c) => c.sql.includes('INTO withdrawal_requests'))).toBe(false);
  });

  it('rejects a withdrawal above the verified eligible net_payable (C77)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM settings') ? { rows: [{ value: 1000 }] } : undefined),
      (sql: string) => (sql.includes('FROM vendor_settlement_ledgers') && sql.includes('AND period = $2')
        ? { rows: [{ net_payable: '5000', status: 'open' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    await expect(svc.requestWithdrawal(mainVendor, { period: '2026-11', amount: 8000 })).rejects.toThrow(
      BadRequestException,
    );
    expect(pool.calls.some((c) => c.sql.includes('INTO withdrawal_requests'))).toBe(false);
  });

  it('accepts a withdrawal at/above threshold within eligible funds, pending until decided (C77)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM settings') ? { rows: [{ value: 5000 }] } : undefined),
      (sql: string) => (sql.includes('FROM vendor_settlement_ledgers') && sql.includes('AND period = $2')
        ? { rows: [{ net_payable: '10000', status: 'open' }] }
        : undefined),
      (sql: string) => (sql.includes('FROM vendors') ? { rows: [{ kind: 'main_vendor', parent_vendor_id: null }] } : undefined),
      (sql: string) => (sql.includes('INTO withdrawal_requests')
        ? { rows: [{ id: 'wr-1', vendor_id: 'vendor-1', main_vendor_id: null, amount: 6000, status: 'pending' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.requestWithdrawal(mainVendor, { period: '2026-11', amount: 6000 });

    const ins = pool.calls.find((c) => c.sql.includes('INTO withdrawal_requests'))!;
    expect(ins.params[0]).toBe('vendor-1');        // vendor_id pinned to caller
    expect(ins.params[1]).toBeNull();              // main_vendor_id (Main Vendor has no parent)
    expect(ins.params[2]).toBe('user-v1');         // requested_by
    expect(ins.params[3]).toBe(6000);              // amount
    expect(ins.params[4]).toBe(5000);              // min_payout_threshold SNAPSHOT (C77)
    expect(res.data.status).toBe('pending');       // stays pending until Super Admin decides
  });

  it('a Sub Vendor withdrawal routes through its Main Vendor (main_vendor_id, C77)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM settings') ? { rows: [{ value: 2000 }] } : undefined),
      (sql: string) => (sql.includes('FROM vendor_settlement_ledgers') && sql.includes('AND period = $2')
        ? { rows: [{ net_payable: '9000', status: 'open' }] }
        : undefined),
      (sql: string) => (sql.includes('FROM vendors')
        ? { rows: [{ kind: 'sub_vendor', parent_vendor_id: 'vendor-1' }] }
        : undefined),
      (sql: string) => (sql.includes('INTO withdrawal_requests')
        ? { rows: [{ id: 'wr-2', vendor_id: 'vendor-2', main_vendor_id: 'vendor-1', amount: 3000, status: 'pending' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    await svc.requestWithdrawal(subVendor, { period: '2026-11', amount: 3000 });
    const ins = pool.calls.find((c) => c.sql.includes('INTO withdrawal_requests'))!;
    expect(ins.params[0]).toBe('vendor-2');
    expect(ins.params[1]).toBe('vendor-1'); // Sub Vendor requests THROUGH its Main Vendor (C77)
  });

  // ── C77 decision: Super Admin approves / rejects / holds disputed ──

  it('only a Super Admin may decide a settlement; a vendor caller is forbidden (C77)', async () => {
    const pool = mockPool();
    const svc = new SettlementService(pool as any);
    await expect(
      svc.decideWithdrawal(mainVendor, 'not-a-uuid', { decision: 'approve' }),
    ).rejects.toThrow(ForbiddenException);
    // 403 outranks the id guard — no id-oracle, and no query either.
    expect(pool.calls.some((c) => c.sql.includes('FROM withdrawal_requests'))).toBe(false);
  });

  it('holds a disputed amount (C77) and records the Super Admin as approver', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM withdrawal_requests') && sql.includes('WHERE id = $1')
        ? { rows: [{ id: WR_UUID, vendor_id: 'vendor-1', amount: '8000', status: 'pending' }] }
        : undefined),
      (sql: string) => (sql.includes('UPDATE withdrawal_requests') && sql.includes("status = 'held'")
        ? { rows: [{ id: WR_UUID, status: 'held', disputed_amount: 500, approved_by: 'user-sa' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.decideWithdrawal(superAdmin, WR_UUID, { decision: 'hold', disputed_amount: 500 });
    expect(res.data.status).toBe('held');
    expect(res.data.disputed_amount).toBe(500);
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE withdrawal_requests'))!;
    expect(upd.params[0]).toBe('user-sa'); // approved_by (C77)
  });

  // ── D-55: malformed `:id` guard (garbage id → 404, never pg 22P02 → HTTP 500) ──

  it('decide 404s a malformed (non-UUID) withdrawal id WITHOUT touching pg', async () => {
    // Permissive catch-all: a code-only assertion would pass even unfixed, so the
    // real signal is "the raw id never reached SQL".
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM withdrawal_requests')
        ? { rows: [{ id: 'not-a-uuid', vendor_id: 'vendor-1', amount: '8000', status: 'pending' }] }
        : undefined),
      (sql: string) => (sql.includes('UPDATE withdrawal_requests')
        ? { rows: [{ id: 'not-a-uuid', status: 'approved' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const code = await (async () => {
      try {
        await svc.decideWithdrawal(superAdmin, 'not-a-uuid', { decision: 'approve' });
        return 'NO_THROW';
      } catch (e: any) {
        return e?.response?.code ?? '';
      }
    })();

    expect(code).toBe('WITHDRAWAL_NOT_FOUND');
    expect(pool.calls.some((c) => c.sql.includes('FROM withdrawal_requests'))).toBe(false);
    expect(pool.calls.some((c) => c.sql.includes('UPDATE withdrawal_requests'))).toBe(false);
    expect(pool.calls.some((c) => (c.params ?? []).includes('not-a-uuid'))).toBe(false);
  });

  it('decide 404s a SQL-injection-shaped withdrawal id without touching pg', async () => {
    const pool = mockPool();
    const svc = new SettlementService(pool as any);
    const code = await (async () => {
      try {
        await svc.decideWithdrawal(superAdmin, "' OR 1=1 --", { decision: 'approve' });
        return 'NO_THROW';
      } catch (e: any) {
        return e?.response?.code ?? '';
      }
    })();

    expect(code).toBe('WITHDRAWAL_NOT_FOUND');
    expect(pool.calls.some((c) => c.sql.includes('FROM withdrawal_requests'))).toBe(false);
  });

  // ── C83 expense scoping: a Main Vendor NEVER sees a Sub Vendor's internal expenses ──

  it('a Main Vendor expense list is pinned to its OWN vendor_id — no cross-vendor leak (C83/C84)', async () => {
    const pool = mockPool([
      // Even if the DB returned a Sub Vendor row, the SQL below never asks for one:
      // the query is pinned to vendor_id = $1 (the caller). Return only own rows.
      (sql: string) => (sql.includes('FROM vendor_expenses') && sql.includes('vendor_id = $1')
        ? { rows: [{ id: 'e-1', vendor_id: 'vendor-1', category: 'material', amount: '1000' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.listExpenses(mainVendor, {});

    const q = pool.calls.find((c) => c.sql.includes('FROM vendor_expenses'))!;
    // Pinned to the caller's vendor — never a body/query vendor_id, never a Sub Vendor.
    expect(q.params).toEqual(['vendor-1']);
    expect(q.sql).toContain('vendor_id = $1');
    expect(q.sql).not.toContain('owner_vendor_id'); // no join that could widen scope
    // Only the Main Vendor's own expense is returned; no Sub Vendor row leaks.
    expect(res.data.expenses).toHaveLength(1);
    expect(res.data.expenses.every((e: any) => e.vendor_id === 'vendor-1')).toBe(true);
  });

  it('creates an expense for the caller with a valid C83 category (no invented category)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM vendors') ? { rows: [{ kind: 'main_vendor', parent_vendor_id: null }] } : undefined),
      (sql: string) => (sql.includes('INTO vendor_expenses')
        ? { rows: [{ id: 'e-2', vendor_id: 'vendor-1', category: 'labour', amount: 2500 }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.createExpense(mainVendor, {
      category: 'labour',
      amount: 2500,
      exp_date: '2026-11-15',
      description: 'printer labour',
    });
    expect(res.data.category).toBe('labour');
    const ins = pool.calls.find((c) => c.sql.includes('INTO vendor_expenses'))!;
    expect(ins.params[0]).toBe('vendor-1'); // vendor pinned to caller
    expect(ins.params[2]).toBe('labour');
  });

  it('rejects an invented expense category (C83 exact list only)', async () => {
    const pool = mockPool();
    const svc = new SettlementService(pool as any);
    await expect(
      svc.createExpense(mainVendor, { category: 'entertainment' as any, amount: 100, exp_date: '2026-11-15' }),
    ).rejects.toThrow(BadRequestException);
    expect(pool.calls.some((c) => c.sql.includes('INTO vendor_expenses'))).toBe(false);
    // A validation failure (400) must write NO audit row either.
    expect(pool.calls.some((c) => c.sql.includes('INTO audit_events'))).toBe(false);
  });

  it('appends exactly ONE audit event when an expense is created (C83 audited)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM vendors') ? { rows: [{ kind: 'main_vendor', parent_vendor_id: null }] } : undefined),
      (sql: string) => (sql.includes('INTO vendor_expenses')
        ? { rows: [{ id: 'e-9', vendor_id: 'vendor-1', category: 'material', amount: '10.50', exp_date: '2026-12-17' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    await svc.createExpense(mainVendor, { category: 'material', amount: 10.5, exp_date: '2026-12-17', description: 'E2E' });

    const audits = pool.calls.filter((c) => c.sql.includes('INTO audit_events'));
    expect(audits).toHaveLength(1);
    expect(audits[0].params[0]).toBe('user-v1'); // actor = authenticated user
    expect(audits[0].params[1]).toBe('finance.expense_recorded');
    expect(audits[0].params[2]).toBe('vendor_expense:e-9'); // target = the row
    expect(audits[0].params[3]).toBe('vendor:vendor-1');
    const meta = JSON.parse(audits[0].params[4]);
    expect(meta.vendor_id).toBe('vendor-1');
    expect(meta).toEqual({ vendor_id: 'vendor-1', category: 'material', amount: 10.5, exp_date: '2026-12-17' });
    // Audit is committed in the SAME transaction as the expense insert.
    const order = pool.calls.map((c) => c.sql);
    expect(order.indexOf('BEGIN') < order.indexOf(audits[0].sql)).toBe(true);
    expect(order.indexOf(audits[0].sql) < order.indexOf('COMMIT')).toBe(true);
  });

  // ── C85 period closing scope ──

  it('a Super Admin closes a PLATFORM period (scope=platform, vendor_id null) (C85)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM financial_periods') && sql.includes('IS NOT DISTINCT') ? { rows: [] } : undefined),
      (sql: string) => (sql.includes('INTO financial_periods')
        ? { rows: [{ id: 'p-1', period: '2026-11', scope: 'platform', vendor_id: null, is_closed: true }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.closePeriod(superAdmin, '2026-11', {});
    expect(res.data.scope).toBe('platform');
    const ins = pool.calls.find((c) => c.sql.includes('INTO financial_periods'))!;
    expect(ins.params[1]).toBe('platform');
    expect(ins.params[2]).toBeNull(); // platform period has no vendor
    expect(ins.params[3]).toBe(false); // allow_sub_vendor_close (no vendor to enable)
    expect(ins.params[4]).toBe('user-sa'); // closed_by = the Super Admin
    expect(ins.sql).toContain('is_closed'); // is_closed set to TRUE in the VALUES literal
    expect(res.data.is_closed).toBe(true);
  });

  it('a Main Vendor closes its OWN period and may enable Sub Vendor closing (C85)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM vendors') ? { rows: [{ kind: 'main_vendor', parent_vendor_id: null }] } : undefined),
      (sql: string) => (sql.includes('FROM financial_periods') && sql.includes('IS NOT DISTINCT') ? { rows: [] } : undefined),
      (sql: string) => (sql.includes('INTO financial_periods')
        ? { rows: [{ id: 'p-2', period: '2026-11', scope: 'vendor', vendor_id: 'vendor-1', allow_sub_vendor_close: true, is_closed: true }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.closePeriod(mainVendor, '2026-11', { allow_sub_vendor_close: 'true' });
    const ins = pool.calls.find((c) => c.sql.includes('INTO financial_periods'))!;
    expect(ins.params[1]).toBe('vendor');
    expect(ins.params[2]).toBe('vendor-1');
    expect(ins.params[3]).toBe(true); // allow_sub_vendor_close
    expect(res.data.vendor_id).toBe('vendor-1');
  });

  it('a Sub Vendor closes its OWN period ONLY if its Main Vendor enabled it (C85)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM vendors')
        ? { rows: [{ kind: 'sub_vendor', parent_vendor_id: 'vendor-1' }] }
        : undefined),
      // Main Vendor's period row for 2026-11 has allow_sub_vendor_close = TRUE.
      (sql: string) => (sql.includes('FROM financial_periods') && sql.includes('allow_sub_vendor_close') && !sql.includes('IS NOT DISTINCT')
        ? { rows: [{ allow_sub_vendor_close: true }] }
        : undefined),
      (sql: string) => (sql.includes('FROM financial_periods') && sql.includes('IS NOT DISTINCT') ? { rows: [] } : undefined),
      (sql: string) => (sql.includes('INTO financial_periods')
        ? { rows: [{ id: 'p-3', period: '2026-11', scope: 'vendor', vendor_id: 'vendor-2', is_closed: true }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.closePeriod(subVendor, '2026-11', {});
    const ins = pool.calls.find((c) => c.sql.includes('INTO financial_periods'))!;
    expect(ins.params[1]).toBe('vendor');
    expect(ins.params[2]).toBe('vendor-2'); // the Sub Vendor's OWN period
  });

  it('a Sub Vendor is forbidden when its Main Vendor has NOT enabled close (C85)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM vendors')
        ? { rows: [{ kind: 'sub_vendor', parent_vendor_id: 'vendor-1' }] }
        : undefined),
      (sql: string) => (sql.includes('FROM financial_periods') && sql.includes('allow_sub_vendor_close') && !sql.includes('IS NOT DISTINCT')
        ? { rows: [{ allow_sub_vendor_close: false }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    await expect(svc.closePeriod(subVendor, '2026-11', {})).rejects.toThrow(ForbiddenException);
    expect(pool.calls.some((c) => c.sql.includes('INTO financial_periods'))).toBe(false);
  });

  // ── C85 adjustment entries: audited, append-only, never delete/silent edit ──

  it('records an adjustment entry with requester, original transaction, reason, amount (C85)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('INTO adjustment_entries')
        ? { rows: [{ id: 'a-1', period: '2026-11', scope: 'vendor', vendor_id: 'vendor-1', original_transaction: 'inv-123', reason: 'recon mismatch', amount: 500, requester_id: 'user-v1', approver_id: null }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.adjustPeriod(mainVendor, '2026-11', {
      original_transaction: 'inv-123',
      reason: 'recon mismatch',
      amount: 500,
    });
    const ins = pool.calls.find((c) => c.sql.includes('INTO adjustment_entries'))!;
    expect(ins.params[0]).toBe('2026-11');
    expect(ins.params[1]).toBe('vendor');
    expect(ins.params[2]).toBe('vendor-1');
    expect(ins.params[3]).toBe('inv-123');     // original_transaction recorded
    expect(ins.params[4]).toBe('recon mismatch'); // reason recorded
    expect(ins.params[5]).toBe(500);           // amount
    expect(ins.params[6]).toBe('user-v1');     // requester = caller (C85)
    expect(res.data.requester_id).toBe('user-v1');

    // NEVER deletion or silent editing: no UPDATE / DELETE on adjustment_entries.
    expect(pool.calls.some((c) => c.sql.includes('UPDATE adjustment_entries'))).toBe(false);
    expect(pool.calls.some((c) => c.sql.includes('DELETE FROM adjustment_entries'))).toBe(false);
  });

  it('a Super Admin adjustment is a PLATFORM entry (scope=platform, vendor_id null) (C85)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('INTO adjustment_entries')
        ? { rows: [{ id: 'a-2', period: '2026-11', scope: 'platform', vendor_id: null, requester_id: 'user-sa', approver_id: 'user-sa' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.adjustPeriod(superAdmin, '2026-11', { original_transaction: 'pay-9', reason: 'gateway mismatch', amount: -200 });
    expect(res.data.scope).toBe('platform');
    const ins = pool.calls.find((c) => c.sql.includes('INTO adjustment_entries'))!;
    expect(ins.params[2]).toBeNull();
    expect(ins.params[7]).toBe('user-sa'); // approver defaults to the Super Admin
  });

  // ── C83/C84 profit report: revenue, direct, operating, commissions, net separately ──

  it('computes profit with revenue, direct costs, operating expenses, commissions and net SEPARATELY (C83)', async () => {
    const pool = mockPool([
      // revenue = SUM(gross_collections) for the vendor
      (sql: string) => (sql.includes('FROM vendor_settlement_ledgers l') && sql.includes('SUM(l.gross_collections)')
        ? { rows: [{ revenue: '10000' }] }
        : undefined),
      // expense breakdown: direct + operating, split by category FILTER
      (sql: string) => (sql.includes('FROM vendor_expenses') && sql.includes('FILTER (WHERE category IN')
        ? { rows: [{ direct: '2000', operating: '1000' }] }
        : undefined),
      // commissions from order_commissions joined to sales_persons
      (sql: string) => (sql.includes('FROM order_commissions oc') && sql.includes('JOIN sales_persons sp')
        ? { rows: [{ commissions: '500' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.profit(mainVendor, {});

    expect(res.data.revenue).toBe(10000);
    expect(res.data.direct_costs).toBe(2000);
    expect(res.data.operating_expenses).toBe(1000);
    expect(res.data.commissions).toBe(500);
    // net = revenue − direct costs − operating expenses − commissions
    expect(res.data.net_profit).toBe(6500);
    // Four independent components are reported — never collapsed into one figure.
    expect(Object.keys(res.data)).toEqual(
      expect.arrayContaining(['revenue', 'direct_costs', 'operating_expenses', 'commissions', 'net_profit']),
    );
  });

  it('a vendor profit report is scoped to the caller (never a body vendor_id) (C84)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM vendor_settlement_ledgers l') && sql.includes('SUM(l.gross_collections)')
        ? { rows: [{ revenue: '100' }] }
        : undefined),
      (sql: string) => (sql.includes('FROM vendor_expenses') && sql.includes('FILTER (WHERE category IN')
        ? { rows: [{ direct: '10', operating: '5' }] }
        : undefined),
      (sql: string) => (sql.includes('FROM order_commissions oc') && sql.includes('JOIN sales_persons sp')
        ? { rows: [{ commissions: '2' }] }
        : undefined),
    ] as Handler[]);
    const svc = new SettlementService(pool as any);
    const res = await svc.profit(mainVendor, { vendor_id: 'vendor-999' }); // ignored: pinned to caller
    expect(res.data.vendor_id).toBe('vendor-1');
    const rev = pool.calls.find((c) => c.sql.includes('SUM(l.gross_collections)'))!;
    expect(rev.params).toEqual(['vendor-1']); // scoped to the caller's own vendor
  });
});
