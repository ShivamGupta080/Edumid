import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AttendanceService } from './attendance.service';

/**
 * Attendance service specs (C16/C34) — mock the pg pool and assert on the SQL
 * + params the service issues (same style as photo-job.repo.spec.ts).
 */
describe('AttendanceService', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  /** A pool mock whose responses are driven by per-test SQL handlers. */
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

  const teacher = { sub: 'user-1', role: 'teacher', vendor: null, client: 'client-1' };
  const principal = { sub: 'user-9', role: 'school_admin', vendor: null, client: 'client-1' };
  /** Real UUIDs — the override route now guards a malformed :id (D-54). */
  const ATT_UUID = '11111111-2222-4333-8444-555555555555';
  const ATT_FOREIGN_UUID = '99999999-8888-4777-8666-555555555555';

  /** Default wiring: live school, class in-school, class assigned to the caller. */
  function baseHandlers(opts: { assignedClasses?: string[] } = {}) {
    const assigned = opts.assignedClasses ?? ['class-1'];
    return [
      (sql: string) => {
        if (sql.includes('FROM clients')) return { rows: [{ id: 'client-1' }] };
        if (sql.includes('FROM user_classes')) {
          return { rows: assigned.map((c) => ({ class_id: c })) };
        }
        if (sql.includes('FROM classes')) return { rows: [{ id: 'class-1' }] };
        if (sql.includes('FROM students')) return { rows: [{ id: 'student-1' }] };
        if (sql.includes('ON CONFLICT')) return { rows: [{ id: 'att-1', student_id: 'student-1', status: 'present' }] };
        return undefined;
      },
    ] as Handler[];
  }

  const bulkDto = {
    class_id: 'class-1',
    att_date: '2026-12-01',
    marks: [{ student_id: 'student-1', status: 'present' as const }],
  };

  it('bulk mark issues an idempotent upsert recording marked_by', async () => {
    const pool = mockPool(baseHandlers());
    const svc = new AttendanceService(pool as any, {} as any);
    const res = await svc.bulkMark(teacher, bulkDto);

    const upsert = pool.calls.find((c) => c.sql.includes('ON CONFLICT'))!;
    expect(upsert.sql).toContain('INSERT INTO attendance');
    expect(upsert.sql).toContain('ON CONFLICT (student_id, att_date, COALESCE(period, -1))');
    expect(upsert.params).toContain('client-1');
    expect(upsert.params).toContain('class-1');
    expect(upsert.params).toContain('user-1'); // marked_by = the caller
    expect(res.data.marked).toBe(1);
  });

  it('bulk mark rejects a class the caller is NOT assigned to (C16)', async () => {
    // class-1 exists in the caller's school but is not in their assignments.
    const pool = mockPool(baseHandlers({ assignedClasses: [] }));
    const svc = new AttendanceService(pool as any, {} as any);
    await expect(svc.bulkMark(teacher, bulkDto)).rejects.toThrow(ForbiddenException);
    // No INSERT is issued once the assignment check fails.
    expect(pool.calls.some((c) => c.sql.includes('ON CONFLICT'))).toBe(false);
  });

  it('bulk mark 404s a foreign/out-of-tenant class (never another tenant)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      // class lookup joins projects on the caller's client → no row.
      (sql: string) => (sql.includes('FROM classes') ? { rows: [] } : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    await expect(svc.bulkMark(teacher, bulkDto)).rejects.toThrow(NotFoundException);
  });

  it('summary scopes a teacher to assigned classes only', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql: string) => (sql.includes('FROM user_classes') ? { rows: [{ class_id: 'class-1' }] } : undefined),
      (sql: string) => (sql.includes('GROUP BY')
        ? { rows: [{ class_id: 'class-1', class_name: '5-A', present: 2, absent: 1, late: 0, total: 3 }] }
        : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    const res = await svc.summary(teacher, { att_date: '2026-12-01' });

    expect(res.data.scope).toBe('assigned_classes');
    expect(res.data.classes[0]).toMatchObject({ class_id: 'class-1', present: 2, absent: 1, late: 0 });
    const summarySql = pool.calls.find((c) => c.sql.includes('GROUP BY'))!;
    expect(summarySql.sql).toContain('a.client_id = $1');
  });

  it('summary for a principal is school-wide (no user_classes narrowing)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql: string) => (sql.includes('FROM user_classes') ? { rows: [] } : undefined),
      (sql: string) => (sql.includes('GROUP BY')
        ? { rows: [{ class_id: 'class-1', class_name: '5-A', present: 5, absent: 0, late: 1, total: 6 }] }
        : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    const res = await svc.summary(principal, { date_from: '2026-11-01', date_to: '2026-11-30' });

    expect(res.data.scope).toBe('school');
    expect(res.data.classes[0].total).toBe(6);
  });

  it('override records previous_status, new status, reason and the overrider', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql: string) => (sql.includes('FROM attendance') && sql.includes('WHERE id = $1')
        ? { rows: [{ id: ATT_UUID, status: 'present', client_id: 'client-1' }] }
        : undefined),
      (sql: string) => (sql.includes('UPDATE attendance')
        ? {
          rows: [{
            id: ATT_UUID, student_id: 'student-1', class_id: 'class-1', att_date: '2026-12-01',
            period: null, previous_status: 'present', status: 'absent', overridden_by: 'user-9',
            override_reason: 'mistaken mark', overridden_at: '2026-12-01T10:00:00Z',
          }],
        }
        : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    const res = await svc.override(principal, ATT_UUID, { status: 'absent', override_reason: 'mistaken mark' });

    const upd = pool.calls.find((c) => c.sql.includes('UPDATE attendance'))!;
    expect(upd.sql).toContain('previous_status = $1');
    expect(upd.sql).toContain('overridden_by = $3');
    expect(upd.sql).toContain('override_reason = $4');
    expect(upd.sql).toContain('overridden_at = now()');
    expect(upd.params[0]).toBe('present');  // previous value recorded
    expect(upd.params[1]).toBe('absent');   // new value
    expect(upd.params[2]).toBe('user-9');   // overridden_by
    expect(upd.params[3]).toBe('mistaken mark');
    expect(res.data.previous_status).toBe('present');
    expect(res.data.status).toBe('absent');
    // Audited (C16) — an append-only audit_events row is written.
    expect(pool.calls.some((c) => c.sql.includes('INTO audit_events'))).toBe(true);
  });

  it('override 404s a foreign-tenant attendance id', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql: string) => (sql.includes('FROM attendance') ? { rows: [] } : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    await expect(
      svc.override(principal, ATT_FOREIGN_UUID, { status: 'absent', override_reason: 'x' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('override is denied for a plain teacher (no override authority)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    await expect(
      svc.override(teacher, 'not-a-uuid', { status: 'absent', override_reason: 'x' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it.each([
    ['Vice Principal', 'vice_principal'],
    ['Student', 'student'],
    ['Parent', 'parent'],
    ['Staff', 'staff'],
    ['Coordinator', 'school_coordinator'],
  ])('override is denied for a %s (no override authority)', async (_label, role) => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    const u = { sub: 'user-x', role, vendor: null, client: 'client-1' } as any;
    await expect(
      svc.override(u, 'not-a-uuid', { status: 'absent', override_reason: 'x' }),
    ).rejects.toMatchObject({ status: 403, response: { code: 'OVERRIDE_NOT_PERMITTED' } });
    // No attendance row was ever fetched/written — the gate fires first.
    expect(pool.calls.some((c) => c.sql.includes('FROM attendance'))).toBe(false);
  });

  it.each([
    ['Super Principal', 'super_principal'],
    ['admin', 'admin'],
  ])('override is allowed for a %s (Principal-level authority)', async (_label, role) => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql: string) => (sql.includes('FROM attendance') && sql.includes('WHERE id = $1')
        ? { rows: [{ id: ATT_UUID, status: 'present', client_id: 'client-1' }] }
        : undefined),
      (sql: string) => (sql.includes('UPDATE attendance')
        ? {
          rows: [{
            id: ATT_UUID, student_id: 'student-1', class_id: 'class-1', att_date: '2026-12-01',
            period: null, previous_status: 'present', status: 'absent', overridden_by: 'user-x',
            override_reason: 'mistaken mark', overridden_at: '2026-12-01T10:00:00Z',
          }],
        }
        : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    const u = { sub: 'user-x', role, vendor: null, client: 'client-1' } as any;
    const res = await svc.override(u, ATT_UUID, { status: 'absent', override_reason: 'mistaken mark' });
    expect(res.data.status).toBe('absent');
    expect(pool.calls.some((c) => c.sql.includes('INTO audit_events'))).toBe(true);
  });

  // ── D-54: malformed `:id` guard (garbage id → 404, never pg 22P02 → HTTP 500) ──

  it('override 404s a malformed (non-UUID) attendance id WITHOUT touching pg', async () => {
    // Deliberately PERMISSIVE catch-all: without the guard the SELECT returns a
    // row and the method fails later, so a code-only assertion would not prove
    // the fix. The real signal is "the raw id never reached SQL".
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql: string) => (sql.includes('FROM attendance')
        ? { rows: [{ id: 'not-a-uuid', status: 'present', client_id: 'client-1' }] }
        : undefined),
      (sql: string) => (sql.includes('UPDATE attendance')
        ? { rows: [{ id: 'not-a-uuid', previous_status: 'present', status: 'absent' }] }
        : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    const code = await (async () => {
      try {
        await svc.override(principal, 'not-a-uuid', { status: 'absent', override_reason: 'x' });
        return 'NO_THROW';
      } catch (e: any) {
        return e?.response?.code ?? '';
      }
    })();

    expect(code).toBe('ATTENDANCE_NOT_FOUND');
    // The guard fires BEFORE the scoped SELECT → no attendance SQL, no raw id in any param.
    expect(pool.calls.some((c) => c.sql.includes('FROM attendance'))).toBe(false);
    expect(pool.calls.some((c) => c.sql.includes('UPDATE attendance'))).toBe(false);
    expect(pool.calls.some((c) => (c.params ?? []).includes('not-a-uuid'))).toBe(false);
  });

  it('override 404s a SQL-injection-shaped attendance id without touching pg', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    const code = await (async () => {
      try {
        await svc.override(principal, "' OR 1=1 --", { status: 'absent', override_reason: 'x' });
        return 'NO_THROW';
      } catch (e: any) {
        return e?.response?.code ?? '';
      }
    })();

    expect(code).toBe('ATTENDANCE_NOT_FOUND');
    expect(pool.calls.some((c) => c.sql.includes('FROM attendance'))).toBe(false);
  });

  it('override still 403s a garbage id for a caller WITHOUT override authority (403 outranks 404)', async () => {
    const pool = mockPool([
      (sql: string) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
    ] as Handler[]);
    const svc = new AttendanceService(pool as any, {} as any);
    const code = await (async () => {
      try {
        await svc.override(teacher, 'not-a-uuid', { status: 'absent', override_reason: 'x' });
        return 'NO_THROW';
      } catch (e: any) {
        return e?.response?.code ?? '';
      }
    })();

    expect(code).toBe('OVERRIDE_NOT_PERMITTED');
    expect(pool.calls.some((c) => c.sql.includes('FROM attendance'))).toBe(false);
  });
});
