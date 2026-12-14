import { NotFoundException } from '@nestjs/common';
import { StaffService } from './staff.service';

/**
 * D-59 malformed-`:routeId` guard (same class as D-49..D-58).
 *
 * `GET /staff/bus-manifest/:routeId` treats `:routeId` as a class id (route→class
 * proxy) and runs `SELECT 1 FROM students WHERE client_id = $1 AND class_id = $2`
 * with the RAW path value; `students.class_id` is a uuid column, so a non-uuid
 * route id (e.g. `not-a-class`) → pg 22P02 → HTTP 500. The guard must 404
 * ROUTE_NOT_FOUND BEFORE any query. The pool mock returns a row for ANY id, so a
 * code-only 404 assertion would pass unfixed — the RED driver is "the raw id
 * never reached a query".
 */
describe('StaffService bus-manifest malformed :routeId guard (D-59)', () => {
  const staff = { sub: '11111111-1111-4111-8111-111111111111', role: 'staff', vendor: null, client: 'c1' } as any;

  it('a malformed :routeId 404s ROUTE_NOT_FOUND BEFORE any class query', async () => {
    const calls: string[] = [];
    const pool = {
      query: jest.fn(async (sql: string) => {
        calls.push(sql);
        if (sql.includes('FROM clients WHERE id = $1')) return { rows: [{ id: 'c1' }], rowCount: 1 };
        return { rows: [], rowCount: 0 };
      }),
      connect: jest.fn(),
    } as any;
    const svc = new StaffService(pool);
    await expect(svc.busManifest(staff, 'not-a-class')).rejects.toMatchObject({
      status: 404,
      response: { code: 'ROUTE_NOT_FOUND' },
    });
    await expect(svc.busManifest(staff, 'not-a-class')).rejects.toBeInstanceOf(NotFoundException);
    // The raw id never reached pg — the class-proxy query was never issued.
    expect(calls.some((c) => c.includes('class_id = $2'))).toBe(false);
  });

  it('a well-formed-but-absent uuid still reaches the class-proxy query (no over-block)', async () => {
    const calls: Array<{ sql: string; params: any[] }> = [];
    const pool = {
      query: jest.fn(async (sql: string, params: any[] = []) => {
        calls.push({ sql, params });
        if (sql.includes('FROM clients WHERE id = $1')) return { rows: [{ id: 'c1' }], rowCount: 1 };
        return { rows: [], rowCount: 0 };
      }),
      connect: jest.fn(),
    } as any;
    const svc = new StaffService(pool);
    await svc.busManifest(staff, '00000000-0000-4000-8000-000000000000');
    const classQuery = calls.find((c) => c.sql.includes('class_id = $2'));
    expect(classQuery).toBeDefined();
    expect(classQuery!.params[1]).toBe('00000000-0000-4000-8000-000000000000');
  });
});
