import { TransportService } from './transport.service';
import { haversineMeters, computeNextStopEtaSeconds } from './transport-live.util';

/**
 * Transport LIVE read surface (owner request 2026-12-21):
 *   GET /transport/live/me — parent / student own-child bus (honest status).
 *   GET /transport/live    — school authority fleet overview (campus scoped).
 *
 * Mock-pool unit spec (pitfall 27 recipe): the pool.query mock dispatches on
 * SQL fragments, one branch per distinct query the methods run. Every branch
 * reproduces the REAL query shape (tenant scope, own-record join).
 */

type Row = any;

function makePool(state: any) {
  const calls: { sql: string; params: any[] }[] = [];
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });

    // resolveClient / resolveReadCampuses → client lookup.
    if (/SELECT id FROM clients/.test(sql)) {
      if (state.clients && state.clients[params[0]]) return { rows: [{ id: params[0] }] };
      return { rows: state.allClients ? state.allClients : [] };
    }
    // super_principal campus set.
    if (/FROM user_campuses/.test(sql)) {
      return { rows: (state.campuses || []).map((c: string) => ({ client_id: c })) };
    }
    // parent phone lookup (liveWardIds).
    if (/SELECT phone FROM users/.test(sql)) {
      return { rows: [{ phone: state.parentPhone ?? '' }] };
    }
    // liveWardIds — the ward id list (student self row also matches this).
    if (/SELECT s\.id FROM students s/.test(sql)) {
      return { rows: (state.wards || []).map((w: string) => ({ id: w })) };
    }
    // student self row check.
    if (/SELECT id FROM students WHERE id = \$1/.test(sql)) {
      return { rows: state.studentExists ? [{ id: params[0] }] : [] };
    }
    // Main live/me read (joined assignment + driver + latest fix + trip + school).
    if (/SELECT s\.id AS student_id/.test(sql)) {
      return { rows: state.liveRows || [] };
    }
    // Route stops for the ETA.
    if (/FROM route_stops/.test(sql)) {
      return { rows: state.stops || [] };
    }
    // Admin live: active trips fleet overview.
    if (/FROM trips t/.test(sql)) {
      return { rows: state.tripRows || [] };
    }
    // Platform setting read (retention + kill switch).
    if (/WHERE scope='platform'/.test(sql)) {
      const key = params[0];
      if (key === 'transport.location.retention_days' && state.retentionDays != null) {
        return { rows: [{ value: { days: state.retentionDays } }] };
      }
      if (state.liveLocationEnabled === true) return { rows: [{ value: { enabled: true } }] };
      return { rows: [] };
    }
    return { rows: [] };
  });
  return { query, calls };
}

const CLIENT = '00000000-0000-0000-0000-0000000000c1';
const CHILD = '00000000-0000-0000-0000-0000000000a1';
const CHILD_B = '00000000-0000-0000-0000-0000000000a2';

const parentUser = { sub: 'u-parent', role: 'parent', client: CLIENT } as any;
const studentUser = { sub: CHILD, role: 'student', client: CLIENT } as any;

function freshState(): any {
  return {
    clients: { [CLIENT]: { id: CLIENT } },
    parentPhone: '+919000000001',
    wards: [CHILD],
    studentExists: true,
    liveRows: [],
    stops: [],
    tripRows: [],
    retentionDays: 7,
  };
}

describe('TransportService — LIVE read surface (owner 2026-12-21)', () => {
  // ── live/me: parent happy path ──────────────────────────────────────────
  it('live/me — parent happy path: own child bus, active fix, route stops + ETA, school coords', async () => {
    const state = freshState();
    state.liveRows = [{
      student_id: CHILD,
      student_name: 'Aarav',
      route: 'Route 3 · Green Valley',
      driver_id: 'drv-3',
      driver_name: 'Rakesh Kumar',
      driver_mobile: '+919000000002',
      vehicle: 'MH-12 AB 4521',
      lat: 18.5623,
      lng: 73.788,
      speed: 32,
      heading: 90,
      ts: new Date(Date.now() - 10 * 1000).toISOString(),
      age_seconds: 10,
      trip_active: true,
      school_name: 'Demo School',
      school_lat: 18.55,
      school_lng: 73.79,
    }];
    state.stops = [
      { name: 'Stop A', lat: 18.5600, lng: 73.7860 },
      { name: 'Stop B', lat: 18.5700, lng: 73.7900 },
    ];
    const svc = new TransportService(makePool(state) as any);
    const r = await svc.liveMe(parentUser);
    const rows = r.data as any[];
    expect(rows).toHaveLength(1);
    const row = rows[0];
    expect(row.studentId).toBe(CHILD);
    expect(row.studentName).toBe('Aarav');
    expect(row.status).toBe('active');
    expect(row.tripActive).toBe(true);
    expect(row.route).toBe('Route 3 · Green Valley');
    expect(row.vehicle).toBe('MH-12 AB 4521');
    expect(row.driverName).toBe('Rakesh Kumar');
    expect(row.fix).toMatchObject({ lat: 18.5623, lng: 73.788, speed: 32, heading: 90 });
    expect(row.fix.ageSeconds).toBe(10);
    expect(row.stops).toHaveLength(2);
    expect(row.etaSeconds).toBeGreaterThan(0);
    expect(row.school).toMatchObject({ name: 'Demo School', lat: 18.55, lng: 73.79 });
  });

  // ── live/me: student happy path ─────────────────────────────────────────
  it('live/me — student happy path: own bus only (user.sub → self)', async () => {
    const state = freshState();
    state.liveRows = [{
      student_id: CHILD,
      student_name: 'Aarav',
      route: 'Route 1',
      driver_id: 'drv-1',
      driver_name: 'Suresh',
      vehicle: 'KA-01',
      lat: 12.9,
      lng: 77.5,
      speed: 40,
      heading: 0,
      ts: new Date().toISOString(),
      age_seconds: 5,
      trip_active: true,
      school_name: 'Demo School',
      school_lat: null,
      school_lng: null,
    }];
    const svc = new TransportService(makePool(state) as any);
    const r = await svc.liveMe(studentUser);
    const d = r.data as any;
    expect(d).not.toBeNull();
    expect(d.studentId).toBe(CHILD);
    expect(d.status).toBe('active');
    expect(d.school).toMatchObject({ name: 'Demo School', lat: null, lng: null });
  });

  // ── live/me: no assignment (honest shape, no fake lat/lng) ──────────────
  it('live/me — student no assignment → {data:null, meta.available:false}, NO fake coordinates', async () => {
    const state = freshState();
    state.studentExists = false; // no self student row
    const svc = new TransportService(makePool(state) as any);
    const r = await svc.liveMe(studentUser);
    const meta = r.meta as any;
    expect(r.data).toBeNull();
    expect(meta.available).toBe(false);
    expect(meta.reason).toBe('no-assignment');
  });

  it('live/me — parent no wards → honest empty array', async () => {
    const state = freshState();
    state.wards = [];
    const svc = new TransportService(makePool(state) as any);
    const r = await svc.liveMe(parentUser);
    expect(r.data).toEqual([]);
  });

  it('live/me — ward with no assignment → status no_signal, fix null (no lat/lng)', async () => {
    const state = freshState();
    state.liveRows = [{
      student_id: CHILD,
      student_name: 'Aarav',
      route: null,
      driver_id: null,
      driver_name: null,
      vehicle: null,
      lat: null,
      lng: null,
      speed: null,
      heading: null,
      ts: null,
      age_seconds: null,
      trip_active: false,
      school_name: 'Demo School',
      school_lat: null,
      school_lng: null,
    }];
    const svc = new TransportService(makePool(state) as any);
    const r = await svc.liveMe(parentUser);
    const rows = r.data as any[];
    expect(rows[0].status).toBe('no_signal');
    expect(rows[0].tripActive).toBe(false);
    expect(rows[0].route).toBeNull();
    expect(rows[0].fix).toBeNull();
    expect(rows[0].etaSeconds).toBeNull();
  });

  // ── live/me: stale fix (no fake location) ───────────────────────────────
  it('live/me — stale fix (>120s) → status stale, fix null, lastFixAt honest', async () => {
    const state = freshState();
    state.liveRows = [{
      student_id: CHILD,
      student_name: 'Aarav',
      route: 'Route 3',
      driver_id: 'drv-3',
      driver_name: 'Rakesh',
      vehicle: 'MH-12',
      lat: 18.5623,
      lng: 73.788,
      speed: 0,
      heading: 0,
      ts: new Date(Date.now() - 200 * 1000).toISOString(),
      age_seconds: 200,
      trip_active: true,
      school_name: 'Demo School',
      school_lat: null,
      school_lng: null,
    }];
    const svc = new TransportService(makePool(state) as any);
    const r = await svc.liveMe(parentUser);
    const rows = r.data as any[];
    expect(rows[0].status).toBe('stale');
    expect(rows[0].fix).toBeNull(); // NEVER a fake/old coordinate on a stale row
    expect(rows[0].lastFixAt).toBeTruthy();
    expect(rows[0].etaSeconds).toBeNull();
  });

  // ── privacy: parent B cannot see parent A's child's bus ────────────────
  it('privacy — a parent resolves ONLY its own wards (parent_user_id / phone)', async () => {
    const state = freshState();
    state.wards = [CHILD]; // only child A
    state.liveRows = [{
      student_id: CHILD, student_name: 'Aarav', route: 'Route 1', driver_id: 'drv-1',
      driver_name: 'Suresh', vehicle: 'KA-01', lat: 12.9, lng: 77.5, speed: 40, heading: 0,
      ts: new Date().toISOString(), age_seconds: 5, trip_active: true,
      school_name: 'Demo School', school_lat: null, school_lng: null,
    }];
    const svc = new TransportService(makePool(state) as any);
    const r = await svc.liveMe(parentUser);
    expect((r.data as any[])).toHaveLength(1);
    expect((r.data as any[])[0].studentId).toBe(CHILD);
    const pool = (svc as any).pool;
    // The ward lookup is bound to the PARENT identity (user.sub), never a child id.
    const wardQuery = pool.calls.find((c: any) => /SELECT s\.id FROM students s/.test(c.sql));
    expect(wardQuery).toBeTruthy();
    expect(wardQuery.params).toEqual([CLIENT, state.parentPhone, parentUser.sub]);
    // The main read is bound ONLY to the resolved ward set [CHILD] — child B never enters.
    const mainQuery = pool.calls.find((c: any) => /SELECT s\.id AS student_id/.test(c.sql));
    expect(mainQuery).toBeTruthy();
    expect(mainQuery.params).toEqual([[CHILD], CLIENT]);
    expect(mainQuery.params[0]).not.toContain(CHILD_B);
  });

  it('privacy — student B with ?student_id=C never reads child A (user.sub=CHILD only)', async () => {
    const state = freshState();
    state.studentExists = true;
    const svc = new TransportService(makePool(state) as any);
    await svc.liveMe(studentUser);
    const pool = (svc as any).pool;
    // self-row query is bound to user.sub only — never a body/query student_id.
    const selfCall = pool.calls.find((c: any) => /SELECT id FROM students WHERE id = \$1/.test(c.sql));
    expect(selfCall).toBeTruthy();
    expect(selfCall.params).toEqual([CHILD, CLIENT]); // user.sub + client scope
  });

  // ── live (admin): campus scope + honest fleet ───────────────────────────
  it('live — school_admin sees ONLY its own campus trips', async () => {
    const state = freshState();
    const OTHER = '00000000-0000-0000-0000-0000000000ff';
    state.tripRows = [{ trip_id: 't1', client_id: CLIENT, driver_id: 'd1' }];
    // The campus filter binds the resolved campus set to the trips query.
    const svc = new TransportService(makePool(state) as any);
    const admin = { sub: 'u-p', role: 'school_admin', client: CLIENT } as any;
    const r = await svc.live(admin);
    expect(r.data).toHaveLength(1);
    const tripsCall = (svc as any).pool.calls.find((c: any) => /FROM trips t/.test(c.sql));
    expect(tripsCall.sql).toContain('client_id = ANY');
    expect(tripsCall.params).toEqual([[CLIENT]]);
    expect(tripsCall.params[0]).not.toContain(OTHER);
  });

  it('live — super_principal resolves its user_campuses set', async () => {
    const state = freshState();
    state.campuses = [CLIENT];
    state.tripRows = [];
    const svc = new TransportService(makePool(state) as any);
    const sp = { sub: 'u-sp', role: 'super_principal', client: null } as any;
    const r = await svc.live(sp);
    expect(r.data).toEqual([]);
    const tripsCall = (svc as any).pool.calls.find((c: any) => /FROM trips t/.test(c.sql));
    expect(tripsCall.params).toEqual([[CLIENT]]);
  });

  it('live — a non-authority caller (parent/student/teacher) is 403 with ZERO queries', async () => {
    const state = freshState();
    const svc = new TransportService(makePool(state) as any);
    for (const u of [{ role: 'parent' }, { role: 'student' }, { role: 'teacher' }]) {
      (svc as any).pool.calls.length = 0;
      await expect(svc.live(u as any)).rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
      expect((svc as any).pool.calls.length).toBe(0);
    }
  });

  it('live/me — a non parent/student caller is 403 ROLE', async () => {
    const state = freshState();
    const svc = new TransportService(makePool(state) as any);
    await expect(svc.liveMe({ sub: 'u', role: 'teacher', client: CLIENT } as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'ROLE' } });
  });

  // ── retention prune reads config, never hardcodes ───────────────────────
  it('prune — retention read from platform setting (default 7)', async () => {
    const state = freshState();
    const svc = new TransportService(makePool(state) as any);
    const r = await svc.pruneOldDriverLocations();
    expect(r).toMatchObject({ driverLocations: 0, tripLocations: 0 });
    const retentionCall = (svc as any).pool.calls.find((c: any) =>
      c.sql.includes("scope='platform'") && c.params[0] === 'transport.location.retention_days');
    expect(retentionCall).toBeTruthy();
    expect(retentionCall.params).toEqual(['transport.location.retention_days']);
    const dlCall = (svc as any).pool.calls.find((c: any) => /DELETE FROM driver_locations/.test(c.sql));
    expect(dlCall.params).toEqual([7]);
  });

  it('prune — uses a configured retention value when present', async () => {
    const state = freshState();
    state.retentionDays = 14;
    const svc = new TransportService(makePool(state) as any);
    await svc.pruneOldDriverLocations();
    const dlCall = (svc as any).pool.calls.find((c: any) => /DELETE FROM driver_locations/.test(c.sql));
    expect(dlCall.params).toEqual([14]);
  });
});

describe('TransportService — ETA math (known coordinates)', () => {
  it('haversine: known coordinates → expected metres', () => {
    // ~1.11 km per 0.01° latitude near the equator.
    const d = haversineMeters(0, 0, 0.01, 0);
    expect(d).toBeGreaterThan(1050);
    expect(d).toBeLessThan(1150);
  });

  it('computeNextStopEtaSeconds: 10 km away at 60 km/h floor 20 → 300..600s', () => {
    // ~0.09° lat ≈ 10 km; bus speed 60 km/h.
    const eta = computeNextStopEtaSeconds(0, 0, 60, [{ lat: 0.09, lng: 0 }]);
    // 10 km / 60 km/h = 600s exactly (rounds). Assert a sane window.
    expect(eta).toBeGreaterThan(500);
    expect(eta).toBeLessThan(700);
  });

  it('computeNextStopEtaSeconds: speed floor is 20 km/h (slow/queued bus)', () => {
    const fast = computeNextStopEtaSeconds(0, 0, 120, [{ lat: 0.05, lng: 0 }]);
    const slow = computeNextStopEtaSeconds(0, 0, 0, [{ lat: 0.05, lng: 0 }]);
    // Slower average → longer ETA, never instant.
    expect(slow).toBeGreaterThan(fast!);
  });

  it('computeNextStopEtaSeconds: no stops / no coords → null (never guessed)', () => {
    expect(computeNextStopEtaSeconds(0, 0, 40, [])).toBeNull();
    expect(computeNextStopEtaSeconds(0, 0, 40, [{ lat: null, lng: null }])).toBeNull();
    expect(computeNextStopEtaSeconds(Number.NaN, 0, 40, [{ lat: 0.01, lng: 0 }])).toBeNull();
  });
});
