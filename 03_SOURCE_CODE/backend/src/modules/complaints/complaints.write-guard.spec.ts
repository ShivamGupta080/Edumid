import { ForbiddenException } from '@nestjs/common';
import { ComplaintsService } from './complaints.service';

/**
 * Complaints write-guard specs (owner permission spec, 2026-12-14 — TASK-1 +
 * item 1 raiser flow).
 *
 * - assign / progress / resolve: school management / coordinator ONLY
 *   (Student/Parent/Staff/Teacher → 403 NOT_AUTHORISED, gate runs first).
 * - confirmClose: the complainant (the RAISER, any role), an authorised school
 *   representative, or Super Admin. A different student/parent (not the raiser)
 *   → 403.
 * - reopen: within 7 days of resolution the raiser (any role) or an authorised
 *   school rep; after 7 days ONLY Super Admin.
 */

type Row = Record<string, any>;

/** Build a fake pg Pool that dispatches on the SQL text and returns a configured complaint for loadOwn. */
function mockPool(complaint: Row | null) {
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    // resolveClient: the token's own client must resolve to a live client row.
    if (sql.includes('FROM clients WHERE id = $1')) return { rows: [{ id: 'c1' }], rowCount: 1 };
    // loadOwn (both the super_admin id-only path and the client-scoped path).
    if (sql.includes('SELECT * FROM complaints')) return { rows: complaint ? [complaint] : [], rowCount: complaint ? 1 : 0 };
    // UPDATE / INSERT (only reached after a gate passes).
    if (sql.startsWith('UPDATE complaints')) return { rows: [{ ...complaint, status: 'closed', reopen_count: 1 }], rowCount: 1 };
    if (sql.startsWith('INSERT INTO complaint_events')) return { rows: [], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  });
  return { query, connect: jest.fn() } as any;
}

const id = '11111111-1111-4111-8111-111111111111';
const baseComplaint = (over: Row = {}) => ({
  id,
  client_id: 'c1',
  status: 'resolved',
  raised_by: 'u-s',
  resolved_at: new Date(Date.now() - 2 * 86_400_000), // 2 days ago (within window)
  reopen_count: 0,
  ...over,
});

// The raiser is a Student; a DIFFERENT student is not the raiser.
const raiserStudent = { sub: 'u-s', role: 'student', vendor: null, client: 'c1' };
const otherStudent = { sub: 'u-s2', role: 'student', vendor: null, client: 'c1' };
const otherParent = { sub: 'u-p2', role: 'parent', vendor: null, client: 'c1' };
const principal = { sub: 'u-p', role: 'school_admin', vendor: null, client: 'c1' };
const coordinator = { sub: 'u-co', role: 'school_coordinator', vendor: null, client: 'c1' };
const superAdmin = { sub: 'u-o', role: 'super_admin', vendor: null, client: null }; // platform-scoped, NO client claim

const manageCases: [string, (svc: ComplaintsService, u: any) => Promise<any>][] = [
  ['assign', (s, u) => s.assign(u, id, { vendorId: 'v1' } as any)],
  ['progress', (s, u) => s.progress(u, id, { note: 'x' } as any)],
  ['resolve', (s, u) => s.resolve(u, id, { note: 'x' } as any)],
];

describe('ComplaintsService write-guards (TASK-1 + item 1 raiser flow)', () => {
  it.each(manageCases)('%s — Student/Parent/Staff/Teacher are 403 NOT_AUTHORISED (gate first)', async (_name, fn) => {
    const svc = new ComplaintsService(mockPool(null));
    for (const u of [raiserStudent, otherStudent, otherParent,
      { sub: 'u-st', role: 'staff', vendor: null, client: 'c1' },
      { sub: 'u-t', role: 'teacher', vendor: null, client: 'c1' }]) {
      await expect(fn(svc, u)).rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    }
  });

  it.each(manageCases)('%s — Principal / Coordinator / Owner pass the gate', async (_name, fn) => {
    const svc = new ComplaintsService(mockPool(baseComplaint()));
    for (const u of [principal, coordinator, superAdmin]) {
      try {
        await fn(svc, u);
      } catch (e: any) {
        expect(e).not.toBeInstanceOf(ForbiddenException);
      }
    }
  });

  it('confirmClose — the RAISER (any role, here Student) may confirm resolution', async () => {
    const svc = new ComplaintsService(mockPool(baseComplaint()));
    const res = await svc.confirmClose(raiserStudent as any, id, {} as any);
    expect(res.data.status).toBe('closed');
  });

  it('confirmClose — a DIFFERENT student / parent (not the raiser) is 403 NOT_AUTHORISED', async () => {
    const svc = new ComplaintsService(mockPool(baseComplaint()));
    await expect(svc.confirmClose(otherStudent as any, id, {} as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    await expect(svc.confirmClose(otherParent as any, id, {} as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
  });

  it('confirmClose — an authorised school representative (Principal / Coordinator) may confirm', async () => {
    for (const u of [principal, coordinator]) {
      const svc = new ComplaintsService(mockPool(baseComplaint()));
      const res = await svc.confirmClose(u as any, id, {} as any);
      expect(res.data.status).toBe('closed');
    }
  });

  it('confirmClose — Super Admin may confirm (platform, even with no client claim)', async () => {
    const svc = new ComplaintsService(mockPool(baseComplaint()));
    const res = await svc.confirmClose(superAdmin as any, id, {} as any);
    expect(res.data.status).toBe('closed');
  });

  it('reopen — the RAISER may reopen within 7 days (C56)', async () => {
    const svc = new ComplaintsService(mockPool(baseComplaint({ resolved_at: new Date(Date.now() - 2 * 86_400_000) })));
    const res = await svc.reopen(raiserStudent as any, id, { reason: 'still broken' } as any);
    expect(res.data.status).toBe('closed'); // mock UPDATE returns status closed; we only assert no 403
  });

  it('reopen — the RAISER is 403 REOPEN_WINDOW_EXPIRED after 7 days', async () => {
    const svc = new ComplaintsService(mockPool(baseComplaint({ resolved_at: new Date(Date.now() - 10 * 86_400_000) })));
    await expect(svc.reopen(raiserStudent as any, id, { reason: 'late' } as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'REOPEN_WINDOW_EXPIRED' } });
  });

  it('reopen — a DIFFERENT student (not the raiser) is 403 NOT_AUTHORISED even within the window', async () => {
    const svc = new ComplaintsService(mockPool(baseComplaint()));
    await expect(svc.reopen(otherStudent as any, id, { reason: 'x' } as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
  });

  it('reopen — an authorised school rep may reopen within 7 days', async () => {
    for (const u of [principal, coordinator]) {
      const svc = new ComplaintsService(mockPool(baseComplaint()));
      const res = await svc.reopen(u as any, id, { reason: 'school follow-up' } as any);
      expect(res.data.status).toBe('closed'); // mock UPDATE status; we only assert no 403
    }
  });

  it('reopen — an authorised school rep is 403 REOPEN_WINDOW_EXPIRED after 7 days', async () => {
    const svc = new ComplaintsService(mockPool(baseComplaint({ resolved_at: new Date(Date.now() - 10 * 86_400_000) })));
    await expect(svc.reopen(principal as any, id, { reason: 'late' } as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'REOPEN_WINDOW_EXPIRED' } });
  });

  it('reopen — Super Admin may reopen after 7 days (C56 authority)', async () => {
    const svc = new ComplaintsService(mockPool(baseComplaint({ resolved_at: new Date(Date.now() - 10 * 86_400_000) })));
    const res = await svc.reopen(superAdmin as any, id, { reason: 'platform escalation' } as any);
    expect(res.data.status).toBe('closed'); // mock UPDATE status; we only assert no 403
  });

  it('raise is still open to a student/parent (own request) — not gated by the handler gate', async () => {
    const svc = new ComplaintsService(mockPool(null));
    try {
      await svc.raise(raiserStudent as any, { subject: 'S', detail: 'D' } as any);
    } catch (e: any) {
      expect(e).not.toBeInstanceOf(ForbiddenException);
    }
  });

  // ── item 4: another school refused ──

  it('(item 4) a principal from ANOTHER school cannot confirmClose/reopen/resolve (client-scoped loadOwn → 404)', async () => {
    const otherSchoolPrincipal = { sub: 'u-other', role: 'school_admin', vendor: null, client: 'c-OTHER' };
    const svc = new ComplaintsService(mockPool(null)); // loadOwn returns NO row for a c-OTHER caller
    await expect(svc.confirmClose(otherSchoolPrincipal, id, { note: 'x' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'COMPLAINT_NOT_FOUND' } });
    await expect(svc.reopen(otherSchoolPrincipal, id, { reason: 'x' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'COMPLAINT_NOT_FOUND' } });
    await expect(svc.resolve(otherSchoolPrincipal, id, { note: 'x' } as any))
      .rejects.toMatchObject({ status: 404, response: { code: 'COMPLAINT_NOT_FOUND' } });
  });
});
