import { DesignService } from './design.service';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * ODR-3 (owner decision 2026-12-11, §20.12(6) / decision #6): the platform Owner
 * (super_admin) and Super Principal may READ across their OWN campuses on the
 * design read endpoints (designs / batches / change-requests). Every other role
 * stays campus/vendor-isolated (C22). Pins the SERVICE-side scoping that the
 * controller's @RequireScopeAny('vendor','campus') relaxes the tenant FILTER for.
 *
 * Mock-pool recipe (edumid-m1-backend pitfall 27): dispatch on a fragment unique
 * to each query. campusesFor() issues `FROM user_campuses`; the read methods issue
 * `FROM print_batches` / `FROM change_requests` / `FROM templates`.
 */

function mockPool(handlers: Record<string, (params: any[]) => any>) {
  return {
    query: jest.fn((sql: string, params: any[]) => {
      for (const frag of Object.keys(handlers)) {
        if (sql.includes(frag)) return Promise.resolve(handlers[frag](params));
      }
      return Promise.resolve({ rows: [], rowCount: 0 });
    }),
  } as any;
}

const SP: AuthedUser = {
  sub: 'sp-user-1', role: 'super_principal', client: null, vendor: null,
} as any;

const OWNER: AuthedUser = {
  sub: 'owner-1', role: 'super_admin', client: null, vendor: null,
} as any;

const VENDOR: AuthedUser = {
  sub: 'v-1', role: 'vendor_admin', client: null, vendor: 'vendor-A',
} as any;

describe('ODR-3 cross-campus design reads (service scoping)', () => {
  it('Super Principal resolves its OWN user_campuses and passes them as the campus set', async () => {
    const campuses = [{ client_id: 'campus-1' }, { client_id: 'campus-2' }];
    const pool = mockPool({
      'FROM user_campuses': () => ({ rows: campuses }),
      'FROM templates': (p) => ({ rows: [{ id: 't1' }], params: p }),
    });
    const svc = new DesignService(pool);
    const res = await svc.listDesigns(SP);
    // campusesFor queried user_campuses for SP
    expect(pool.query).toHaveBeenCalledWith(expect.stringContaining('FROM user_campuses'), ['sp-user-1']);
    // the designs query carried the campus set as $4
    const designsCall = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM templates'));
    expect(designsCall[1][3]).toEqual(['campus-1', 'campus-2']);
    expect(res.data.length).toBe(1);
  });

  it('Platform Owner passes a NULL campus set + isPlatform=true (no filter — sees ALL)', async () => {
    const pool = mockPool({
      'FROM templates': (p) => ({ rows: [{ id: 't1' }, { id: 't2' }], params: p }),
    });
    const svc = new DesignService(pool);
    await svc.listDesigns(OWNER);
    const designsCall = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM templates'));
    // $3 (isPlatform) true, $4 (campuses) null — campusesFor() short-circuits super_admin to
    // null = "no campus filter" (design.service docblock + design.service.spec Owner case).
    // A NULL $4 is what makes the SQL omit the campus WHERE, so the Owner sees ALL campuses.
    expect(designsCall[1][2]).toBe(true);
    expect(designsCall[1][3]).toBeNull();
    // Owner (super_admin, client null) never queries user_campuses
    expect(pool.query).not.toHaveBeenCalledWith(expect.stringContaining('FROM user_campuses'), expect.anything());
  });

  it('listBatches scopes Super Principal to its own campuses', async () => {
    const pool = mockPool({
      'FROM user_campuses': () => ({ rows: [{ client_id: 'campus-9' }] }),
      'FROM print_batches': (p) => ({ rows: [{ id: 'b1' }], params: p }),
    });
    const svc = new DesignService(pool);
    const res = await svc.listBatches(SP);
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM print_batches'));
    expect(call[1][2]).toEqual(['campus-9']); // $3 campus set
    expect(call[1][1]).toBeNull();            // $2 vendor null for SP
    expect(res.data.length).toBe(1);
  });

  it('listChangeRequests scopes Super Principal to its own campuses', async () => {
    const pool = mockPool({
      'FROM user_campuses': () => ({ rows: [{ client_id: 'campus-7' }] }),
      'FROM change_requests': (p) => ({ rows: [{ id: 'cr1' }], params: p }),
    });
    const svc = new DesignService(pool);
    const res = await svc.listChangeRequests(SP);
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM change_requests'));
    expect(call[1][2]).toEqual(['campus-7']);
    expect(res.data.length).toBe(1);
  });

  it('a vendor caller stays vendor-scoped (campus set empty, vendor id carried)', async () => {
    const pool = mockPool({
      'FROM print_batches': (p) => ({ rows: [], params: p }),
    });
    const svc = new DesignService(pool);
    await svc.listBatches(VENDOR);
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM print_batches'));
    expect(call[1][1]).toBe('vendor-A'); // $2 vendor
    expect(call[1][2]).toEqual([]);      // $3 campuses empty (client null → campusesFor returns [] via super_admin branch? no — vendor has client null)
  });

  it('CROSS-INSTITUTION guard: SP campus set is bounded to its OWN user_campuses only', async () => {
    // SP belongs to campus-1/campus-2 (same institution). A foreign campus-OTHER
    // is NOT in user_campuses, so it must NEVER appear in the query's campus set.
    const pool = mockPool({
      'FROM user_campuses': () => ({ rows: [{ client_id: 'campus-1' }, { client_id: 'campus-2' }] }),
      'FROM change_requests': (p) => ({ rows: [], params: p }),
    });
    const svc = new DesignService(pool);
    await svc.listChangeRequests(SP);
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM change_requests'));
    const campusSet: string[] = call[1][2];
    expect(campusSet).toEqual(['campus-1', 'campus-2']);
    expect(campusSet).not.toContain('campus-OTHER'); // never another institution (§20.12 SP guard)
  });
});