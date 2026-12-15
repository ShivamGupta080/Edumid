import { TransportService } from './transport.service';
import { Pool } from 'pg';

/**
 * P1-5 driver trip lifecycle + GPS gate (owner D4 "b", migration 0047).
 * RED→GREEN: consent record, Start→End trip gate, fix accepted only during an
 * active trip (appends trip_locations + upserts driver_locations + bumps
 * points_count). Tenant + own-record isolated; empty-not-leak.
 */
const driverUser = { sub: 'd-111', role: 'driver', client: 'c1' } as any;
const adminUser = { sub: 'a-111', role: 'school_admin', client: 'c1' } as any;

function makePool(state: any) {
  const query = jest.fn((sql: string, params: any[]) => {
    // Resolve the caller's live client (empty-not-leak).
    if (/FROM clients/.test(sql)) {
      return Promise.resolve(state.clientId ? { rows: [{ id: params[0] }] } : { rows: [] });
    }
    // Resolve own driver registry row.
    if (/SELECT id FROM transport_drivers/.test(sql)) {
      return Promise.resolve(state.ownDriverId ? { rows: [{ id: state.ownDriverId }] } : { rows: [] });
    }
    // Role permission check.
    if (/FROM roles r/.test(sql)) {
      return Promise.resolve({ rows: state.perm ? [{}] : [] });
    }
    // Latest consent for current notice version.
    if (/SELECT .* FROM driver_consents/.test(sql)) {
      if (!state.consent) return Promise.resolve({ rows: [] });
      return Promise.resolve({ rows: [{ consent_given: state.consent.given, notice_version: state.consent.version }] });
    }
    // Insert consent.
    if (/INSERT INTO driver_consents/.test(sql)) {
      const given = params[2];
      return Promise.resolve({ rows: [{ id: 'cons-1', consent_given: given, notice_version: params[3] }] });
    }
    // Update existing consent row (re-record / withdrawal).
    if (/UPDATE driver_consents/.test(sql)) {
      return Promise.resolve({ rows: [{ id: 'cons-1', consent_given: params[0], notice_version: state.consent?.version, recorded_at: new Date(), withdrawn_at: params[0] ? null : new Date() }] });
    }
    // Lookup a trip (by id or active by driver).
    if (/SELECT .* FROM trips/.test(sql)) {
      if (/WHERE id = \$1/.test(sql)) {
        // endTrip's found query scopes to driver_id = $2 (params[1]).
        const t = state.tripById;
        if (t && t.driver_id === params[1]) return Promise.resolve({ rows: [t] });
        return Promise.resolve({ rows: [] });
      }
      if (state.activeTrip) return Promise.resolve({ rows: [state.activeTrip] });
      return Promise.resolve({ rows: [] });
    }
    // Insert a new active trip.
    if (/INSERT INTO trips/.test(sql)) {
      const trip = { id: 'trip-1', status: 'active', driver_id: state.ownDriverId, vehicle: params[2], route: params[3], started_at: new Date() };
      state.activeTrip = trip;
      return Promise.resolve({ rows: [trip] });
    }
    // Bump points_count (the bump is `UPDATE trips SET points_count = ...`; the
    // endTrip UPDATE only names points_count in RETURNING, so anchor on SET).
    if (/UPDATE trips SET points_count/.test(sql)) {
      state.pointsCount = (state.pointsCount || 0) + 1;
      return Promise.resolve({ rows: [{ points_count: state.pointsCount }] });
    }
    // End a trip.
    if (/UPDATE trips SET/.test(sql)) {
      const ended = { ...state.tripById, status: 'ended', ended_at: new Date(), end_reason: params[1] };
      state.activeTrip = null;
      return Promise.resolve({ rows: [ended] });
    }
    // Append trip location.
    if (/INSERT INTO trip_locations/.test(sql)) {
      return Promise.resolve({ rows: [{ id: 1, trip_id: params[2], lat: params[3], lng: params[4] }] });
    }
    // Upsert driver_locations (latest, legacy map read).
    if (/INSERT INTO driver_locations/.test(sql)) {
      return Promise.resolve({ rows: [{ driver_id: params[0], lat: params[2], lng: params[3], ts: new Date() }] });
    }
    // Platform setting read (C75 kill switch). state.liveLocationEnabled === true
    // → enabled row; otherwise NO row (default OFF).
    if (/SELECT value FROM settings WHERE scope='platform'/.test(sql)) {
      if (state.liveLocationEnabled === true) {
        return Promise.resolve({ rows: [{ value: { enabled: true } }] });
      }
      return Promise.resolve({ rows: [] });
    }
    // Default.
    return Promise.resolve({ rows: [] });
  });
  return { query } as unknown as Pool;
}

describe('TransportService — P1-5 driver trip lifecycle + GPS gate', () => {
  let state: any;
  let service: TransportService;

  beforeEach(() => {
    state = {
      clientId: 'c1',
      ownDriverId: 'drv-1',
      perm: true,
      consent: { given: true, version: 'v1' },
      activeTrip: null,
      tripById: null,
      pointsCount: 0,
      liveLocationEnabled: true, // existing happy-path tests run with the C75 switch ON
    };
    service = new TransportService(makePool(state));
  });

  it('consent: records consent for the current notice version', async () => {
    const r = await service.recordConsent(driverUser, { given: true });
    expect(r.data.consentGiven).toBe(true);
    expect(r.data.noticeVersion).toBe('v1');
  });

  it('consent: a driver with no registry link is forbidden', async () => {
    state.ownDriverId = null;
    await expect(service.recordConsent(driverUser, { given: true })).rejects.toMatchObject({ response: { code: 'DRIVER_NOT_LINKED' } });
  });

  it('consent: withdrawal immediately ends an active trip (consent_withdrawn)', async () => {
    state.activeTrip = { id: '00000000-0000-0000-0000-000000000009', status: 'active', driver_id: 'drv-1', end_reason: null };
    state.tripById = state.activeTrip;
    await service.recordConsent(driverUser, { given: false });
    expect(state.activeTrip).toBeNull();
  });

  it('startTrip: requires current consent (else 403 CONSENT_REQUIRED)', async () => {
    state.consent = null;
    await expect(service.startTrip(driverUser, {})).rejects.toMatchObject({ response: { code: 'CONSENT_REQUIRED' } });
  });

  it('startTrip: refuses a second active trip (409 ALREADY_ACTIVE)', async () => {
    state.activeTrip = { id: '00000000-0000-0000-0000-000000000009', status: 'active', driver_id: 'drv-1' };
    await expect(service.startTrip(driverUser, {})).rejects.toMatchObject({ response: { code: 'ALREADY_ACTIVE' } });
  });

  it('startTrip: opens one active trip for the own driver', async () => {
    const r = await service.startTrip(driverUser, { vehicle: 'KA-01-AB-1234', route: 'Route 7' });
    expect(r.data.status).toBe('active');
    expect(state.activeTrip).toBeTruthy();
  });

  it('endTrip: only the own driver may end (else 404 TRIP_NOT_FOUND)', async () => {
    state.tripById = { id: '00000000-0000-0000-0000-000000000009', status: 'active', driver_id: 'other-drv', end_reason: null };
    await expect(service.endTrip(driverUser, '00000000-0000-0000-0000-000000000009', {})).rejects.toMatchObject({ response: { code: 'TRIP_NOT_FOUND' } });
  });

  it('endTrip: an already-ended trip cannot be ended twice (409 ALREADY_ENDED)', async () => {
    state.tripById = { id: '00000000-0000-0000-0000-000000000009', status: 'ended', driver_id: 'drv-1', ended_at: new Date(), end_reason: 'driver' };
    await expect(service.endTrip(driverUser, '00000000-0000-0000-0000-000000000009', {})).rejects.toMatchObject({ response: { code: 'ALREADY_ENDED' } });
  });

  it('endTrip: closes the trip for the own driver', async () => {
    state.tripById = { id: '00000000-0000-0000-0000-000000000009', status: 'active', driver_id: 'drv-1', end_reason: null };
    const r = await service.endTrip(driverUser, '00000000-0000-0000-0000-000000000009', { reason: 'driver' });
    expect(r.data.status).toBe('ended');
  });

  it('report: a driver with NO active trip is rejected (409 NO_ACTIVE_TRIP)', async () => {
    state.activeTrip = null;
    await expect(service.report(driverUser, { lat: 12.9, lng: 77.5 })).rejects.toMatchObject({ response: { code: 'NO_ACTIVE_TRIP' } });
  });

  it('report: during an active trip the fix is appended (trip_locations + points_count bump)', async () => {
    state.activeTrip = { id: '00000000-0000-0000-0000-000000000009', status: 'active', driver_id: 'drv-1' };
    const r = await service.report(driverUser, { lat: 12.9, lng: 77.5, speed: 40 });
    expect(r.data.lat).toBe(12.9);
    expect(state.pointsCount).toBe(1);
    expect(state.activeTrip).toBeTruthy(); // trip stays active after a fix
  });

  it('report: the school-device path is also gated on the target driver having an active trip', async () => {
    state.activeTrip = null;
    await expect(service.report(adminUser, { driverId: 'drv-1', lat: 12.9, lng: 77.5 })).rejects.toMatchObject({ response: { code: 'NO_ACTIVE_TRIP' } });
  });

  // ── item 5 / C75: live location is OFF by default at the server ──

  it('report: 403 LIVE_LOCATION_DISABLED when the platform setting is OFF by default (no row)', async () => {
    delete state.liveLocationEnabled; // no settings row → helper default (false)
    state.activeTrip = { id: '00000000-0000-0000-0000-000000000009', status: 'active', driver_id: 'drv-1' };
    await expect(service.report(driverUser, { lat: 12.9, lng: 77.5 }))
      .rejects.toMatchObject({ status: 403, response: { code: 'LIVE_LOCATION_DISABLED' } });
    // Gate fires BEFORE any trip/fix query — no fix is recorded.
    expect(state.pointsCount).toBe(0);
  });

  it('locations: 403 LIVE_LOCATION_DISABLED when the platform setting is OFF by default (no row)', async () => {
    delete state.liveLocationEnabled;
    // D-80: the READ is now school-authority only, so the kill switch is pinned
    // through an AUTHORITY caller (a driver is refused earlier by the role gate).
    await expect(service.locations(adminUser))
      .rejects.toMatchObject({ status: 403, response: { code: 'LIVE_LOCATION_DISABLED' } });
  });

  it('locations: a DRIVER is refused by the D-80 role gate before the kill switch is consulted', async () => {
    delete state.liveLocationEnabled;
    await expect(service.locations(driverUser))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
  });

  it('report: a Super Admin is ALSO blocked while the switch is OFF (no bypass — until C75 approval is documented)', async () => {
    delete state.liveLocationEnabled;
    const sa = { sub: 'u-sa', role: 'super_admin', vendor: null, client: 'c1' };
    state.activeTrip = { id: '00000000-0000-0000-0000-000000000009', status: 'active', driver_id: 'drv-1' };
    await expect(service.report(sa as any, { lat: 12.9, lng: 77.5 }))
      .rejects.toMatchObject({ status: 403, response: { code: 'LIVE_LOCATION_DISABLED' } });
  });
});
