import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { StudentService } from './student.service';

/**
 * Student app parity endpoints (prototype `student_app_hermes.html`):
 *   GET /student/home    — screenStudent() dashboard in ONE read
 *   GET /student/bus     — screenBus() live tracking (honest status, no fake fix)
 *   GET /student/fees    — school fee-payment block + honest-empty ledger
 *   GET /student/results — honest-empty (no exam table in the schema)
 *   GET /student/attendance?month=YYYY-MM — month filter + per-month roll-up
 *
 * Unit-only: the pool is mocked (B4 — no live DB writes). Isolation rules are
 * asserted on the SQL each call issues.
 */
describe('StudentService — student app parity (home / bus / fees / results / attendance)', () => {
  let service: StudentService;
  let pool: { query: jest.Mock };

  const studentUser = { sub: 's-111', role: 'student', client: 'c1' } as any;
  const otherStudentId = 'b0000000-0000-0000-0000-000000000000';

  function mockPool(opts: {
    student?: boolean;
    attendance?: any[];
    /** Raw attendance row list (the ?month= filtered SELECT). */
    attRows?: any[];
    cardEvent?: any | null;
    reprintsPending?: number;
    notices?: any[];
    assignment?: any | null;
    tripActive?: boolean;
    fix?: any | null;
    routeStops?: any[] | null; // null = the route_stops table does not exist
    timetable?: any[];
    settings?: any[];
    photo?: any | null;
  } = {}) {
    const assignment = opts.assignment === undefined ? null : opts.assignment;
    pool = {
      query: jest.fn().mockImplementation((sql: string, params: unknown[]) => {
        // resolveStudentId — own record (no joins)
        if (/SELECT id FROM students\s+WHERE id = \$1 AND client_id = \$2 AND deleted_at IS NULL/.test(sql)) {
          return { rows: opts.student === false ? [] : [{ id: params[0] }] };
        }
        // home hero — students + classes + clients
        if (sql.includes('LEFT JOIN clients')) {
          return {
            rows: [
              {
                id: 's-111',
                admission_no: 'DEMOADM001',
                roll_no: '10A-23',
                full_name: 'Aarav Sharma',
                status: 'active',
                class_id: 'cls-1',
                profile: {},
                class_name: 'Class 10-A',
                school_name: 'EdumID Demo Public School',
                school_code: 'DEMO',
              },
            ],
          };
        }
        // currentStudentPhoto — JOIN photo_assets
        if (sql.includes('FROM photo_assets') || sql.includes('JOIN photo_assets')) {
          return { rows: opts.photo ? [opts.photo] : [] };
        }
        // attendance per-month roll-up (GROUP BY 1)
        if (sql.includes('GROUP BY 1') && sql.includes('FROM attendance')) {
          const rows = opts.attendance ?? [];
          return {
            rows: rows.map((r) => ({
              month: r.month,
              present: r.present,
              absent: r.absent,
              late: r.late,
              working_days: r.workingDays,
            })),
          };
        }
        // attendance row list (month filter)
        if (sql.includes('FROM attendance')) {
          return { rows: opts.attRows ?? [] };
        }
        // card_events latest
        if (sql.includes('FROM card_events')) {
          return { rows: opts.cardEvent ? [opts.cardEvent] : [] };
        }
        // pending reprints
        if (sql.includes('FROM reprint_requests')) {
          return { rows: [{ pending: String(opts.reprintsPending ?? 0) }] };
        }
        // notices
        if (sql.includes('FROM notices')) {
          return { rows: opts.notices ?? [] };
        }
        // transport assignment (bus + home transport card)
        if (sql.includes('student_transport_assignments')) {
          if (!assignment) return { rows: [{ student_id: 's-111', student_name: 'Aarav Sharma', route: null, driver_id: null }] };
          return {
            rows: [
              {
                student_id: 's-111',
                student_name: 'Aarav Sharma',
                route: assignment.route,
                driver_id: 'drv-1',
                driver_name: 'R. Patil',
                driver_mobile: '+919000000003',
                vehicle: 'GVPS-07',
                lat: assignment.lat ?? null,
                lng: assignment.lng ?? null,
                speed: assignment.speed ?? null,
                heading: null,
                ts: assignment.ts ?? null,
                age_seconds: assignment.ageSeconds ?? null,
                trip_active: opts.tripActive ?? false,
              },
            ],
          };
        }
        // route_stops existence probe
        if (sql.includes('to_regclass')) {
          return { rows: [{ t: opts.routeStops === null ? null : 'route_stops' }] };
        }
        if (sql.includes('FROM route_stops')) {
          return { rows: opts.routeStops ?? [] };
        }
        // class_timetable
        if (sql.includes('FROM class_timetable')) {
          return { rows: opts.timetable ?? [] };
        }
        // settings (fee config)
        if (sql.includes('FROM settings')) {
          return { rows: opts.settings ?? [] };
        }
        return { rows: [] };
      }),
    };
    service = new StudentService(pool as unknown as Pool);
  }

  // ── home ────────────────────────────────────────────────────────────────

  it('home: aggregates the real blocks (identity, attendance term, id-card step, notices, bus, timetable, fees)', async () => {
    mockPool({
      attendance: [
        { month: '2026-12', present: 4, absent: 1, late: 1, workingDays: 6 },
        { month: '2026-11', present: 20, absent: 0, late: 0, workingDays: 20 },
      ],
      cardEvent: { stage: 'print', status: 'done', note: null, created_at: '2026-12-20T10:00:00Z' },
      reprintsPending: 1,
      notices: [
        { id: 'n1', title: 'Annual Sports Day', body: 'b', created_at: '2026-12-21', read_at: null, target_scope: 'full_school', attachments: [], push_enabled: true, voice_call_enabled: false },
      ],
      assignment: { route: 'Route 3' },
      timetable: [{ period: 1, start_time: '08:00:00', end_time: '08:45:00', subject: 'Maths', room: 'A1', teacher_name: 'Priya Nair' }],
      settings: [{ key: 'vcard_profile', value: { upiId: 'gvps@upi', feeAmount: '2500' } }],
    });

    const r: any = await service.home(studentUser);

    expect(r.data.student.fullName).toBe('Aarav Sharma');
    expect(r.data.student.className).toBe('Class 10-A');
    // attendance: 24 present / 26 marks → 92%
    expect(r.data.attendance.term).toMatchObject({ present: 24, absent: 1, late: 1, marks: 26, percent: 92 });
    expect(r.data.attendance.months[0].month).toBe('2026-12');
    // card flow: latest card_event stage 'print' → the Printing step is current
    expect(r.data.idCard.stage).toBe('printing');
    expect(r.data.idCard.steps.find((s: any) => s.key === 'printing').state).toBe('current');
    expect(r.data.idCard.pendingReprints).toBe(1);
    // notices: latest 3 + unread count
    expect(r.data.notices.items).toHaveLength(1);
    expect(r.data.notices.unread).toBe(1);
    // own bus card + today's timetable + fee config
    expect(r.data.transport.route).toBe('Route 3');
    expect(r.data.timetable.today[0].subject).toBe('Maths');
    expect(r.data.fees).toMatchObject({ upiId: 'gvps@upi', feeAmount: '2500', configured: true });
    // honest-empty blocks are flagged, never fabricated
    expect(r.data.events).toMatchObject({ items: [], available: false });
    expect(r.data.achievements).toMatchObject({ count: 0, available: false });
    // tenant isolation on the hero query
    const hero = pool.query.mock.calls.find((c: any[]) => c[0].includes('LEFT JOIN clients'));
    expect(hero[1]).toEqual(['s-111', 'c1']);
  });

  it('home: a student passing another student_id is refused (own record only → 404)', async () => {
    mockPool({ student: false });
    await expect(service.home(studentUser, otherStudentId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('home: no attendance rows → term percent null, available false, no invented percentage', async () => {
    mockPool({ attendance: [] });
    const r = await service.home(studentUser);
    expect(r.data.attendance.term.percent).toBeNull();
    expect(r.data.attendance.available).toBe(false);
    expect(r.data.attendance.reason).toBe('no-attendance-rows');
  });

  it('home: fee block is honest-empty when the school never configured it', async () => {
    mockPool({ settings: [] });
    const r = await service.home(studentUser);
    expect(r.data.fees).toMatchObject({ configured: false, upiId: '', paymentLink: '', upiLink: null });
  });

  // ── bus ─────────────────────────────────────────────────────────────────

  it('bus: no assignment → data null, meta no-assignment', async () => {
    mockPool({ assignment: null });
    const r: any = await service.bus(studentUser);
    expect(r).toEqual({ data: null, meta: { available: false, reason: 'no-assignment' } });
  });

  it('bus: active trip with a fresh fix + stops → status active, real fix, ETA in seconds', async () => {
    mockPool({
      assignment: { route: 'Route 3', lat: 0, lng: 0, speed: 60, ts: '2026-12-22T04:00:00Z', ageSeconds: 5 },
      tripActive: true,
      routeStops: [{ name: 'FC Road', lat: 0.09, lng: 0, pickup: '07:29', drop_time: '14:45' }],
    });
    const r: any = await service.bus(studentUser);
    expect(r.data.status).toBe('active');
    expect(r.data.tripActive).toBe(true);
    expect(r.data.fix.lat).toBe(0);
    expect(r.data.vehicle).toBe('GVPS-07');
    expect(r.data.stops).toHaveLength(1);
    expect(r.data.etaSeconds).toBeGreaterThan(300);
    expect(r.meta).toMatchObject({ available: true, stopsAvailable: true });
  });

  it('bus: an old fix is STALE — the fix is withheld (never a fabricated coordinate)', async () => {
    mockPool({
      assignment: { route: 'Route 3', lat: 18.5, lng: 73.8, speed: 40, ts: '2026-12-22T03:00:00Z', ageSeconds: 900 },
      tripActive: true,
      routeStops: [],
    });
    const r: any = await service.bus(studentUser);
    expect(r.data.status).toBe('stale');
    expect(r.data.fix).toBeNull();
    expect(r.data.etaSeconds).toBeNull();
    expect(r.meta.reason).toBe('no-route-stops');
  });

  it('bus: no active trip → no_signal; a schema without route_stops still answers honestly', async () => {
    mockPool({
      assignment: { route: 'Route 3', lat: null, lng: null, speed: null, ts: null, ageSeconds: null },
      tripActive: false,
      routeStops: null, // table absent (pre-0081 campus)
    });
    const r: any = await service.bus(studentUser);
    expect(r.data.status).toBe('no_signal');
    expect(r.data.fix).toBeNull();
    expect(r.data.stops).toEqual([]);
    expect(r.meta.stopsAvailable).toBe(false);
    // the guarded read: no query against route_stops was issued
    expect(pool.query.mock.calls.some((c: any[]) => c[0].includes('FROM route_stops'))).toBe(false);
  });

  // ── fees ────────────────────────────────────────────────────────────────

  it('fees: real school payment config + honest-empty per-student ledger', async () => {
    mockPool({ settings: [{ key: 'vcard_profile', value: { upiId: 'gvps@upi', feeAmount: '₹2500', paymentLink: 'https://razorpay.me/gv' } }] });
    const r = await service.fees(studentUser);
    expect(r.data.school.upiLink).toContain('upi://pay?pa=gvps%40upi');
    expect(r.data.school.upiLink).toContain('am=2500');
    expect(r.data.dues).toBeNull();
    expect(r.data.ledger).toEqual([]);
    expect(r.meta).toEqual({ available: false, reason: 'no-fee-ledger', paymentConfigAvailable: true });
  });

  it('fees: legacy vcard_extras mirror is honoured when no profile is saved', async () => {
    mockPool({ settings: [{ key: 'vcard_extras', value: { upiId: 'legacy@upi' } }] });
    const r = await service.fees(studentUser);
    expect(r.data.school.upiId).toBe('legacy@upi');
  });

  // ── results ─────────────────────────────────────────────────────────────

  it('results: honest empty (no exam table) — never a fabricated grade', async () => {
    mockPool({});
    const r = await service.results(studentUser);
    expect(r).toEqual({ data: [], meta: { available: false, reason: 'no-exam-results-table' } });
  });

  // ── attendance month filter ─────────────────────────────────────────────

  it('attendance: month=YYYY-MM filters the rows and returns the monthly roll-up', async () => {
    mockPool({
      attendance: [{ month: '2026-12', present: 1, absent: 0, late: 0, workingDays: 1 }],
      attRows: [{ id: 'a1', att_date: '2026-12-20', period: null, status: 'present', previous_status: null, override_reason: null, marked_at: '2026-12-20T05:00:00Z' }],
    });
    const r = await service.attendance(studentUser, undefined, '2026-12');
    expect(r.meta.month).toBe('2026-12');
    expect(r.meta.months[0].month).toBe('2026-12');
    expect(r.data[0].status).toBe('present');
    const q = pool.query.mock.calls.find((c: any[]) => c[0].includes('to_char(att_date'));
    expect(q[1]).toEqual(['s-111', 'c1', '2026-12']);
  });

  it('attendance: a malformed month is a 400 VALIDATION, never a silent full-range answer', async () => {
    mockPool({});
    await expect(service.attendance(studentUser, undefined, '12-2026')).rejects.toBeInstanceOf(BadRequestException);
    expect(pool.query).not.toHaveBeenCalled();
  });
});
