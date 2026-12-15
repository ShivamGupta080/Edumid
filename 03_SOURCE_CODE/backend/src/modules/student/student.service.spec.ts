import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { StudentService } from './student.service';

/**
 * P1-4 (D3 "c") — Student timetable + documents, real data behind the approved
 * migration 0046 (class_timetable + student_documents).
 *
 * Owner-recorded defaults (§20.3):
 *  - timetable shows the student's OWN class/section, read-only.
 *  - documents: Authorised = student may view; Restricted = hidden. The ID-card
 *    digital copy (with QR) is always surfaced from the existing card pipeline.
 *  - the whole module is behind a switch `student_module.enabled` (default ON,
 *    Principal toggles via the existing settings table — P1-3 helpers).
 *
 * Unit-only: pool mocked, no live DB (B4). Isolation rules asserted on SQL.
 */
describe('StudentService — P1-4 timetable + documents', () => {
  let service: StudentService;
  let pool: { query: jest.Mock };

  const studentUser = { sub: 's-111', role: 'student', client: 'c1' } as any;

  /** Dispatch a mock pool query by SQL substring, so the service's query order
   *  doesn't matter — the mock answers what the SQL asks for. */
  function mockPool(opts: {
    student?: boolean; // resolveStudentId SELECT id FROM students finds the row
    moduleEnabled?: boolean; // settings value for student_module.enabled
    timetableRows?: any[];
    docRows?: any[];
  }) {
    pool = {
      query: jest.fn().mockImplementation((sql: string, params: unknown[]) => {
        if (sql.includes('FROM students') && !sql.includes('JOIN class_timetable')) {
          return { rows: opts.student === false ? [] : [{ id: params[0] }] };
        }
        if (sql.includes('FROM settings')) {
          if (opts.moduleEnabled === false) return { rows: [{ value: { enabled: false } }] };
          if (opts.moduleEnabled === true) return { rows: [{ value: { enabled: true } }] };
          return { rows: [] }; // absent row → default (ON)
        }
        if (sql.includes('FROM class_timetable')) {
          return { rows: opts.timetableRows ?? [] };
        }
        if (sql.includes('FROM student_documents')) {
          return { rows: opts.docRows ?? [] };
        }
        return { rows: [] };
      }),
    };
    service = new StudentService(pool as unknown as Pool);
  }

  // ── timetable ────────────────────────────────────────────────────────────

  it('timetable: module ON + rows → returns the student OWN-class rows, available:true', async () => {
    mockPool({ moduleEnabled: true, timetableRows: [{ id: 't1', day_of_week: 1, period: 2, subject: 'Maths', start_time: '09:00:00', end_time: '09:45:00', room: 'A1' }] });
    const r = await service.timetable(studentUser);
    expect(r.meta).toEqual({ available: true, count: 1 });
    expect(r.data[0].subject).toBe('Maths');
    // own-class isolation: the query joins the student and filters client_id.
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM class_timetable'));
    expect(call).toBeDefined();
    expect(call[0]).toContain('JOIN students s ON s.class_id = ct.class_id');
    expect(call[0]).toContain('ct.client_id = $2');
    expect(call[1]).toEqual(['s-111', 'c1']);
  });

  it('timetable: module ON + no rows → honest-empty, reason no-timetable-rows', async () => {
    mockPool({ moduleEnabled: true, timetableRows: [] });
    const r = await service.timetable(studentUser);
    expect(r.meta).toEqual({ available: false, reason: 'no-timetable-rows' });
    expect(r.data).toEqual([]);
  });

  it('timetable: module OFF → available:false reason module-disabled, NO class query', async () => {
    mockPool({ moduleEnabled: false, timetableRows: [{ id: 't1', subject: 'Maths' }] });
    const r = await service.timetable(studentUser);
    expect(r.meta).toEqual({ available: false, reason: 'module-disabled' });
    expect(pool.query.mock.calls.some((c: any[]) => c[0].includes('FROM class_timetable'))).toBe(false);
  });

  // ── documents ────────────────────────────────────────────────────────────

  it('documents: module ON → authorised docs + always the id_card entry first', async () => {
    mockPool({
      moduleEnabled: true,
      docRows: [{ id: 'd1', doc_kind: 'circular', title: 'Fee circular', visibility: 'authorised', file_url: '/f1.pdf', created_at: new Date() }],
    });
    const r = await service.documents(studentUser);
    expect(r.meta.available).toBe(true);
    // id_card is always surfaced (from the existing card pipeline, never fabricated).
    expect(r.data[0].docKind).toBe('id_card');
    expect(r.data[0].url).toContain('/api/v1/student/id-card');
    expect(r.data[1].title).toBe('Fee circular');
    expect(r.data[1].visibility).toBe('authorised');
    // restricted rows are never returned to the student (visibility='authorised' filter).
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM student_documents'));
    expect(call[0]).toContain("visibility = 'authorised'");
  });

  it('documents: module OFF → available:false reason module-disabled, NO doc query', async () => {
    mockPool({ moduleEnabled: false, docRows: [{ id: 'd1', title: 'x' }] });
    const r = await service.documents(studentUser);
    expect(r.meta).toEqual({ available: false, reason: 'module-disabled' });
    expect(pool.query.mock.calls.some((c: any[]) => c[0].includes('FROM student_documents'))).toBe(false);
  });

  it('documents: a student can never read another student (student_id mismatch → NOT_FOUND)', async () => {
    mockPool({ student: false, moduleEnabled: true });
    await expect(service.documents({ ...studentUser }, 'another-student-uuid')).rejects.toBeInstanceOf(NotFoundException);
  });

  // ── D-88: the cross-student (?student_id) role gate ──────────────────────

  it('D-88: a PARENT passing ?student_id is refused (403) with ZERO pool queries', async () => {
    mockPool({});
    const parentUser = { sub: 'p-1', role: 'parent', client: 'c1' } as any;
    await expect(
      service.profile(parentUser, 'b0000000-0000-0000-0000-000000000000'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    // the gate runs BEFORE the students lookup — no id/existence oracle.
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('D-88: the role gate outranks the uuid guard (parent + garbage id → 403, not 404)', async () => {
    mockPool({});
    const parentUser = { sub: 'p-1', role: 'parent', client: 'c1' } as any;
    await expect(service.profile(parentUser, 'not-a-uuid')).rejects.toBeInstanceOf(ForbiddenException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('D-88: a school_coordinator is refused sensitive student fields (C28), zero queries', async () => {
    mockPool({});
    const coordUser = { sub: 'k-1', role: 'school_coordinator', client: 'c1' } as any;
    await expect(
      service.profile(coordUser, 'b0000000-0000-0000-0000-000000000000'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('D-88: a school_admin still resolves a student of their own school via ?student_id', async () => {
    mockPool({});
    const adminUser = { sub: 'a-1', role: 'school_admin', client: 'c1' } as any;
    const r = await service.profile(adminUser, 'b0000000-0000-0000-0000-000000000000');
    expect(r.data.id).toBe('b0000000-0000-0000-0000-000000000000');
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM students'));
    expect(call[1]).toEqual(['b0000000-0000-0000-0000-000000000000', 'c1']);
  });
});
