import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { ClientsService } from './clients.service';

/**
 * Phase B (§3.1) — vendor client create/edit (gap audit: "Main Vendor
 * client.create / client.edit — NO endpoint exists").
 *  2(a) POST /clients + PATCH /clients/:id, owner_vendor_id asserted
 *       SERVER-SIDE from the verified `vendor` claim (never body-supplied),
 *       own-vendor scope (empty-not-leak). Unit-only: pool mocked, no live DB.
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

describe('ClientsService — vendor client create (POST /clients)', () => {
  it('rejects a caller with NO vendor scope (403)', async () => {
    const svc = new ClientsService(mockPool([]) as unknown as Pool);
    await expect(svc.create(clientUser as any, { schoolCode: 'ABC100', name: 'School' } as any))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires schoolCode + name (400 VALIDATION)', async () => {
    const svc = new ClientsService(mockPool([]) as unknown as Pool);
    await expect(svc.create(vendor as any, { name: 'School' } as any))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    await expect(svc.create(vendor as any, { schoolCode: 'ABC100' } as any))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
  });

  it('inserts with owner_vendor_id = the CALLER vendor (never body-supplied) and normalizes school_code', async () => {
    let captured: { sql: string; params: any[] } | undefined;
    const pool = mockPool([
      (sql, params) => {
        if (sql.includes('INSERT INTO clients')) {
          captured = { sql, params };
          return [{ id: 'cl-new', school_code: params[0], name: params[1], status: 'active' }];
        }
        return undefined;
      },
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    const r = await svc.create(vendor as any, { schoolCode: ' abc100 ', name: '  My School ' } as any);
    expect(r.data.id).toBe('cl-new');
    expect(captured!.sql).toContain('owner_vendor_id');
    expect(captured!.params[0]).toBe('ABC100');       // normalized uppercase code
    expect(captured!.params[2]).toBe('vnd-1');        // owner_vendor_id = caller vendor (NOT body)
    expect(captured!.params[5]).toBe('v1');           // created_by = caller
  });

  it('rejects a duplicate school_code with 409 SCHOOL_CODE_TAKEN', async () => {
    const pool = mockPool([]);
    const svc = new ClientsService(pool as unknown as Pool);
    (svc as any).pool = {
      query: jest.fn().mockRejectedValue({ code: '23505' }),
    };
    await expect(svc.create(vendor as any, { schoolCode: 'ABC100', name: 'S' } as any))
      .rejects.toBeInstanceOf(ConflictException);
  });
});

describe('ClientsService — vendor client update (PATCH /clients/:id)', () => {
  it('asserts owner_vendor_id = caller vendor; a foreign client → 404', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [] : undefined),
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(svc.update(vendor as any, 'cl-foreign', { name: 'X' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'CLIENT_NOT_FOUND' } });
  });

  it('updates an OWNED client (name/status) with the owner_vendor_id guard in the WHERE', async () => {
    let captured: { sql: string; params: any[] } | undefined;
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'cl1' }] : undefined),
      (sql, params) => {
        if (sql.includes('UPDATE clients SET')) {
          captured = { sql, params };
          return [{ id: 'cl1', school_code: 'ABC100', name: 'Renamed', status: 'active' }];
        }
        return undefined;
      },
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    const r = await svc.update(vendor as any, 'cl1', { name: 'Renamed', status: 'active' } as any);
    expect(r.data.name).toBe('Renamed');
    expect(captured!.sql).toContain('owner_vendor_id = $');
    expect(captured!.params).toEqual(['Renamed', 'active', 'cl1', 'vnd-1']); // last = owner_vendor_id guard
  });

  it('rejects a caller with NO vendor scope (403)', async () => {
    const svc = new ClientsService(mockPool([]) as unknown as Pool);
    await expect(svc.update(clientUser as any, 'cl1', { name: 'X' } as any))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a sub-vendor (vendor_admin) may only touch its OWN clients (vendor claim)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [] : undefined),
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(svc.update(vendorAdmin as any, 'cl-other', { name: 'X' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'CLIENT_NOT_FOUND' } });
  });
});
