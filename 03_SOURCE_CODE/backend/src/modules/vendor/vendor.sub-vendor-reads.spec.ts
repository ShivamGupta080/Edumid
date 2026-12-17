import { VendorService } from './vendor.service';

/**
 * Sub-vendor web-console READ endpoints (mock-pool unit spec, no live DB):
 *   GET /vendor/my-orders — public-catalog orders placed THROUGH this vendor
 *   GET /vendor/tickets   — complaints assigned to this vendor for its client
 *
 * Both are own-scope-only (BR-004) and honest-empty (`{data:null}` +
 * `meta.reason`) when the schema has no matching row. The tenant filter is
 * asserted directly on the SQL/params, and a school-side caller (client claim)
 * is refused BEFORE any query (D-93) so a school login cannot enumerate a
 * vendor's orders or tickets.
 */
describe('VendorService — sub-vendor reads (my-orders, tickets)', () => {
  function mockPool(rows: any[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      return { rows, rowCount: rows.length };
    });
    return { query, calls };
  }

  const sv = { sub: 'u-sv', role: 'vendor_admin', vendor: 'a1b2c3d4-0001-4000-8000-000000000001', client: null } as any;

  describe('myOrders', () => {
    it('scopes by public_orders.vendor_id and binds only the vendor claim', async () => {
      const { query, calls } = mockPool([]);
      const svc = new VendorService({ query } as any);
      await svc.myOrders(sv);
      expect(calls).toHaveLength(1);
      expect(calls[0].sql).toMatch(/FROM public_orders po/);
      expect(calls[0].sql).toMatch(/WHERE po\.vendor_id = \$1/);
      expect(calls[0].params).toEqual([sv.vendor]);
    });

    it('honest empty: no rows → {data:null, meta.reason:no_my_orders}', async () => {
      const { query } = mockPool([]);
      const svc = new VendorService({ query } as any);
      const res: any = await svc.myOrders(sv);
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('no_my_orders');
    });

    it('maps numeric money columns and keeps real fields', async () => {
      const { query } = mockPool([
        {
          id: 'po1',
          public_ref: 'PUB-1',
          order_id: 'o1',
          project_id: 'p1',
          project_name: 'Classes DEMO100',
          client_id: 'c1',
          client_name: 'EdumID Demo Public School',
          amount_total: '1200.00',
          advance_amount: '300.00',
          payment_status: 'paid',
          payment_link: null,
          payment_ref: 'RZP-1',
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-02T00:00:00Z',
        },
      ]);
      const svc = new VendorService({ query } as any);
      const res: any = await svc.myOrders(sv);
      expect(res.data[0].amount_total).toBe(1200);
      expect(res.data[0].advance_amount).toBe(300);
      expect(res.data[0].payment_status).toBe('paid');
      expect(res.data[0].public_ref).toBe('PUB-1');
    });

    it('D-93: school-side caller (client claim) → 403 NOT_AUTHORISED, no query', async () => {
      const { query, calls } = mockPool([]);
      const svc = new VendorService({ query } as any);
      await expect(
        svc.myOrders({ sub: 'p1', role: 'school_admin', vendor: 'v-owner', client: 'c1' } as any),
      ).rejects.toMatchObject({ response: { code: 'NOT_AUTHORISED' } });
      expect(calls).toHaveLength(0);
    });

    it('no vendor scope → data null, reason no_vendor_scope, no query', async () => {
      const { query, calls } = mockPool([]);
      const svc = new VendorService({ query } as any);
      const res: any = await svc.myOrders({ sub: 'u', role: 'field_executive', vendor: null, client: null } as any);
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('no_vendor_scope');
      expect(calls).toHaveLength(0);
    });
  });

  describe('tickets', () => {
    it('scopes by assigned_to_vendor_id AND client owner-or-servicing', async () => {
      const { query, calls } = mockPool([]);
      const svc = new VendorService({ query } as any);
      await svc.tickets(sv);
      expect(calls).toHaveLength(1);
      expect(calls[0].sql).toMatch(/FROM complaints cm/);
      expect(calls[0].sql).toMatch(/assigned_to_vendor_id = \$1/);
      expect(calls[0].sql).toMatch(/owner_vendor_id = \$1 OR c\.servicing_vendor_id = \$1/);
      expect(calls[0].sql).toMatch(/cm\.deleted_at IS NULL/);
      expect(calls[0].params).toEqual([sv.vendor]);
    });

    it('honest empty: no rows → {data:null, meta.reason:no_tickets}', async () => {
      const { query } = mockPool([]);
      const svc = new VendorService({ query } as any);
      const res: any = await svc.tickets(sv);
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('no_tickets');
    });

    it('maps a real ticket row (reopen_count defaults to 0)', async () => {
      const { query } = mockPool([
        {
          id: 't1',
          subject: 'Photo rejected',
          status: 'open',
          priority: 'high',
          client_id: 'c1',
          client_name: 'EdumID Demo Public School',
          created_at: '2026-12-01T00:00:00Z',
          updated_at: null,
          assigned_at: '2026-12-01T01:00:00Z',
          response_by: null,
          resolution_by: null,
          responded_at: null,
          resolved_at: null,
          closed_at: null,
          reopen_count: null,
        },
      ]);
      const svc = new VendorService({ query } as any);
      const res: any = await svc.tickets(sv);
      expect(res.data[0].subject).toBe('Photo rejected');
      expect(res.data[0].status).toBe('open');
      expect(res.data[0].reopen_count).toBe(0);
      expect(res.data[0].client_name).toBe('EdumID Demo Public School');
    });

    it('D-93: school-side caller → 403 NOT_AUTHORISED, no query', async () => {
      const { query, calls } = mockPool([]);
      const svc = new VendorService({ query } as any);
      await expect(
        svc.tickets({ sub: 'p1', role: 'school_admin', vendor: 'v-owner', client: 'c1' } as any),
      ).rejects.toMatchObject({ response: { code: 'NOT_AUTHORISED' } });
      expect(calls).toHaveLength(0);
    });
  });
});
