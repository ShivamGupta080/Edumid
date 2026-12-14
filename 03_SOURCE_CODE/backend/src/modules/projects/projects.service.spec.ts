import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { ProjectsService } from './projects.service';

/**
 * Phase B (§3.1) — vendor project create/edit (gap audit: "Main Vendor
 * project.create / project.edit — NO endpoint exists").
 *  2(b) POST /projects + PATCH /projects/:id, vendor-scoped: the client the
 *       project belongs to MUST be owned by the caller's vendor (owner_vendor_id
 *       asserted server-side from the verified `vendor` claim — never a
 *       body/query id that widens scope). Unit-only: pool mocked, no live DB.
 */

type Row = Record<string, any>;

function mockPool(handlers: Array<(sql: string, params: any[]) => Row[] | undefined>) {
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    return { rows: [], rowCount: 0 };
  });
  return { query } as any;
}

const vendor = { sub: 'v1', role: 'main_vendor', vendor: 'vnd-1', client: null } as any;
const vendorAdmin = { sub: 'va1', role: 'vendor_admin', vendor: 'vnd-1', client: null } as any;
const clientUser = { sub: 'c1', role: 'school_admin', vendor: null, client: 'cl1' } as any;
// valid UUIDs (guard-first: a non-UUID id now 404s at the guard before ownership)
const OWN_UUID = '11111111-1111-4111-8111-111111111111';
const FOREIGN_UUID = '22222222-2222-4222-8222-222222222222';
// D-65(a): body clientId fixtures must be uuid-shaped (guard-first on the FK).
const OWN_CLIENT_UUID = '33333333-3333-4333-8333-333333333333';
const ABSENT_CLIENT_UUID = '44444444-4444-4444-8444-444444444444';

describe('ProjectsService — vendor project create (POST /projects)', () => {
  it('rejects a caller with NO vendor scope (403)', async () => {
    const svc = new ProjectsService(mockPool([]) as unknown as Pool);
    await expect(svc.create(clientUser as any, { clientId: 'cl1', name: 'P' } as any))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires clientId + name (400 VALIDATION)', async () => {
    const svc = new ProjectsService(mockPool([]) as unknown as Pool);
    await expect(svc.create(vendor as any, { name: 'P' } as any))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    await expect(svc.create(vendor as any, { clientId: 'cl1' } as any))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
  });

  it('rejects a client NOT owned by the caller vendor (404 CLIENT_NOT_FOUND)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [] : undefined),
    ]);
    const svc = new ProjectsService(pool as unknown as Pool);
    await expect(svc.create(vendor as any, { clientId: FOREIGN_UUID, name: 'P' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'CLIENT_NOT_FOUND' } });
  });

  it('inserts with created_by = caller and a validated own client (never a foreign client)', async () => {
    let captured: { sql: string; params: any[] } | undefined;
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: OWN_CLIENT_UUID }] : undefined),
      (sql, params) => {
        if (sql.includes('INSERT INTO projects')) {
          captured = { sql, params };
          return [{ id: 'pr1', client_id: OWN_CLIENT_UUID, name: 'Student ID cards', product_kind: 'id_card', status: 'active' }];
        }
        return undefined;
      },
    ]);
    const svc = new ProjectsService(pool as unknown as Pool);
    const r = await svc.create(vendor as any, { clientId: OWN_CLIENT_UUID, name: ' Student ID cards ' } as any);
    expect(r.data.id).toBe('pr1');
    expect(captured!.params[0]).toBe(OWN_CLIENT_UUID);  // client_id (validated own)
    expect(captured!.params[4]).toBe('v1');   // created_by = caller
  });

  // D-65(a): the body `clientId` is a uuid FK — a malformed value used to flow
  // straight into `SELECT 1 FROM clients WHERE id = $1` → pg 22P02 → 500.
  // pool.query must NEVER receive it (the permissive mock 404s anyway, so the
  // never-called assertion is the only honest RED driver here).
  it('create: malformed body clientId → 404 CLIENT_NOT_FOUND and NEVER reaches pg (D-65a)', async () => {
    const pool = mockPool([]);
    const svc = new ProjectsService(pool as unknown as Pool);
    await expect(svc.create(vendor as any, { clientId: 'not-a-uuid', name: 'P' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'CLIENT_NOT_FOUND' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('create: well-formed but unowned clientId still reaches pg (guard does not over-block)', async () => {
    const seen: any[][] = [];
    const pool = {
      query: jest.fn(async (_sql: string, params: any[] = []) => { seen.push(params); return { rows: [], rowCount: 0 }; }),
    } as any;
    const svc = new ProjectsService(pool as unknown as Pool);
    await expect(svc.create(vendor as any, { clientId: ABSENT_CLIENT_UUID, name: 'P' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'CLIENT_NOT_FOUND' } });
    // the clients ownership SELECT ran WITH the well-formed uuid (not guard-blocked)
    expect(seen.some((p) => p.includes(ABSENT_CLIENT_UUID))).toBe(true);
  });
});

describe('ProjectsService — vendor project update (PATCH /projects/:id)', () => {
  // The ownership SELECT spans multiple lines; match on the FROM clause.
  const ownSelect = (sql: string) => (sql.includes('FROM projects p') && sql.includes('owner_vendor_id') ? [{ id: 'pr1' }] : undefined);

  it('asserts the project client is owned by the caller vendor; a foreign project → 404', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM projects p') ? [] : undefined),
    ]);
    const svc = new ProjectsService(pool as unknown as Pool);
    await expect(svc.update(vendor as any, FOREIGN_UUID, { name: 'X' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'PROJECT_NOT_FOUND' } });
  });

  // D-17: a garbage / non-UUID `:id` must 404 BEFORE it reaches `WHERE p.id = $1`
  // (a raw id raises pg `22P02 invalid input syntax for type uuid` → 500).
  // pool.query is NEVER reached — the guard throws first (avoids a permissive
  // mock masking the real 500).
  it('rejects a non-UUID :id with 404 PROJECT_NOT_FOUND and never queries the DB', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM projects p') ? [{ id: 'pr1' }] : undefined),
    ]);
    const svc = new ProjectsService(pool as unknown as Pool);
    await expect(svc.update(vendor as any, 'not-a-uuid', { name: 'X' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'PROJECT_NOT_FOUND' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('updates an OWNED project (name/status) with the owner_vendor_id guard in the UPDATE', async () => {
    let captured: { sql: string; params: any[] } | undefined;
    const pool = mockPool([
      ownSelect,
      (sql, params) => {
        if (sql.includes('UPDATE projects p SET')) {
          captured = { sql, params };
          return [{ id: 'pr1', client_id: 'cl1', name: 'Renamed', product_kind: 'id_card', status: 'active' }];
        }
        return undefined;
      },
    ]);
    const svc = new ProjectsService(pool as unknown as Pool);
    const r = await svc.update(vendor as any, OWN_UUID, { name: 'Renamed', status: 'active' } as any);
    expect(r.data.name).toBe('Renamed');
    expect(captured!.sql).toContain('owner_vendor_id = $');
    expect(captured!.params).toEqual(['Renamed', 'active', OWN_UUID, 'vnd-1']);
  });

  it('a sub-vendor (vendor_admin) may only touch projects of ITS OWN clients', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM projects p') ? [] : undefined),
    ]);
    const svc = new ProjectsService(pool as unknown as Pool);
    await expect(svc.update(vendorAdmin as any, FOREIGN_UUID, { name: 'X' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'PROJECT_NOT_FOUND' } });
  });
});
