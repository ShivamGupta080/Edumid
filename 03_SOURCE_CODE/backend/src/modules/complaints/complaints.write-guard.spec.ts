import { ForbiddenException } from '@nestjs/common';
import { ComplaintsService } from './complaints.service';

/**
 * TASK-1 complaint-handling write-guard specs (owner permission spec, 2026-12-14).
 *
 * Previously `assign` / `progress` / `resolve` / `confirmClose` / `reopen` were
 * gated ONLY by @RequireScope('client') + tenant isolation — so ANY client-scoped
 * role (Student / Parent / Staff / Teacher) could handle a complaint. Now a
 * school management / coordinator role gate (assertComplaintManager) blocks
 * them; Student/Parent/Staff/Teacher may only RAISE and VIEW their own.
 */
describe('ComplaintsService write-guards (TASK-1)', () => {
  const pool = { query: jest.fn(async () => ({ rows: [], rowCount: 0 })), connect: jest.fn() } as any;

  const principal = { sub: 'u-p', role: 'school_admin', vendor: null, client: 'c1' };
  const coordinator = { sub: 'u-co', role: 'school_coordinator', vendor: null, client: 'c1' };
  const owner = { sub: 'u-o', role: 'super_admin', vendor: null, client: 'c1' };
  const forbidden = [
    { sub: 'u-s', role: 'student', vendor: null, client: 'c1' },
    { sub: 'u-par', role: 'parent', vendor: null, client: 'c1' },
    { sub: 'u-st', role: 'staff', vendor: null, client: 'c1' },
    { sub: 'u-t', role: 'teacher', vendor: null, client: 'c1' },
  ];
  const id = '11111111-1111-4111-8111-111111111111';

  const cases: [string, (svc: ComplaintsService, u: any) => Promise<any>][] = [
    ['assign', (s, u) => s.assign(u, id, { vendorId: 'v1' } as any)],
    ['progress', (s, u) => s.progress(u, id, { note: 'x' } as any)],
    ['resolve', (s, u) => s.resolve(u, id, { note: 'x' } as any)],
    ['confirmClose', (s, u) => s.confirmClose(u, id, {} as any)],
    ['reopen', (s, u) => s.reopen(u, id, { reason: 'x' } as any)],
  ];

  it.each(cases)('%s — Student/Parent/Staff/Teacher are 403 NOT_AUTHORISED', async (_name, fn) => {
    const svc = new ComplaintsService(pool);
    for (const u of forbidden) {
      await expect(fn(svc, u)).rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    }
  });

  it.each(cases)('%s — Principal / Coordinator / Owner pass the gate', async (_name, fn) => {
    const svc = new ComplaintsService(pool);
    for (const u of [principal, coordinator, owner]) {
      try {
        await fn(svc, u);
      } catch (e: any) {
        expect(e).not.toBeInstanceOf(ForbiddenException);
      }
    }
  });

  it('raise is still open to a student/parent (own request) — not gated by the handler gate', async () => {
    const svc = new ComplaintsService(pool);
    try {
      await svc.raise(forbidden[0], { subject: 'S', description: 'D' } as any);
    } catch (e: any) {
      expect(e).not.toBeInstanceOf(ForbiddenException);
    }
  });
});
