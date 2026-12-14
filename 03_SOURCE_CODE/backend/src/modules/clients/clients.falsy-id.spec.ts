import { Pool } from 'pg';
import { ClientsService } from './clients.service';

/**
 * D-66 — falsy-id sub-class, clients module.
 *
 * `clients.servicing_vendor_id` is a uuid column on :5433 and a uuid-typed
 * parameter rejects `''` with `22P02 invalid input syntax for type uuid`
 * (proven: `PREPARE t(uuid) AS SELECT 1; EXECUTE t('')`). The service bound the
 * body value with `?? null` (create) / `!== undefined` (update), so the empty
 * string was NOT normalised away and reached the column → HTTP 500.
 *
 * RED driver: the unfixed call resolves / runs the UPDATE instead of rejecting.
 */
describe('ClientsService — falsy body id (D-66)', () => {
  const vendor = { sub: 'v1', role: 'main_vendor', vendor: '11111111-1111-4111-8111-111111111111', client: null } as any;
  const CLIENT = '22222222-2222-4222-8222-222222222222';
  const VENDOR_UUID = '33333333-3333-4333-8333-333333333333';

  function makePool(handlers: Array<(sql: string, params: any[]) => any[] | undefined>) {
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      for (const h of handlers) {
        const rows = h(sql, params);
        if (rows !== undefined) return { rows, rowCount: rows.length };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query } as any;
  }

  it("create with servicingVendorId '' → 404 VENDOR_NOT_FOUND, no INSERT", async () => {
    const pool = makePool([]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(
      svc.create(vendor, { schoolCode: 'ABC100', name: 'School', servicingVendorId: '' } as any),
    ).rejects.toMatchObject({ response: { code: 'VENDOR_NOT_FOUND' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it("update with servicingVendorId '' → 404 VENDOR_NOT_FOUND, the UPDATE never binds it", async () => {
    const pool = makePool([
      (sql) => (sql.includes('SELECT id FROM clients') ? [{ id: CLIENT }] : undefined),
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(svc.update(vendor, CLIENT, { servicingVendorId: '' } as any)).rejects.toMatchObject({
      response: { code: 'VENDOR_NOT_FOUND' },
    });
    expect(pool.query.mock.calls.some(([sql]) => String(sql).includes('servicing_vendor_id ='))).toBe(false);
  });

  it('control: a well-formed servicingVendorId still updates (no over-block)', async () => {
    const pool = makePool([
      (sql) => (sql.includes('SELECT id FROM clients') ? [{ id: CLIENT }] : undefined),
      (sql) => (sql.includes('FROM vendors') ? [{ '?column?': 1 }] : undefined),
      (sql) => (sql.includes('UPDATE clients SET') ? [{ id: CLIENT }] : undefined),
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    await svc.update(vendor, CLIENT, { servicingVendorId: VENDOR_UUID } as any);
    const upd = pool.query.mock.calls.find(([sql]) => String(sql).includes('UPDATE clients SET'));
    expect(upd).toBeTruthy();
    expect(upd[1]).toContain(VENDOR_UUID);
  });

  it('control: servicingVendorId null still clears it (no over-block)', async () => {
    const pool = makePool([
      (sql) => (sql.includes('SELECT id FROM clients') ? [{ id: CLIENT }] : undefined),
      (sql) => (sql.includes('UPDATE clients SET') ? [{ id: CLIENT }] : undefined),
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    await svc.update(vendor, CLIENT, { servicingVendorId: null } as any);
    const upd = pool.query.mock.calls.find(([sql]) => String(sql).includes('UPDATE clients SET'));
    expect(upd).toBeTruthy();
    expect(upd[1]).toContain(null);
  });

  it('a NON-STRING servicingVendorId (array) → 404, never pg 22P02', async () => {
    const pool = makePool([]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(
      svc.create(vendor, { schoolCode: 'ABC101', name: 'School', servicingVendorId: [VENDOR_UUID] } as any),
    ).rejects.toMatchObject({ response: { code: 'VENDOR_NOT_FOUND' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('a well-formed but ABSENT vendor → 404 VENDOR_NOT_FOUND, never pg 23503 → 500', async () => {
    // `clients.servicing_vendor_id` REFERENCES vendors(id); the old code only
    // format-checked, so a valid-format nonexistent vendor crashed the INSERT.
    const pool = makePool([
      (sql) => (sql.includes('FROM vendors') ? [] : undefined),
      (sql) => (sql.includes('INSERT INTO clients') ? [{ id: 'x' }] : undefined),
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    await expect(
      svc.create(vendor, { schoolCode: 'ABC102', name: 'School', servicingVendorId: VENDOR_UUID } as any),
    ).rejects.toMatchObject({ response: { code: 'VENDOR_NOT_FOUND' } });
    expect(pool.query.mock.calls.some(([sql]) => String(sql).includes('INSERT INTO clients'))).toBe(false);
  });

  it('control: an EXISTING servicing vendor still inserts (no over-block)', async () => {
    const pool = makePool([
      (sql) => (sql.includes('FROM vendors') ? [{ '?column?': 1 }] : undefined),
      (sql) => (sql.includes('INSERT INTO clients') ? [{ id: CLIENT }] : undefined),
    ]);
    const svc = new ClientsService(pool as unknown as Pool);
    await svc.create(vendor, { schoolCode: 'ABC103', name: 'School', servicingVendorId: VENDOR_UUID } as any);
    expect(pool.query.mock.calls.some(([sql]) => String(sql).includes('INSERT INTO clients'))).toBe(true);
  });
});
