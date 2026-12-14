import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TransportService } from './transport.service';

/**
 * Transport module malformed-`:id` guards (D-53).
 *
 * `POST /transport/students/:id/assign` → `assignStudent()` and
 * `POST /transport/trips/:id/end` → `endTrip()` pass the RAW path `:id` into
 * `WHERE id = $1` on `students` / `trips`, whose `id` columns are uuid → any
 * non-UUID segment raises pg `22P02 invalid input syntax for type uuid` →
 * unhandled → HTTP 500 (same class as D-08…D-20/D-27/D-29/D-48…D-52).
 *
 * `PATCH /transport/drivers/:id` → `bindDriver()` is NOT in this class:
 * `transport_drivers.id` is a **text** column, so a garbage id returns 0 rows
 * → 404 DRIVER_NOT_FOUND (no 22P02). Verified in information_schema.
 *
 * Convention: garbage → 404 with the module's own code, NEVER 500, and the
 * guard fires BEFORE any pg query that would carry the raw id. Role/scope 403s
 * stay AHEAD of the guard (no id-oracle). Valid-format unknown UUIDs still
 * reach pg (no over-block).
 */
describe('TransportService malformed-id guards (D-53)', () => {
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

  const build = (pool: any) => new TransportService(pool);

  const codeOf = async (p: Promise<unknown>): Promise<string> => {
    try {
      await p;
      return 'NO_THROW';
    } catch (e: any) {
      return e?.response?.code ?? '';
    }
  };

  const CLIENT = '00000000-0000-0000-0000-0000000000c1';
  const VALID = '00000000-0000-0000-0000-000000000001';
  const schoolAdmin = { sub: 'u-sa', role: 'school_admin', client: CLIENT } as any;
  const driver = { sub: 'u-d', role: 'driver', client: CLIENT } as any;

  // resolveClient / resolveOwnDriver both resolve normally; the id under test
  // is the one that must never reach a query.
  const baseHandlers: Handler[] = [
    (sql) => (sql.includes('FROM clients') ? { rows: [{ id: CLIENT }], rowCount: 1 } : undefined),
    (sql) => (sql.includes('FROM transport_drivers') ? { rows: [{ id: 'td-1' }], rowCount: 1 } : undefined),
  ];
  const garbageReachedPg = (calls: { params: any[] }[]) =>
    calls.some((c) => c.params.includes('not-a-uuid'));

  // ── assignStudent (students.id is uuid) ──────────────────────────────────
  it('assignStudent garbage :id → NotFound STUDENT_NOT_FOUND, garbage NEVER reaches pg', async () => {
    const pool = mockPool(baseHandlers);
    const svc = build(pool);
    await expect(
      svc.assignStudent(schoolAdmin, 'not-a-uuid', { route: 'A' } as any),
    ).rejects.toThrow(NotFoundException);
    const code = await codeOf(svc.assignStudent(schoolAdmin, 'not-a-uuid', { route: 'A' } as any));
    expect(garbageReachedPg(pool.calls)).toBe(false);
    expect(code).toBe('STUDENT_NOT_FOUND');
  });

  it('assignStudent valid-format UNKNOWN uuid still reaches pg (no over-block) → 404', async () => {
    const pool = mockPool(baseHandlers);
    const svc = build(pool);
    const code = await codeOf(svc.assignStudent(schoolAdmin, VALID, { route: 'A' } as any));
    expect(pool.calls.some((c) => c.params.includes(VALID))).toBe(true);
    expect(code).toBe('STUDENT_NOT_FOUND');
  });

  it('assignStudent by a non-admin → 403 NOT_AUTHORISED, no student query (403 outranks the 404)', async () => {
    const pool = mockPool(baseHandlers);
    const svc = build(pool);
    await expect(
      svc.assignStudent({ ...driver, role: 'teacher' } as any, 'not-a-uuid', {} as any),
    ).rejects.toThrow(ForbiddenException);
    expect(garbageReachedPg(pool.calls)).toBe(false);
  });

  // ── endTrip (trips.id is uuid) ───────────────────────────────────────────
  it('endTrip garbage :id → NotFound TRIP_NOT_FOUND, garbage NEVER reaches pg', async () => {
    const pool = mockPool(baseHandlers);
    const svc = build(pool);
    await expect(svc.endTrip(driver, 'not-a-uuid', { reason: 'x' } as any)).rejects.toThrow(
      NotFoundException,
    );
    const code = await codeOf(svc.endTrip(driver, 'not-a-uuid', { reason: 'x' } as any));
    expect(garbageReachedPg(pool.calls)).toBe(false);
    expect(code).toBe('TRIP_NOT_FOUND');
  });

  it('endTrip valid-format UNKNOWN uuid still reaches pg (no over-block) → 404', async () => {
    const pool = mockPool(baseHandlers);
    const svc = build(pool);
    const code = await codeOf(svc.endTrip(driver, VALID, { reason: 'x' } as any));
    expect(pool.calls.some((c) => c.params.includes(VALID))).toBe(true);
    expect(code).toBe('TRIP_NOT_FOUND');
  });

  it('endTrip by a non-driver → 403 ROLE before any trip query', async () => {
    const pool = mockPool(baseHandlers);
    const svc = build(pool);
    await expect(svc.endTrip(schoolAdmin, 'not-a-uuid', {} as any)).rejects.toThrow(
      ForbiddenException,
    );
    expect(garbageReachedPg(pool.calls)).toBe(false);
  });

  // ── documented NON-member of the class ───────────────────────────────────
  it('bindDriver is NOT a 22P02 site: transport_drivers.id is TEXT, so the raw id reaches pg and 404s', async () => {
    // No transport_drivers row → the scoped SELECT misses and 404s AFTER reaching pg.
    const pool = mockPool([baseHandlers[0]]);
    const svc = build(pool);
    const code = await codeOf(svc.bindDriver(schoolAdmin, 'not-a-uuid', { route: 'A' } as any));
    // It DOES reach pg (no guard needed) — proving the class boundary is the column type.
    expect(pool.calls.some((c) => c.params.includes('not-a-uuid'))).toBe(true);
    expect(code).toBe('DRIVER_NOT_FOUND');
  });
});
