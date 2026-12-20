import { ForbiddenException } from '@nestjs/common';
import { TransportService } from './transport.service';

/**
 * Driver↔user binding (PATCH /transport/drivers/:id) + driver/me trip fields.
 *
 * WHY: transport_drivers.user_id had NO write path, so a real driver login was 403
 * DRIVER_NOT_LINKED on /transport/driver/me, /transport/consent and /transport/trips/start.
 * The bind route is the ONE write path (no second /link-user route), and it must:
 *   - link only a user of the SAME school (C22) holding the `driver` role,
 *   - unlink on an explicit `userId: null`, leave the link untouched when absent,
 *   - 409 instead of a pg 23505 when the login already drives another row,
 *   - audit transport.driver.bind.
 * driver/me additionally exposes activeTripId / activeTripStartedAt / lastFixAt (nullable)
 * without dropping any pre-existing field.
 *
 * Mock-pool (no DB) spec: dispatch on SQL fragments, never on a bare column name.
 */
describe('TransportService driver↔user binding + driver/me trip fields', () => {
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

  const codeOf = async (p: Promise<unknown>): Promise<string> => {
    try {
      await p;
      return 'NO_THROW';
    } catch (e: any) {
      return e?.response?.code ?? '';
    }
  };
  const statusOf = async (p: Promise<unknown>): Promise<number | 'NO_THROW'> => {
    try {
      await p;
      return 'NO_THROW';
    } catch (e: any) {
      return e?.status ?? e?.response?.statusCode ?? 0;
    }
  };

  const CLIENT = '00000000-0000-0000-0000-0000000000c1';
  const OTHER_CLIENT = '00000000-0000-0000-0000-0000000000c2';
  const USER = '00000000-0000-0000-0000-0000000000a1';
  const admin = { sub: 'u-sa', role: 'school_admin', client: CLIENT } as any;

  /** The driver row exists in the caller's school (the scoped registry lookup). */
  const ownDriverRow: Handler = (sql, params) =>
    sql.includes('SELECT id FROM transport_drivers WHERE id = $1 AND client_id = $2') && params.includes('drv-1')
      ? { rows: [{ id: 'drv-1' }], rowCount: 1 }
      : undefined;
  const clientsOk: Handler = (sql) => (sql.includes('FROM clients') ? { rows: [{ id: CLIENT }] } : undefined);
  const userIn = (clientId: string): Handler => (sql, params) =>
    sql.includes('SELECT id, client_id FROM users') && params[0] === USER
      ? { rows: [{ id: USER, client_id: clientId }], rowCount: 1 }
      : undefined;
  const driverRole: Handler = (sql, params) =>
    sql.includes('JOIN roles r') && params[0] === USER ? { rows: [{ '?column?': 1 }] } : undefined;
  const notTaken: Handler = (sql, params) =>
    sql.includes('user_id = $1 AND client_id = $2 AND id <> $3') ? { rows: [] } : undefined;

  const updateParams = (calls: { sql: string; params: any[] }[]) => {
    const c = calls.find((x) => x.sql.includes('UPDATE transport_drivers'));
    return c?.params;
  };

  it('links a driver-role user of the SAME school (user_id set + audited)', async () => {
    const pool = mockPool([clientsOk, ownDriverRow, userIn(CLIENT), driverRole, notTaken]);
    const svc = new TransportService(pool as any);
    const res: any = await svc.bindDriver(admin, 'drv-1', { userId: USER, route: 'r2' } as any);
    // params: [driverId, route, vehicle, userId, hasUserField, clientId]
    expect(updateParams(pool.calls)).toEqual(['drv-1', 'r2', null, USER, true, CLIENT]);
    const audit = pool.calls.find((c) => c.sql.includes('INSERT INTO audit_events'));
    expect(audit).toBeTruthy();
    expect(audit!.params[1]).toBe('transport.driver.bind');
    expect(audit!.params[2]).toBe('transport_drivers:drv-1');
    expect(JSON.parse(audit!.params[4])).toMatchObject({ userId: USER, linked: true });
    expect(res).toBeDefined();
  });

  it('unlinks on an explicit userId:null (user_id = NULL, field IS applied)', async () => {
    const pool = mockPool([clientsOk, ownDriverRow]);
    const svc = new TransportService(pool as any);
    await svc.bindDriver(admin, 'drv-1', { userId: null } as any);
    expect(updateParams(pool.calls)).toEqual(['drv-1', null, null, null, true, CLIENT]);
    // no user/role lookups on an unlink
    expect(pool.calls.some((c) => c.sql.includes('FROM users'))).toBe(false);
  });

  it('leaves the link untouched when userId is ABSENT (route/vehicle-only PATCH)', async () => {
    const pool = mockPool([clientsOk, ownDriverRow]);
    const svc = new TransportService(pool as any);
    await svc.bindDriver(admin, 'drv-1', { route: 'r9' } as any);
    expect(updateParams(pool.calls)).toEqual(['drv-1', 'r9', null, null, false, CLIENT]);
    expect(pool.calls.some((c) => c.sql.includes('FROM users'))).toBe(false);
  });

  it('a user WITHOUT the driver role -> 400 DRIVER_USER_INVALID (no UPDATE)', async () => {
    const pool = mockPool([clientsOk, ownDriverRow, userIn(CLIENT)]); // role handler absent
    const svc = new TransportService(pool as any);
    const p = svc.bindDriver(admin, 'drv-1', { userId: USER } as any);
    expect(await statusOf(p)).toBe(400);
    expect(await codeOf(svc.bindDriver(admin, 'drv-1', { userId: USER } as any))).toBe('DRIVER_USER_INVALID');
    expect(updateParams(pool.calls)).toBeUndefined();
  });

  it("another school's user -> 403 DRIVER_USER_INVALID (C22, no id oracle)", async () => {
    const pool = mockPool([clientsOk, ownDriverRow, userIn(OTHER_CLIENT)]);
    const svc = new TransportService(pool as any);
    const p = svc.bindDriver(admin, 'drv-1', { userId: USER } as any);
    expect(await statusOf(p)).toBe(403);
    expect(await codeOf(svc.bindDriver(admin, 'drv-1', { userId: USER } as any))).toBe('DRIVER_USER_INVALID');
    expect(updateParams(pool.calls)).toBeUndefined();
  });

  it('an UNKNOWN user id -> 403 DRIVER_USER_INVALID (indistinguishable from a foreign one)', async () => {
    const pool = mockPool([clientsOk, ownDriverRow]);
    const svc = new TransportService(pool as any);
    expect(await codeOf(svc.bindDriver(admin, 'drv-1', { userId: USER } as any))).toBe('DRIVER_USER_INVALID');
    expect(updateParams(pool.calls)).toBeUndefined();
  });

  it('a garbage userId is rejected as 400 BEFORE any users query (uuid column, no 22P02)', async () => {
    const pool = mockPool([clientsOk, ownDriverRow]);
    const svc = new TransportService(pool as any);
    const p = svc.bindDriver(admin, 'drv-1', { userId: 'not-a-uuid' } as any);
    expect(await statusOf(p)).toBe(400);
    expect(pool.calls.some((c) => c.params.includes('not-a-uuid'))).toBe(false);
    expect(updateParams(pool.calls)).toBeUndefined();
  });

  it('a login already driving ANOTHER row -> 409 DRIVER_USER_TAKEN (never a 23505 500)', async () => {
    const pool = mockPool([
      clientsOk,
      ownDriverRow,
      userIn(CLIENT),
      driverRole,
      (sql) => (sql.includes('id <> $3') ? { rows: [{ id: 'drv-2' }], rowCount: 1 } : undefined),
    ]);
    const svc = new TransportService(pool as any);
    const p = svc.bindDriver(admin, 'drv-1', { userId: USER } as any);
    expect(await statusOf(p)).toBe(409);
    expect(await codeOf(svc.bindDriver(admin, 'drv-1', { userId: USER } as any))).toBe('DRIVER_USER_TAKEN');
    expect(updateParams(pool.calls)).toBeUndefined();
  });

  it('a driver / non-authority caller cannot bind (403 NOT_AUTHORISED, before any query)', async () => {
    const pool = mockPool([clientsOk, ownDriverRow]);
    const svc = new TransportService(pool as any);
    const driver = { sub: 'u-d', role: 'driver', client: CLIENT } as any;
    await expect(svc.bindDriver(driver, 'drv-1', { userId: USER } as any)).rejects.toBeInstanceOf(ForbiddenException);
    expect(pool.calls.length).toBe(0);
  });

  it('driver/me ADDS activeTripId/activeTripStartedAt/lastFixAt and keeps the old fields', async () => {
    const startedAt = new Date('2026-12-21T04:05:06.000Z');
    const fixedAt = new Date('2026-12-21T04:06:00.000Z');
    const pool = mockPool([
      clientsOk,
      (sql) =>
        sql.includes('FROM transport_drivers WHERE user_id = $1 AND client_id = $2')
          ? { rows: [{ id: 'drv-1' }], rowCount: 1 }
          : undefined,
      (sql) =>
        sql.includes('LEFT JOIN LATERAL')
          ? {
              rows: [
                {
                  id: 'drv-1',
                  name: 'Driver One',
                  driver_code: 'D1',
                  mobile: '+91 90000 00000',
                  vehicle: 'UP-16-B-9999',
                  route: 'r1',
                  license: 'L-1',
                  status: 'Active',
                  gps_enabled: true,
                  user_id: USER,
                  lat: 28.5,
                  lng: 77.4,
                  speed: 8,
                  heading: 45,
                  ts: fixedAt,
                  stale: false,
                  active_trip_id: 'trip-1',
                  active_trip_started_at: startedAt,
                },
              ],
              rowCount: 1,
            }
          : undefined,
    ]);
    const svc = new TransportService(pool as any);
    const driver = { sub: USER, role: 'driver', client: CLIENT } as any;
    const res: any = await svc.driverMe(driver);
    expect(res.data).toMatchObject({
      id: 'drv-1',
      route: 'r1',
      vehicle: 'UP-16-B-9999',
      status: 'Active',
      lat: 28.5,
      stale: false,
      lastFixAt: fixedAt,
      activeTripId: 'trip-1',
      activeTripStartedAt: startedAt,
    });
    // snake_case internals are not leaked
    expect(res.data.active_trip_id).toBeUndefined();
    expect(res.data.active_trip_started_at).toBeUndefined();
  });

  it('driver/me returns NULL (not undefined) trip fields when no trip / no fix exists', async () => {
    const pool = mockPool([
      clientsOk,
      (sql) =>
        sql.includes('FROM transport_drivers WHERE user_id = $1 AND client_id = $2')
          ? { rows: [{ id: 'drv-1' }], rowCount: 1 }
          : undefined,
      (sql) =>
        sql.includes('LEFT JOIN LATERAL')
          ? {
              rows: [
                {
                  id: 'drv-1', name: 'D', driver_code: 'D1', mobile: null, vehicle: null, route: null,
                  license: null, status: 'Active', gps_enabled: false, user_id: USER,
                  lat: null, lng: null, speed: null, heading: null, ts: null, stale: true,
                  active_trip_id: null, active_trip_started_at: null,
                },
              ],
              rowCount: 1,
            }
          : undefined,
    ]);
    const svc = new TransportService(pool as any);
    const driver = { sub: USER, role: 'driver', client: CLIENT } as any;
    const res: any = await svc.driverMe(driver);
    expect(res.data.activeTripId).toBeNull();
    expect(res.data.activeTripStartedAt).toBeNull();
    expect(res.data.lastFixAt).toBeNull();
    expect(res.data.stale).toBe(true);
  });

  it('driver/me still rejects an unlinked driver with 403 DRIVER_NOT_LINKED', async () => {
    const pool = mockPool([clientsOk]); // no transport_drivers row for this login
    const svc = new TransportService(pool as any);
    const driver = { sub: USER, role: 'driver', client: CLIENT } as any;
    const p = svc.driverMe(driver);
    await expect(p).rejects.toBeInstanceOf(ForbiddenException);
    expect(await codeOf(svc.driverMe(driver))).toBe('DRIVER_NOT_LINKED');
  });

  it('the C75 kill switch still 403s LIVE_LOCATION_DISABLED when the platform setting is OFF', async () => {
    const pool = mockPool([
      clientsOk,
      (sql) =>
        sql.includes("WHERE scope='platform'") ? { rows: [{ value: { enabled: false } }], rowCount: 1 } : undefined,
    ]);
    const svc = new TransportService(pool as any);
    const p = svc.report(admin, { driverId: 'drv-1', lat: 28.5, lng: 77.4 } as any);
    await expect(p).rejects.toBeInstanceOf(ForbiddenException);
    expect(await codeOf(svc.report(admin, { driverId: 'drv-1', lat: 28.5, lng: 77.4 } as any))).toBe(
      'LIVE_LOCATION_DISABLED',
    );
    // no location write happened
    expect(pool.calls.some((c) => c.sql.includes('INSERT INTO driver_locations'))).toBe(false);
  });
});
