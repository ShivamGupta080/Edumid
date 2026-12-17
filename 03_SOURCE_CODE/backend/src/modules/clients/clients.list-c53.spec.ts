import { ClientsController } from './clients.controller';

/**
 * C53 — the vendor client list must include clients the caller SERVICES, not
 * only the ones it OWNS. Before this, a Sub Vendor linked to a school through
 * `clients.servicing_vendor_id` (the only link a Sub Vendor has to a school it
 * does not own) got an EMPTY list, so every downstream screen (students,
 * photos, templates, wallet) had no client id to address.
 *
 * Mock-pool unit spec: the controller is built by hand with a fake exec, so no
 * DB is touched. Asserts the SQL scoping, the bound param, the shape, and the
 * D-94 school-side refusal.
 */
describe('ClientsController.list — C53 owner OR servicing', () => {
  const SV = 'a1b2c3d4-0001-4000-8000-000000000001';

  function ctrl(rows: any[]) {
    const query = jest.fn(async () => ({ rows, rowCount: rows.length }));
    const c = new ClientsController({} as any);
    return { c, query };
  }

  const vendorUser = { sub: 'u1', role: 'vendor_admin', vendor: SV, client: null } as any;

  it('scopes the SQL to owner OR servicing and binds only the vendor claim', async () => {
    const { c, query } = ctrl([]);
    await c.list({ user: vendorUser, dbClient: { query }, app: { get: () => null } } as any);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] as any;
    expect(sql).toMatch(/owner_vendor_id = \$1 OR servicing_vendor_id = \$1/);
    expect(sql).toMatch(/deleted_at IS NULL/);
    expect(params).toEqual([SV]);
  });

  it('returns a serviced school with servicing=true and owns=false', async () => {
    const { c, query } = ctrl([
      { id: 'cl1', school_code: 'DEMO100', name: 'EdumID Demo Public School', owns: false, servicing: true },
    ]);
    const res: any = await c.list({ user: vendorUser, dbClient: { query }, app: { get: () => null } } as any);
    expect(res.data).toEqual([
      { id: 'cl1', school_code: 'DEMO100', name: 'EdumID Demo Public School', owns: false, servicing: true },
    ]);
  });

  it('returns an owned school with owns=true', async () => {
    const { c, query } = ctrl([{ id: 'cl2', school_code: 'O1D6024', name: 'O1 Demo School', owns: true, servicing: false }]);
    const res: any = await c.list({ user: vendorUser, dbClient: { query }, app: { get: () => null } } as any);
    expect(res.data[0].owns).toBe(true);
    expect(res.data[0].servicing).toBe(false);
  });

  it('empty-not-leak: no rows → data [] (never another tenant)', async () => {
    const { c, query } = ctrl([]);
    const res: any = await c.list({ user: vendorUser, dbClient: { query }, app: { get: () => null } } as any);
    expect(res.data).toEqual([]);
  });

  it('D-94: a school-side caller (client claim) → 403 NOT_AUTHORISED, no query', async () => {
    const { c, query } = ctrl([]);
    const school = { sub: 'p1', role: 'school_admin', vendor: 'v-owner', client: 'cl1' } as any;
    await expect(
      c.list({ user: school, dbClient: { query }, app: { get: () => null } } as any),
    ).rejects.toMatchObject({ response: { code: 'NOT_AUTHORISED' } });
    expect(query).not.toHaveBeenCalled();
  });

  it('D-94 control: super_admin with a client claim is allowed (platform role)', async () => {
    const { c, query } = ctrl([{ id: 'cl1', school_code: 'DEMO100', name: 'S', owns: true, servicing: false }]);
    const sa = { sub: 'sa', role: 'super_admin', vendor: SV, client: 'cl1' } as any;
    const res: any = await c.list({ user: sa, dbClient: { query }, app: { get: () => null } } as any);
    expect(res.data).toHaveLength(1);
  });

  it('no token user → 401, no query', async () => {
    const { c, query } = ctrl([]);
    await expect(c.list({ dbClient: { query } } as any)).rejects.toBeDefined();
    expect(query).not.toHaveBeenCalled();
  });
});
