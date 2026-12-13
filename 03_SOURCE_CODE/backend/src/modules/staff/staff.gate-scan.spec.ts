import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StaffService } from './staff.service';

/**
 * TASK-1 staff gate-scan write-guard spec (owner permission spec, 2026-12-14).
 *
 * `POST /staff/gate-scan` was gated ONLY by @RequireScope('client') — so a
 * Student / Parent / Teacher / Coordinator / Driver could perform a gate scan.
 * Now only staff + school authorities (+ super_admin) may scan.
 */
describe('StaffService gate-scan write-guard (TASK-1)', () => {
  const pool = { query: jest.fn(async () => ({ rows: [], rowCount: 0 })), connect: jest.fn() } as any;

  const forbidden = [
    { sub: 'u-s', role: 'student', vendor: null, client: 'c1' },
    { sub: 'u-par', role: 'parent', vendor: null, client: 'c1' },
    { sub: 'u-t', role: 'teacher', vendor: null, client: 'c1' },
    { sub: 'u-co', role: 'school_coordinator', vendor: null, client: 'c1' },
    { sub: 'u-drv', role: 'driver', vendor: null, client: 'c1' },
  ];
  const allowed = [
    { sub: 'u-st', role: 'staff', vendor: null, client: 'c1' },
    { sub: 'u-p', role: 'school_admin', vendor: null, client: 'c1' },
    { sub: 'u-sp', role: 'super_principal', vendor: null, client: 'c1' },
    { sub: 'u-o', role: 'super_admin', vendor: null, client: 'c1' },
  ];
  const dto = { student_id: 'stu-1', direction: 'in' } as any;

  it('Student/Parent/Teacher/Coordinator/Driver are 403 NOT_AUTHORISED', async () => {
    const svc = new StaffService(pool);
    for (const u of forbidden) {
      await expect(svc.gateScan(u, dto)).rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    }
  });

  it('Staff / Principal / Super Principal / Owner pass the gate', async () => {
    const svc = new StaffService(pool);
    for (const u of allowed) {
      try {
        await svc.gateScan(u, dto);
      } catch (e: any) {
        // Gate passed → a later stage may 404 (no client row) but never 403 NOT_AUTHORISED.
        expect(e).not.toBeInstanceOf(ForbiddenException);
        expect((e as any)?.response?.code).not.toBe('NOT_AUTHORISED');
      }
    }
  });
});
