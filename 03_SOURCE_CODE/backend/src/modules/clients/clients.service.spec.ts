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

// `clients.id` is a uuid column, so a malformed `:id` must be rejected in the
// service (D-49) instead of reaching pg (22P02 → HTTP 500). Fixtures use
// valid-format UUIDs so each existing test still exercises its original path.
const CLIENT_UUID = '11111111-1111-4111-8111-111111111111';
const FOREIGN_UUID = '22222222-2222-4222-8222-222222222222';
const OTHER_UUID = '33333333-3333-4333-8333-333333333333';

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

  // D-71: the INSERT reused ONE param in two differently-typed contexts
  // (`owner_vendor_id` = $3 AND `COALESCE($4,$3)`), so pg deduced $3 as both
  // uuid and text → `inconsistent types deduced for parameter $3` → HTTP 500 on
  // EVERY well-formed create. The mock pool never executed the SQL, so only the
  // e2e caught it; these two tests pin the shape so it cannot come back.
  it('D-71: binds ONE param per placeholder and defaults servicing_vendor_id to the owner vendor', async () => {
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
    await svc.create(vendor as any, { schoolCode: 'ABC100', name: 'S' } as any);
    const placeholders = captured!.sql.match(/\$\d+/g) ?? [];
    expect(placeholders.length).toBe(captured!.params.length);
    expect(new Set(placeholders).size).toBe(placeholders.length); // no param reused
    expect(captured!.params[3]).toBe('vnd-1'); // servicing defaults to the owner vendor
  });

  it('D-71: keeps an explicitly supplied servicing_vendor_id', async () => {
    let captured: { sql: string; params: any[] } | undefined;
    const pool = mockPool([
      (sql) => (sql.includes('FROM vendors') ? [{ exists: 1 }] : undefined),
      (sql, params) => {
        if (sql.includes('INSERT INTO clients')) {
          captured = { sql, params };
          return [{ id: 'cl-new', school_code: params[0], name: params[1], status: 'active' }];
        }
        return undefined;
      },
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    await svc.create(vendor as any, { schoolCode: 'ABC100', name: 'S', servicingVendorId: OTHER_UUID } as any);
    expect(captured!.params[3]).toBe(OTHER_UUID);
  });
});

describe('ClientsService — vendor client update (PATCH /clients/:id)', () => {
  it('asserts owner_vendor_id = caller vendor; a foreign client → 404', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [] : undefined),
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(svc.update(vendor as any, FOREIGN_UUID, { name: 'X' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'CLIENT_NOT_FOUND' } });
  });

  it('updates an OWNED client (name/status) with the owner_vendor_id guard in the WHERE', async () => {
    let captured: { sql: string; params: any[] } | undefined;
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: CLIENT_UUID }] : undefined),
      (sql, params) => {
        if (sql.includes('UPDATE clients SET')) {
          captured = { sql, params };
          return [{ id: CLIENT_UUID, school_code: 'ABC100', name: 'Renamed', status: 'active' }];
        }
        return undefined;
      },
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    const r = await svc.update(vendor as any, CLIENT_UUID, { name: 'Renamed', status: 'active' } as any);
    expect(r.data.name).toBe('Renamed');
    expect(captured!.sql).toContain('owner_vendor_id = $');
    expect(captured!.params).toEqual(['Renamed', 'active', CLIENT_UUID, 'vnd-1']); // last = owner_vendor_id guard
  });

  it('D-70(b) belt-and-braces: a NULL/non-string name or status → 400, not a 500', async () => {
    // The pipe rejects these first; the service must not TypeError on
    // `name.trim()` nor bind NULL into the NOT NULL `status` column.
    const pool = mockPool([(sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: CLIENT_UUID }] : undefined)]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(svc.update(vendor as any, CLIENT_UUID, { name: null } as any))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    await expect(svc.update(vendor as any, CLIENT_UUID, { status: null } as any))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    await expect(svc.update(vendor as any, CLIENT_UUID, { status: 7 } as any))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
  });

  it('D-70(b) belt-and-braces: a non-string body on CREATE → 400, not a TypeError', async () => {
    const pool = mockPool([]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(svc.create(vendor as any, { schoolCode: 5, name: 'S' } as any))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    await expect(svc.create(vendor as any, { schoolCode: 'ABC100', name: 42 } as any))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('D-70(b) belt-and-braces: a varchar overflow (22001) or NUL byte (22P05) → 400, not 500', async () => {
    for (const code of ['22001', '22P05']) {
      const pool = mockPool([]);
      const svc = new ClientsService(pool as unknown as Pool);
      (svc as any).pool = { query: jest.fn().mockRejectedValue({ code }) };
      await expect(svc.create(vendor as any, { schoolCode: 'ABC100', name: 'S' } as any))
        .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    }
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
    await expect(svc.update(vendorAdmin as any, OTHER_UUID, { name: 'X' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'CLIENT_NOT_FOUND' } });
  });

  // D-49 — malformed-`:id` guard class (D-08/D-10/…/D-48): `clients.id` is a
  // uuid column, so a garbage path id raised pg 22P02 → HTTP 500. It must 404
  // CLIENT_NOT_FOUND BEFORE any query (empty-not-leak, never a 500).
  it('a malformed :id → 404 CLIENT_NOT_FOUND and NO pg query runs (was a 500 via pg 22P02)', async () => {
    const pool = mockPool([]);
    const svc = new ClientsService(pool as unknown as Pool);
    const codeOf = async (p: Promise<unknown>) => {
      try { await p; return 'NO_THROW'; } catch (e: any) { return e?.response?.code ?? ''; }
    };
    expect(await codeOf(svc.update(vendor as any, 'not-a-uuid', { name: 'X' } as any))).toBe('CLIENT_NOT_FOUND');
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('a valid-format but unknown UUID still reaches pg (no over-block) → 404', async () => {
    const pool = mockPool([]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(svc.update(vendor as any, FOREIGN_UUID, { name: 'X' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'CLIENT_NOT_FOUND' } });
    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(String(pool.query.mock.calls[0][1][0])).toBe(FOREIGN_UUID);
  });

  it('403 (no vendor scope) outranks the id guard for a garbage id — no id-oracle', async () => {
    const pool = mockPool([]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(svc.update(clientUser as any, 'not-a-uuid', { name: 'X' } as any))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(pool.query).not.toHaveBeenCalled();
  });
});
