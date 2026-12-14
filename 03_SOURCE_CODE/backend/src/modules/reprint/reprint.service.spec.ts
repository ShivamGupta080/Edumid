import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import * as os from 'os';
import { ReprintService } from './reprint.service';

/**
 * Reprint workflow specs (C31/C38/C57) — mock the pg pool and assert on the SQL +
 * params the service issues (same style as commission/attendance specs). No real
 * student data; every fixture is synthetic.
 *
 * Coverage:
 *  • C57 rate scoping — a Sub Vendor is offered its Main Vendor's approved rate and
 *    cannot set a rate of its own; a Main Vendor rate is capped by the platform max.
 *  • C38 responsibility — production defect → free to the school (billable=false);
 *    operational mistakes → the responsible party (not the school); unclear →
 *    'held' + status 'hold' with charges NOT finalised.
 *  • C57 billable gate — a school-responsible reprint is billable ONLY once the
 *    school has been told the charge + reason (charge_communicated), and is only
 *    BILLED after the school confirms (school_confirmed).
 *  • Audit — approve / rate.change / adjustment rows written to reprint_audit.
 *  • C38 report — customer billing kept SEPARATE from internal cost liability.
 */
describe('ReprintService', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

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
  const subVendor = { sub: 'user-sv', role: 'sub_vendor', vendor: 'subvendor-1', client: null };
  const principal = { sub: 'user-p', role: 'school_admin', vendor: null, client: 'client-1' };

  /** Common resolve wiring: reprint row + client/owner + vendor kind + rate + UPDATE echo. */
  function resolveHandlers(
    opts: {
      reason?: string;
      quantity?: number;
      responsibility?: string | null;
      billable?: boolean;
      total_charge?: string | null;
      status?: string;
      ownerVendor?: string;
      vendorKind?: string;
      parentVendor?: string;
      rateUnitPrice?: string | null; // first active rate found (null → no rate configured)
      rateScope?: string; // scope of that first rate row
      canPrintSelf?: boolean; // Type-1 manufacturer (TRUE) vs Type-2 service provider (FALSE)
    } = {},
  ): Handler[] {
    const qty = opts.quantity ?? 3;
    return [
      // load the reprint (scoped through order→project→client)
      (sql: string) =>
        sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =')
          ? {
              rows: [
                {
                  id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', order_id: 'order-1', project_id: 'project-1',
                  original_student_id: 'student-1', reason: opts.reason ?? 'school_data_error',
                  quantity: qty, charge_responsibility: opts.responsibility ?? null,
                  billable: opts.billable ?? false, total_charge: opts.total_charge ?? null,
                  status: opts.status ?? 'pending',
                  owner_vendor_id: opts.ownerVendor ?? 'vendor-1',
                },
              ],
            }
          : undefined,
      // producing vendor manufacturing capability (owner routing ruling 2026-12-04)
      (sql: string) =>
        sql.includes('can_print_self')
          ? { rows: [{ can_print_self: opts.canPrintSelf ?? false }] }
          : undefined,
      // producing vendor kind/parent (drives the C57 rate-source chain)
      (sql: string) =>
        sql.includes('FROM vendors WHERE id = $1')
          ? { rows: [{ kind: opts.vendorKind ?? 'main_vendor', parent_vendor_id: opts.parentVendor ?? null }] }
          : undefined,
      // first active rate in the C57 chain (matched on the scope placeholder)
      (sql: string) =>
        sql.includes('FROM reprint_rates') && sql.includes('($2::uuid IS NULL OR vendor_id = $2)')
          ? opts.rateUnitPrice === null
            ? { rows: [] }
            : { rows: [{ unit_price: opts.rateUnitPrice ?? '10', scope: opts.rateScope ?? 'vendor' }] }
          : undefined,
      // the UPDATE persisting the resolve — echo params so assertions validate
      // COMPUTED values, not fixtures.
      (sql: string, params: any[]) =>
        sql.includes('UPDATE reprint_requests') && sql.includes('charge_responsibility = $1')
          ? {
              rows: [
                {
                  id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', reason: opts.reason, quantity: params[5],
                  charge_responsibility: params[0], rate_source: params[1],
                  unit_price: params[2] === null ? null : String(params[2]),
                  total_charge: params[3] === null ? null : String(params[3]),
                  billable: params[4], status: params[7],
                  routing_target: params[9] ?? null,
                },
              ],
            }
          : undefined,
    ];
  }

  // ── C57 rate setting + limits ──

  it('a Super Admin sets the PLATFORM default rate and its max_price cap (C57)', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('INTO reprint_rates')
          ? { rows: [{ id: 'rate-1', scope: 'platform', vendor_id: null, unit_price: '10', max_price: '20', set_by: 'user-sa' }] }
          : undefined,
    ]);
    const svc = new ReprintService(pool as any);
    const res = await svc.setRate(superAdmin, { unit_price: 10, max_price: 20 });
    const ins = pool.calls.find((c) => c.sql.includes('INTO reprint_rates'))!;
    expect(ins.params).toContain('platform');
    expect(ins.params).toContain(null); // no vendor_id on a platform rate
    expect(ins.params).toContain('user-sa'); // set_by
    expect(res.data.max_price).toBe(20);
    // C57: rate changes are audited.
    expect(pool.calls.some((c) => c.sql.includes('INTO reprint_audit') && c.params[1] === 'rate.change')).toBe(true);
  });

  it('rejects a Main Vendor rate above the platform max_price; accepts one within it (C57)', async () => {
    const handlers: Handler[] = [
      (sql: string) =>
        sql.includes("scope = 'platform' AND active = TRUE") ? { rows: [{ max_price: '20' }] } : undefined,
      (sql: string) =>
        sql.includes('FROM vendors WHERE id = $1') ? { rows: [{ kind: 'main_vendor', parent_vendor_id: null }] } : undefined,
      (sql: string) =>
        sql.includes('INTO reprint_rates')
          ? { rows: [{ id: 'rate-v', scope: 'vendor', vendor_id: 'vendor-1', unit_price: '15', max_price: '20' }] }
          : undefined,
    ];
    const over = mockPool(handlers);
    await expect(new ReprintService(over as any).setRate(mainVendor, { unit_price: 25 }))
      .rejects.toThrow(BadRequestException);
    expect(over.calls.some((c) => c.sql.includes('INTO reprint_rates'))).toBe(false);

    const within = mockPool(handlers);
    const res = await new ReprintService(within as any).setRate(mainVendor, { unit_price: 15 });
    const ins = within.calls.find((c) => c.sql.includes('INTO reprint_rates'))!;
    expect(ins.params).toContain('vendor-1'); // own org, from the token
    expect(ins.params).not.toContain('vendor-2');
    expect(res.data.max_price).toBe(20); // capped by the platform max
  });

  it('a Sub Vendor cannot set a rate (uses its Main Vendor’s, C57)', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('FROM vendors WHERE id = $1') ? { rows: [{ kind: 'sub_vendor', parent_vendor_id: 'vendor-1' }] } : undefined,
    ]);
    const svc = new ReprintService(pool as any);
    await expect(svc.setRate(subVendor, { unit_price: 5 })).rejects.toThrow(ForbiddenException);
    expect(pool.calls.some((c) => c.sql.includes('INTO reprint_rates'))).toBe(false);
  });

  it('rate scoping — a Sub Vendor is offered its MAIN VENDOR’S approved rate (C57)', async () => {
    // Resolve a sub-vendor-fulfilled reprint: the first rate in the chain is the
    // Main Vendor's 'mainvendor' rate.
    const pool = mockPool(
      resolveHandlers({
        reason: 'school_data_error',
        ownerVendor: 'subvendor-1',
        vendorKind: 'sub_vendor',
        parentVendor: 'vendor-1',
        rateUnitPrice: '12',
        rateScope: 'mainvendor',
      }),
    );
    const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { charge_communicated: true });
    expect(res.data.rate_source).toBe('mainvendor'); // Sub Vendor uses its Main Vendor's rate
    expect(res.data.unit_price).toBe(12);
    // The first rate lookup targeted the Main Vendor's 'mainvendor' rate.
    const rateCall = pool.calls.find((c) => c.sql.includes('($2::uuid IS NULL OR vendor_id = $2)'))!;
    expect(rateCall.params[0]).toBe('mainvendor');
    expect(rateCall.params[1]).toBe('vendor-1'); // the Main Vendor, not the Sub Vendor
  });

  it('listRates — a Sub Vendor sees its MAIN VENDOR’S rates + platform (C57)', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('FROM vendors WHERE id = $1') ? { rows: [{ kind: 'sub_vendor', parent_vendor_id: 'vendor-1' }] } : undefined,
      (sql: string) =>
        sql.includes('FROM reprint_rates')
          ? { rows: [{ id: 'r-p', scope: 'platform' }, { id: 'r-m', scope: 'mainvendor', vendor_id: 'vendor-1' }] }
          : undefined,
    ]);
    const res = await new ReprintService(pool as any).listRates(subVendor, {});
    expect(res.data.map((r: any) => r.id)).toEqual(['r-p', 'r-m']);
    const list = pool.calls.find((c) => c.sql.includes('FROM reprint_rates'))!;
    expect(list.params).toContain('vendor-1'); // the MAIN vendor's rates, not the sub's own
    expect(list.params).not.toContain('subvendor-1');
  });

  // ── C38 responsibility cost table ──

  it('production_defect → the operational party and NOT charged to the school (C38, free replacement)', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'production_defect', rateUnitPrice: '10' }));
    const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', {});
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE reprint_requests'))!;
    expect(upd.params[0]).toBe('vendor'); // internal cost on the producer
    expect(upd.params[4]).toBe(false); // billable=false → free replacement for the school
    expect(res.data.charge_responsibility).toBe('vendor');
    expect(res.data.billable).toBe(false);
    // approval audited (C57)
    expect(pool.calls.some((c) => c.sql.includes('INTO reprint_audit') && c.params[1] === 'approve')).toBe(true);
  });

  it('operational mistakes (edumid/vendor/subvendor) are NOT charged to the school (C38/C57)', async () => {
    for (const [reason, resp] of [
      ['edumid_mistake', 'edumid'],
      ['vendor_mistake', 'vendor'],
      ['subvendor_mistake', 'subvendor'],
    ] as const) {
      const pool = mockPool(resolveHandlers({ reason, rateUnitPrice: '10' }));
      const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', {});
      expect(res.data.charge_responsibility).toBe(resp);
      expect(res.data.billable).toBe(false);
    }
  });

  it('courier damage/loss → logistics (never the school); approver may override to edumid only (C38)', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'courier_loss', rateUnitPrice: '10' }));
    const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', {});
    expect(res.data.charge_responsibility).toBe('logistics');
    expect(res.data.billable).toBe(false);

    // C38 tie: the approver may assign it to EdumID instead — but not to the school.
    const poolEdumid = mockPool(resolveHandlers({ reason: 'courier_loss', rateUnitPrice: '10' }));
    const resEdumid = await new ReprintService(poolEdumid as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', {
      charge_responsibility: 'edumid',
    });
    expect(resEdumid.data.charge_responsibility).toBe('edumid');

    const poolSchool = mockPool(resolveHandlers({ reason: 'courier_loss', rateUnitPrice: '10' }));
    await expect(
      new ReprintService(poolSchool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { charge_responsibility: 'school' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('unclear responsibility ("other") → held + status hold, charges NOT finalised (C38)', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'other', rateUnitPrice: '10' }));
    const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', {});
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE reprint_requests'))!;
    expect(upd.params[0]).toBe('held');
    expect(upd.params[2]).toBe(null); // unit_price NOT finalised
    expect(upd.params[3]).toBe(null); // total_charge NOT finalised
    expect(upd.params[4]).toBe(false); // not billable
    expect(upd.params[7]).toBe('hold');
    expect(res.data.status).toBe('hold');
    expect(res.data.total_charge).toBe(null);
    // No rate lookup is even needed — charges are not finalised for a held reprint.
    expect(pool.calls.some((c) => c.sql.includes('($2::uuid IS NULL OR vendor_id = $2)'))).toBe(false);
  });

  // ── Vendor-fault reprints (damaged card / delivery discrepancy) → NON-PAID vendor bucket ──

  it('delivery_discrepancy (marked delivered but not received) → vendor, FREE to the school (C38)', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'delivery_discrepancy', rateUnitPrice: '10' }));
    const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', {});
    expect(res.data.charge_responsibility).toBe('vendor');
    expect(res.data.billable).toBe(false);
  });

  it('report returns the vendor_reprints bucket (non-paid vendor/subvendor fault) + lost_sub_project group', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('vendor_reprint_count')
          ? {
              rows: [
                {
                  total_reprints: 6, total_quantity: 9,
                  billable_count: 4, customer_billing_total: '600',
                  free_replacement_count: 2, free_replacement_quantity: 5, internal_cost_liability_total: '150',
                  held_count: 0, held_quantity: 0,
                  vendor_reprint_count: 2, vendor_reprint_quantity: 5, vendor_reprint_internal_cost: '150',
                  lost_sub_project_count: 3, lost_sub_project_quantity: 4, lost_sub_project_total: '450',
                },
              ],
            }
          : undefined,
      (sql: string) =>
        sql.includes('GROUP BY r.charge_responsibility')
          ? { rows: [{ charge_responsibility: 'vendor', count: 2, quantity: 5, total_charge: '150', billable: false }] }
          : undefined,
    ]);
    const res = await new ReprintService(pool as any).report(superAdmin, {});
    expect(res.data.vendor_reprints).toEqual({ count: 2, quantity: 5, internal_cost_liability: 150 });
    expect(res.data.lost_sub_project).toEqual({ count: 3, quantity: 4, customer_billing_total: 450 });
    expect(res.data.customer_billing).toEqual({ billable_count: 4, total: 600 });
  });

  it('list honours the C38 responsibility filter (vendor bucket)', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('charge_responsibility = $') && sql.includes('FROM reprint_requests r')
          ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', charge_responsibility: 'vendor' }] }
          : undefined,
    ]);
    const res = await new ReprintService(pool as any).list(superAdmin, { responsibility: 'vendor' } as any);
    const q = pool.calls.find((c) => c.sql.includes('charge_responsibility = $'))!;
    expect(q.params).toContain('vendor');
    expect(res.data[0].id).toBe('7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012');
  });

  // ── Owner routing ruling: Type-1 manufacturer (self-print) vs Type-2 service provider (admin print) ──

  it('Type-1 manufacturer (own hardware) → routing_target=vendor_self_print; its own print manager prints', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'school_data_error', rateUnitPrice: '10', canPrintSelf: true }));
    const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { charge_communicated: true });
    expect(res.data.routing_target).toBe('vendor_self_print');
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE reprint_requests'))!;
    expect(upd.params).toContain('vendor_self_print');
  });

  it('Type-2 service provider (no hardware) → routing_target=admin_print; Admin Print Manager prints', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'school_data_error', rateUnitPrice: '10', canPrintSelf: false }));
    const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { charge_communicated: true });
    expect(res.data.routing_target).toBe('admin_print');
  });

  it('a held reprint has no routing target (route decided only on approve)', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'other', rateUnitPrice: '10' }));
    const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', {});
    expect(res.data.routing_target).toBe(null);
  });

  // ── C8=A release to production (linked reprint sub-batch) ──

  it('releases an approved reprint as a linked reprint sub-batch (C8=A): creates the production job + links + in_production', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =')
          ? {
              rows: [{
                id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', order_id: 'order-1', project_id: 'project-1', status: 'approved',
                charge_responsibility: 'vendor', billable: false, routing_target: 'vendor_self_print',
              }],
            }
          : undefined,
      (sql: string) =>
        sql.includes('INTO production_jobs')
          ? { rows: [{ id: 'job-1', print_order_id: 'order-1', status: 'released', reprint_id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012' }] }
          : undefined,
      (sql: string) =>
        sql.includes("SET status = 'in_production'")
          ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'in_production', linked_order_id: 'order-1', linked_subbatch_id: 'job-1' }] }
          : undefined,
    ]);
    const res = await new ReprintService(pool as any).releaseProduction(mainVendor, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012');
    expect(res.data.subbatch_id).toBe('job-1');
    expect(res.data.status).toBe('in_production');
    expect(res.data.routing_target).toBe('vendor_self_print');
    const jobIns = pool.calls.find((c) => c.sql.includes('INTO production_jobs'))!;
    expect(jobIns.params[0]).toBe('order-1'); // print_order_id = original order
    expect(jobIns.params).toContain('7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012');  // reprint_id tags the sub-batch
    const upd = pool.calls.find((c) => c.sql.includes("SET status = 'in_production'"))!;
    expect(upd.params).toContain('order-1');  // linked_order_id
    expect(upd.params).toContain('job-1');    // linked_subbatch_id
  });

  it('refuses to release a reprint that is not yet approved (C8=A)', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =')
          ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', order_id: 'order-1', status: 'pending' }] }
          : undefined,
    ]);
    const svc = new ReprintService(pool as any);
    await expect(svc.releaseProduction(mainVendor, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012')).rejects.toThrow(BadRequestException);
  });

  it('only a vendor-side approver or Super Admin may release to production', async () => {
    const pool = mockPool();
    const svc = new ReprintService(pool as any);
    await expect(svc.releaseProduction(principal, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012')).rejects.toThrow(ForbiddenException);
  });

  it('an explicit decision="hold" is held for investigation without finalising charges (C38)', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'school_data_error', rateUnitPrice: '10' }));
    const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { decision: 'hold' });
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE reprint_requests'))!;
    expect(upd.params[0]).toBe('held');
    expect(upd.params[7]).toBe('hold');
    expect(res.data.total_charge).toBe(null);
  });

  it('school_data_error → school; billable ONLY once the school was told charge+reason (C57)', async () => {
    // Told → billable, priced from the rate source, total = unit_price x quantity.
    const told = mockPool(resolveHandlers({ reason: 'school_data_error', rateUnitPrice: '10' }));
    const resTold = await new ReprintService(told as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { charge_communicated: true });
    const updTold = told.calls.find((c) => c.sql.includes('UPDATE reprint_requests'))!;
    expect(updTold.params[0]).toBe('school');
    expect(updTold.params[4]).toBe(true); // billable
    expect(updTold.params[2]).toBe(10); // unit_price
    expect(updTold.params[3]).toBe(30); // total_charge = 10 x 3
    expect(resTold.data.billable).toBe(true);

    // NOT told → resolved but billable=false (school must still be told, C57).
    const notTold = mockPool(resolveHandlers({ reason: 'school_data_error', rateUnitPrice: '10' }));
    const resNotTold = await new ReprintService(notTold as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', {});
    const updNotTold = notTold.calls.find((c) => c.sql.includes('UPDATE reprint_requests'))!;
    expect(updNotTold.params[0]).toBe('school');
    expect(updNotTold.params[4]).toBe(false); // NOT billable yet
    expect(resNotTold.message).toMatch(/tell the school the charge/i);
  });

  it('lost_damaged / changed_photo / duplicate_request are the school’s responsibility (C38)', async () => {
    for (const reason of ['lost_damaged', 'changed_photo', 'duplicate_request'] as const) {
      const pool = mockPool(resolveHandlers({ reason, rateUnitPrice: '10' }));
      const res = await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { charge_communicated: true });
      expect(res.data.charge_responsibility).toBe('school');
      expect(res.data.billable).toBe(true);
    }
  });

  it('a school-responsible reprint cannot be resolved with no rate configured (C57)', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'school_data_error', rateUnitPrice: null }));
    await expect(new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { charge_communicated: true }))
      .rejects.toThrow(BadRequestException);
  });

  // ── C57 bill gate ──

  it('bills a school reprint only after the school confirms the charge + reason (C57)', async () => {
    const billableRow = {
      id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'approved', billable: true, total_charge: '30', quantity: 3,
    };
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =') ? { rows: [billableRow] } : undefined),
      (sql: string) => (sql.includes('UPDATE reprint_requests') ? { rows: [{ ...billableRow, status: 'billed', billed_at: 'now' }] } : undefined),
    ]);
    const res = await new ReprintService(pool as any).bill(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { school_confirmed: true });
    expect(res.data.status).toBe('billed');
    expect(pool.calls.some((c) => c.sql.includes('INTO reprint_audit') && c.params[1] === 'bill')).toBe(true);

    // Without the school's confirmation → rejected (C57).
    const noConfirm = mockPool([
      (sql: string) => (sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =') ? { rows: [billableRow] } : undefined),
    ]);
    await expect(new ReprintService(noConfirm as any).bill(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { school_confirmed: false }))
      .rejects.toThrow(BadRequestException);

    // A non-billable (free) reprint is never billed to the school.
    const freeRow = { id: '8d0f77b2-2c3e-4f4a-0b5c-6d7e8f901234', status: 'approved', billable: false, total_charge: null, quantity: 2 };
    const freePool = mockPool([
      (sql: string) => (sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =') ? { rows: [freeRow] } : undefined),
    ]);
    await expect(new ReprintService(freePool as any).bill(superAdmin, '8d0f77b2-2c3e-4f4a-0b5c-6d7e8f901234', { school_confirmed: true }))
      .rejects.toThrow(BadRequestException);
  });

  // ── D1 §20.1 cost: the school reprint charge is EXPOSED to Accountant + vendor finance ──

  it('billing a school reprint creates a client INVOICE so the charge is visible to the Accountant and vendor finance (D1)', async () => {
    const billableRow = {
      id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', order_id: 'order-1', project_id: 'project-1', client_id: 'client-1',
      status: 'approved', billable: true, total_charge: '30', quantity: 3,
    };
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =') ? { rows: [billableRow] } : undefined),
      (sql: string) => (sql.includes('UPDATE reprint_requests') ? { rows: [{ ...billableRow, status: 'billed', billed_at: 'now' }] } : undefined),
      (sql: string) => (sql.includes('nextval') ? { rows: [{ n: 100123 }] } : undefined),
      (sql: string, params: any[]) =>
        sql.includes('INTO invoices')
          ? { rows: [{ id: 'inv-1', invoice_no: params[2], amount: params[4] }] }
          : undefined,
    ]);
    const res = await new ReprintService(pool as any).bill(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { school_confirmed: true });
    expect(res.data.status).toBe('billed');
    const inv = pool.calls.find((c) => c.sql.includes('INTO invoices'));
    expect(inv).toBeDefined();
    // The charge uses the reprint's OWN computed total (no invented price), for the reprint's school.
    expect(inv!.params).toContain('client-1');           // client_id → the school
    expect(inv!.params).toContain('project-1');           // project_id
    expect(inv!.params).toContain('INV100123');           // system invoice_no
    expect(inv!.params).toContain(30);                    // amount = reprint total_charge
    expect(inv!.sql).toContain("'reprint'");              // invoice kind marks it as a reprint charge
    expect(inv!.sql).toContain("'issued'");               // issued → surfaces to Accountant + vendor finance
  });

  it('a free (non-billable) reprint creates NO invoice — nothing is charged to the school (C38)', async () => {
    const freeRow = {
      id: '8d0f77b2-2c3e-4f4a-0b5c-6d7e8f901234', order_id: 'order-1', project_id: 'project-1', client_id: 'client-1',
      status: 'approved', billable: false, total_charge: null, quantity: 2,
    };
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =') ? { rows: [freeRow] } : undefined),
      (sql: string) => (sql.includes('UPDATE reprint_requests') ? { rows: [{ ...freeRow, status: 'billed' }] } : undefined),
    ]);
    // bill() rejects a non-billable reprint outright, so no invoice can be raised.
    await expect(new ReprintService(pool as any).bill(superAdmin, '8d0f77b2-2c3e-4f4a-0b5c-6d7e8f901234', { school_confirmed: true }))
      .rejects.toThrow(BadRequestException);
    expect(pool.calls.some((c) => c.sql.includes('INTO invoices'))).toBe(false);
  });

  // ── audit on adjustment (C31/C57) ──

  it('re-resolving a decided reprint is an audited ADJUSTMENT capturing the quantity change (C31)', async () => {
    const pool = mockPool(
      resolveHandlers({ reason: 'school_data_error', status: 'approved', quantity: 3, rateUnitPrice: '10', responsibility: 'school' }),
    );
    await new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { quantity: 5, charge_communicated: true });
    const audit = pool.calls.find((c) => c.sql.includes('INTO reprint_audit'))!;
    expect(audit.params[1]).toBe('adjustment'); // not 'approve' — it is a re-decision
    const detail = JSON.parse(audit.params[5]);
    expect(detail.quantity_changed).toBe(true);
    expect(detail.previous_quantity).toBe(3);
    expect(detail.quantity).toBe(5);
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE reprint_requests'))!;
    expect(upd.params[5]).toBe(5); // adjusted quantity persisted
    expect(upd.params[3]).toBe(50); // total recomputed = 10 x 5
  });

  it('rejecting a reprint requires a reason and is audited (C38)', async () => {
    const base = resolveHandlers({ reason: 'school_data_error' });
    const noReason = mockPool(base);
    await expect(new ReprintService(noReason as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { decision: 'rejected' }))
      .rejects.toThrow(BadRequestException);
    expect(noReason.calls.some((c) => c.sql.includes('UPDATE reprint_requests'))).toBe(false);

    const withReason = mockPool([
      ...base,
      (sql: string) => (sql.includes('UPDATE reprint_requests') ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'rejected', reject_reason: 'not eligible' }] } : undefined),
    ]);
    const res = await new ReprintService(withReason as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', {
      decision: 'rejected',
      reject_reason: 'not eligible',
    });
    expect(res.data.status).toBe('rejected');
    expect(withReason.calls.some((c) => c.sql.includes('INTO reprint_audit') && c.params[1] === 'reject')).toBe(true);
  });

  it('a school-side caller cannot resolve or set rates (server-side authz)', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'school_data_error' }));
    const svc = new ReprintService(pool as any);
    await expect(svc.resolve(principal, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { charge_communicated: true })).rejects.toThrow(ForbiddenException);
    await expect(svc.setRate(principal, { unit_price: 10 })).rejects.toThrow(ForbiddenException);
  });

  it('a billed reprint cannot be re-resolved', async () => {
    const pool = mockPool(resolveHandlers({ reason: 'school_data_error', status: 'billed' }));
    await expect(new ReprintService(pool as any).resolve(superAdmin, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', {})).rejects.toThrow(BadRequestException);
  });

  // ── create + tenant scoping ──

  it('create references the original order/student and stamps the token requester (C31/C38)', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('FROM print_orders po') && sql.includes('JOIN clients c')
          ? { rows: [{ order_id: 'order-1', project_id: 'project-1', client_id: 'client-1', owner_vendor_id: 'vendor-1', servicing_vendor_id: null }] }
          : undefined,
      (sql: string) =>
        sql.includes('INTO reprint_requests')
          ? { rows: [{ id: '9e1a88c3-3d4f-4a5b-1c6d-7e8f90123456', order_id: 'order-1', project_id: 'project-1', original_student_id: 'student-1', reason: 'school_data_error', quantity: 2, requester_id: 'user-p', status: 'pending' }] }
          : undefined,
    ]);
    const res = await new ReprintService(pool as any).create(principal, {
      order_id: 'order-1',
      original_student_id: 'student-1',
      reason: 'school_data_error',
      quantity: 2,
    });
    const ins = pool.calls.find((c) => c.sql.includes('INTO reprint_requests'))!;
    expect(ins.params).toContain('order-1');
    expect(ins.params).toContain('student-1');
    expect(ins.params).toContain('user-p'); // requester from the token, not the body
    expect(res.data.status).toBe('pending');

    // Cross-tenant order → not visible (empty-not-leak 404).
    const otherSchool = { sub: 'u2', role: 'school_admin', vendor: null, client: 'client-OTHER' };
    const crossPool = mockPool([
      (sql: string) =>
        sql.includes('FROM print_orders po') && sql.includes('JOIN clients c')
          ? { rows: [{ order_id: 'order-1', project_id: 'project-1', client_id: 'client-1', owner_vendor_id: 'vendor-1', servicing_vendor_id: null }] }
          : undefined,
    ]);
    await expect(
      new ReprintService(crossPool as any).create(otherSchool as any, {
        order_id: 'order-1',
        original_student_id: 'student-1',
        reason: 'school_data_error',
        quantity: 2,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('create is 403 for Student/Parent/Staff/Teacher (not the school office — owner spec item 3)', async () => {
    const pool = mockPool();
    const svc = new ReprintService(pool as any);
    for (const u of [
      { sub: 'u-stu', role: 'student', vendor: null, client: 'client-1' },
      { sub: 'u-par', role: 'parent', vendor: null, client: 'client-1' },
      { sub: 'u-st', role: 'staff', vendor: null, client: 'client-1' },
      { sub: 'u-t', role: 'teacher', vendor: null, client: 'client-1' },
    ]) {
      await expect(
        svc.create(u as any, { order_id: 'order-1', original_student_id: 'student-1', reason: 'school_data_error', quantity: 2 } as any),
      ).rejects.toMatchObject({ status: 403, response: { code: 'REPRINT_NOT_PERMITTED' } });
    }
    // No order row was fetched — the role gate fires before any scope query.
    expect(pool.calls.some((c) => c.sql.includes('FROM print_orders po'))).toBe(false);
  });

  it('create is allowed for a vendor and for Super Admin (reprint actors)', async () => {
    for (const u of [mainVendor, superAdmin]) {
      const pool = mockPool([
        (sql: string) =>
          sql.includes('FROM print_orders po') && sql.includes('JOIN clients c')
            ? { rows: [{ order_id: 'order-1', project_id: 'project-1', client_id: 'client-1', owner_vendor_id: 'vendor-1', servicing_vendor_id: null }] }
            : undefined,
        (sql: string) =>
          sql.includes('INTO reprint_requests')
            ? { rows: [{ id: '9e1a88c3-3d4f-4a5b-1c6d-7e8f90123456', order_id: 'order-1', status: 'pending' }] }
            : undefined,
      ]);
      const res = await new ReprintService(pool as any).create(u as any, {
        order_id: 'order-1',
        original_student_id: 'student-1',
        reason: 'school_data_error',
        quantity: 2,
      } as any);
      expect(res.data.status).toBe('pending');
    }
  });

  it('list is scoped — a school sees only its own reprints', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('FROM reprint_requests r') ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'approved' }] } : undefined,
    ]);
    const res = await new ReprintService(pool as any).list(principal, {});
    expect(res.data.length).toBe(1);
    const q = pool.calls[0];
    expect(q.sql).toContain('c.id = $1'); // scoped to the caller's client
    expect(q.params).toContain('client-1');
  });

  // ── C38 report: customer billing vs internal cost ──

  it('report keeps CUSTOMER BILLING separate from INTERNAL COST LIABILITY and includes free replacements (C38)', async () => {
    const vendorPool = mockPool([
      (sql: string) =>
        sql.includes('COALESCE(SUM(r.total_charge) FILTER (WHERE r.billable),0) AS customer_billing_total')
          ? {
              rows: [
                {
                  total_reprints: 3, total_quantity: 8,
                  billable_count: 1, customer_billing_total: '30',
                  free_replacement_count: 2, free_replacement_quantity: 5,
                  internal_cost_liability_total: '50',
                  held_count: 0, held_quantity: 0,
                },
              ],
            }
          : undefined,
      (sql: string) => (sql.includes('GROUP BY r.charge_responsibility') ? { rows: [] } : undefined),
    ]);
    const res = await new ReprintService(vendorPool as any).report(mainVendor, {});
    expect(res.data.scope).toBe('vendor');
    expect(res.data.customer_billing.total).toBe(30); // charged to the school (separate)
    expect(res.data.internal_cost_liability.total).toBe(50); // internal cost (separate)
    expect(res.data.free_replacements.count).toBe(2); // free replacements included (C38)
    expect(res.data.free_replacements.quantity).toBe(5);
    // customer billing and internal cost are distinct ledgers — never summed together.
    expect(res.data.customer_billing.total).not.toBe(res.data.internal_cost_liability.total);
    // the vendor sees only its own scope (tenant predicate present).
    const totalsQuery = vendorPool.calls.find((c) => c.sql.includes('customer_billing_total'))!;
    expect(totalsQuery.sql).toContain('c.owner_vendor_id = $1');
    expect(totalsQuery.params).toContain('vendor-1');

    // Super Admin is platform-wide (no tenant predicate).
    const saPool = mockPool([
      (sql: string) =>
        sql.includes('customer_billing_total')
          ? { rows: [{ total_reprints: 0, total_quantity: 0, billable_count: 0, customer_billing_total: '0', free_replacement_count: 0, free_replacement_quantity: 0, internal_cost_liability_total: '0', held_count: 1, held_quantity: 2 }] }
          : undefined,
      (sql: string) => (sql.includes('GROUP BY r.charge_responsibility') ? { rows: [] } : undefined),
    ]);
    const saRes = await new ReprintService(saPool as any).report(superAdmin, {});
    expect(saRes.data.scope).toBe('platform');
    expect(saPool.calls.find((c) => c.sql.includes('customer_billing_total'))!.sql).not.toContain('c.owner_vendor_id = $1');
    expect(saRes.data.held.count).toBe(1); // held reprints reported on their own
  });

  it('a non-scope caller (no vendor/client) is blocked from reprint data (server-side authz)', async () => {
    const pool = mockPool();
    const svc = new ReprintService(pool as any);
    await expect(svc.list({ sub: 'u', role: 'teacher', vendor: null, client: null } as any, {}))
      .rejects.toThrow(ForbiddenException);
    await expect(svc.report({ sub: 'u', role: 'teacher', vendor: null, client: null } as any, {}))
      .rejects.toThrow(ForbiddenException);
  });

  // ── C1=A school-side two-stage approval ──

  describe('schoolApprove (C1=A two-stage)', () => {
    const schoolPrincipal = { sub: 'user-p', role: 'school_admin', vendor: null, client: 'client-1' };

    it('a school-side approver approves a pending reprint, recording school_approved_by/at; status stays pending', async () => {
      const pool = mockPool([
        // load the reprint scoped to the caller's client
        (sql: string) =>
          sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =') && sql.includes('c.id =')
            ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'pending', school_approved_by: null, school_approved_at: null, requester_id: 'user-s1' }] }
            : undefined,
        // the UPDATE echo — capture params to assert
        (sql: string, params: any[]) =>
          sql.includes('UPDATE reprint_requests') && sql.includes('school_approved_by')
            ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'pending', school_approved_by: params[0], school_approved_at: new Date(), requester_id: 'user-s1' }] }
            : undefined,
      ]);
      const svc = new ReprintService(pool as any);
      const res = await svc.schoolApprove(schoolPrincipal, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012');
      const upd = pool.calls.find((c) => c.sql.includes('UPDATE reprint_requests') && c.sql.includes('school_approved_by'))!;
      expect(upd.params[0]).toBe('user-p'); // approver = VERIFIED token, never a body field
      expect(res.data.status).toBe('pending'); // two-stage: resolve stays vendor/SA
      // audited
      const audit = pool.calls.find((c) => c.sql.includes('INTO reprint_audit'));
      expect(audit?.params?.[1]).toBe('school.approve');
    });

    it('a caller outside the reprint client is denied (scoped, empty-not-leak)', async () => {
      const pool = mockPool();
      const svc = new ReprintService(pool as any);
      await expect(svc.schoolApprove({ sub: 'u-x', role: 'school_admin', vendor: null, client: 'client-OTHER' } as any, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012'))
        .rejects.toThrow(NotFoundException);
    });

    it('an already-school-approved reprint cannot be approved again', async () => {
      const pool = mockPool([
        (sql: string) =>
          sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =')
            ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'pending', school_approved_by: 'user-p2', school_approved_at: new Date(), requester_id: 'user-s1' }] }
            : undefined,
      ]);
      const svc = new ReprintService(pool as any);
      await expect(svc.schoolApprove(schoolPrincipal, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012')).rejects.toThrow(BadRequestException);
    });

    it('(item 6 + VP removal) Teacher/Staff/Student/Parent/Coordinator/Driver/Vice Principal are 403 SCHOOL_APPROVE_NOT_PERMITTED — receipt confirmation is Principal/Super Principal ONLY', async () => {
      const pool = mockPool();
      const svc = new ReprintService(pool as any);
      for (const u of [
        { sub: 'u-t', role: 'teacher', vendor: null, client: 'client-1' },
        { sub: 'u-st', role: 'staff', vendor: null, client: 'client-1' },
        { sub: 'u-s', role: 'student', vendor: null, client: 'client-1' },
        { sub: 'u-p', role: 'parent', vendor: null, client: 'client-1' },
        { sub: 'u-co', role: 'school_coordinator', vendor: null, client: 'client-1' },
        { sub: 'u-d', role: 'driver', vendor: null, client: 'client-1' },
        { sub: 'u-vp', role: 'vice_principal', vendor: null, client: 'client-1' },
      ]) {
        await expect(svc.schoolApprove(u as any, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012'))
          .rejects.toMatchObject({ status: 403, response: { code: 'SCHOOL_APPROVE_NOT_PERMITTED' } });
      }
      // Gate fires before any row query.
      expect((pool as any).calls?.some?.((c: any) => c.sql.includes('FROM reprint_requests')) ?? false).toBe(false);
    });
  });

  // ── C6=A cancel (requester-only, pending|hold, pre-release) ──

  describe('cancel (C6=A)', () => {
    const requester = { sub: 'user-s1', role: 'school_admin', vendor: null, client: 'client-1' };

    it('the requester cancels a PENDING reprint → cancelled, records cancelled_at/cancel_reason, audited', async () => {
      const pool = mockPool([
        (sql: string) =>
          sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =')
            ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'pending', requester_id: 'user-s1', cancelled_at: null }] }
            : undefined,
        (sql: string, params: any[]) =>
          sql.includes('UPDATE reprint_requests') && sql.includes("status = 'cancelled'")
            ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'cancelled', cancelled_at: new Date(), cancel_reason: params[0], requester_id: 'user-s1' }] }
            : undefined,
      ]);
      const svc = new ReprintService(pool as any);
      const res = await svc.cancel(requester, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { cancel_reason: 'card found' });
      expect(res.data.status).toBe('cancelled');
      const upd = pool.calls.find((c) => c.sql.includes("status = 'cancelled'"))!;
      expect(upd.params[0]).toBe('card found');
      const audit = pool.calls.find((c) => c.sql.includes('INTO reprint_audit'));
      expect(audit?.params?.[1]).toBe('cancel');
    });

    it('only the requester (or Super Admin) may cancel', async () => {
      const pool = mockPool([
        (sql: string) =>
          sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =')
            ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'pending', requester_id: 'user-OTHER', cancelled_at: null }] }
            : undefined,
      ]);
      const svc = new ReprintService(pool as any);
      await expect(svc.cancel(requester, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { cancel_reason: 'x' })).rejects.toThrow(ForbiddenException);
    });

    it('a non-cancellable status (approved/billed/rejected/cancelled) is refused', async () => {
      for (const status of ['approved', 'billed', 'rejected', 'cancelled']) {
        const pool = mockPool([
          (sql: string) =>
            sql.includes('FROM reprint_requests r') && sql.includes('WHERE r.id =')
              ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status, requester_id: 'user-s1', cancelled_at: null }] }
              : undefined,
        ]);
        const svc = new ReprintService(pool as any);
        await expect(svc.cancel(requester, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { cancel_reason: 'x' })).rejects.toThrow(BadRequestException);
      }
    });
  });

  // ── C9=B dedicated evidence upload ──

  describe('storeEvidence (C9=B)', () => {
    it('stores a file privately and returns only an opaque evidence_ref, never the path/bytes', async () => {
      process.env.REPRINT_EVIDENCE_DIR = os.tmpdir();
      const pool = mockPool([
        (sql: string) =>
          sql.includes('INTO reprint_evidence')
            ? { rows: [{ id: 'ev-1', storage_key: 'client-1/reprint/abc.png', mime: 'image/png', size: 100, kind: 'reprint' }] }
            : undefined,
      ]);
      const svc = new ReprintService(pool as any);
      const res = await svc.storeEvidence(
        { sub: 'user-p', role: 'school_admin', vendor: null, client: 'client-1' } as any,
        { buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), mimetype: 'image/png', size: 100, originalname: 'photo.png' },
        'reprint',
      );
      expect(res.data.evidence_ref).toBe('ev-1');
      expect(JSON.stringify(res)).not.toContain('storage_key');
      expect(JSON.stringify(res)).not.toContain('abc.png'); // path/bytes never returned (C9=B)
      const ins = pool.calls.find((c) => c.sql.includes('INTO reprint_evidence'))!;
      expect(ins.params).toContain('reprint');
      expect(ins.params[2]).toBe(100); // size
    });

    it('rejects a non-JPG/PNG/WEBP/PDF file (sniffed, not just declared)', async () => {
      const pool = mockPool();
      const svc = new ReprintService(pool as any);
      await expect(
        svc.storeEvidence(
          { sub: 'user-p', role: 'school_admin', vendor: null, client: 'client-1' } as any,
          { buffer: Buffer.from('plain text'), mimetype: 'application/octet-stream', size: 10, originalname: 'x.bin' },
          'reprint',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a file over 10 MB', async () => {
      const pool = mockPool();
      const svc = new ReprintService(pool as any);
      await expect(
        svc.storeEvidence(
          { sub: 'user-p', role: 'school_admin', vendor: null, client: 'client-1' } as any,
          { buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]), mimetype: 'image/png', size: 11 * 1024 * 1024, originalname: 'big.png' },
          'reprint',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ── UUID-format guard on every :id mutation (empty-not-leak convention) ──
  // A garbage / non-UUID id must 404 (NotFoundException) BEFORE any SQL is
  // issued — never reach pg and 500 with `invalid input syntax for type uuid`.
  // Same contract as complaints loadOwn (3c63a7f) + school-data tracking (ce6bb0a).
  const schoolApprover = { sub: 'user-p', role: 'school_admin', vendor: null, client: 'client-1' };

  it('404s a garbage id on school-approve with ZERO pool.query (never reaches pg)', async () => {
    const pool = mockPool();
    const svc = new ReprintService(pool as any);
    await expect(svc.schoolApprove(schoolApprover, 'not-a-uuid')).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('404s a garbage id on cancel / release / resolve / bill with ZERO pool.query', async () => {
    const pool = mockPool();
    const svc = new ReprintService(pool as any);
    await expect(svc.cancel(schoolApprover, 'not-a-uuid', { cancel_reason: 'x' })).rejects.toThrow(NotFoundException);
    await expect(svc.releaseProduction(schoolApprover, 'not-a-uuid')).rejects.toThrow(NotFoundException);
    await expect(svc.resolve(schoolApprover, 'not-a-uuid', {})).rejects.toThrow(NotFoundException);
    await expect(svc.bill(schoolApprover, 'not-a-uuid', { school_confirmed: true })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });
});