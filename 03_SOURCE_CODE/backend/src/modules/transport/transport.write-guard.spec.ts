import { ForbiddenException } from '@nestjs/common';
import { TransportService } from './transport.service';

/**
 * TASK-1 transport write-guard specs (owner permission spec, 2026-12-14).
 *
 * `POST transport/locations` (report), `PATCH transport/drivers/:id` (bindDriver)
 * and `POST transport/students/:id/assign` (assignStudent) were gated ONLY by
 * @RequireScope('client') — any client-scoped role (Student/Parent/Teacher/
 * Coordinator/Staff) could manage transport. Now:
 *  - report        → driver + school authority (+ super_admin)
 *  - bind/assign   → school authority only (+ super_admin)
 */
describe('TransportService write-guards (TASK-1)', () => {
  const pool = {
    query: jest.fn(async (sql: string) => {
      // C75 kill switch read — return the switch ON so the gate test exercises
      // the ROLE gate (not the live-location disable).
      if (sql.includes("WHERE scope='platform'")) return { rows: [{ value: { enabled: true } }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    }),
    connect: jest.fn(),
  } as any;
  const c1 = '11111111-1111-4111-8111-111111111111';

  const admin = { sub: 'u-p', role: 'school_admin', vendor: null, client: c1 };
  const driver = { sub: 'u-d', role: 'driver', vendor: null, client: c1 };
  const superadmin = { sub: 'u-o', role: 'super_admin', vendor: null, client: c1 };
  const forbidden = [
    { sub: 'u-s', role: 'student', vendor: null, client: c1 },
    { sub: 'u-par', role: 'parent', vendor: null, client: c1 },
    { sub: 'u-t', role: 'teacher', vendor: null, client: c1 },
    { sub: 'u-co', role: 'school_coordinator', vendor: null, client: c1 },
    { sub: 'u-st', role: 'staff', vendor: null, client: c1 },
  ];

  it('report — Student/Parent/Teacher/Coordinator/Staff are 403', async () => {
    const svc = new TransportService(pool);
    for (const u of forbidden) {
      await expect(svc.report(u, { lat: 1, lng: 2 } as any)).rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    }
  });

  it('report — driver / Principal / Owner pass the gate', async () => {
    const svc = new TransportService(pool);
    for (const u of [driver, admin, superadmin]) {
      try { await svc.report(u, { lat: 1, lng: 2 } as any); }
      catch (e: any) { expect(e).not.toBeInstanceOf(ForbiddenException); expect((e as any)?.response?.code).not.toBe('NOT_AUTHORISED'); }
    }
  });

  it('bindDriver — Student/Parent/Teacher/Coordinator/Staff/Driver are 403', async () => {
    const svc = new TransportService(pool);
    for (const u of [...forbidden, driver]) {
      await expect(svc.bindDriver(u, 'drv-1', {} as any)).rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    }
  });

  it('bindDriver — Principal / Owner pass the gate', async () => {
    const svc = new TransportService(pool);
    for (const u of [admin, superadmin]) {
      try { await svc.bindDriver(u, 'drv-1', {} as any); }
      catch (e: any) { expect(e).not.toBeInstanceOf(ForbiddenException); expect((e as any)?.response?.code).not.toBe('NOT_AUTHORISED'); }
    }
  });

  it('assignStudent — Student/Parent/Teacher/Coordinator/Staff/Driver are 403', async () => {
    const svc = new TransportService(pool);
    for (const u of [...forbidden, driver]) {
      await expect(svc.assignStudent(u, 'stu-1', {} as any)).rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    }
  });

  it('assignStudent — Principal / Owner pass the gate', async () => {
    const svc = new TransportService(pool);
    for (const u of [admin, superadmin]) {
      try { await svc.assignStudent(u, 'stu-1', {} as any); }
      catch (e: any) { expect(e).not.toBeInstanceOf(ForbiddenException); expect((e as any)?.response?.code).not.toBe('NOT_AUTHORISED'); }
    }
  });

  /**
   * D-80: the two SCHOOL-WIDE READS (driver registry + GPS map) were scope-only.
   * The gate must run BEFORE any query (no id/existence oracle) and BEFORE the
   * C75 kill switch (a forbidden caller must not learn the GPS feature state).
   */
  describe('D-80 — school-wide READ gates', () => {
    const vp = { sub: 'u-vp', role: 'vice_principal', vendor: null, client: c1 };

    it('drivers — Student/Parent/Teacher/Coordinator/Staff/Driver are 403 with ZERO queries', async () => {
      const svc = new TransportService(pool);
      for (const u of [...forbidden, driver]) {
        pool.query.mockClear();
        await expect(svc.drivers(u as any)).rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
        expect(pool.query).not.toHaveBeenCalled();
      }
    });

    it('locations — Student/Parent/Teacher/Coordinator/Staff/Driver are 403 with ZERO queries', async () => {
      const svc = new TransportService(pool);
      for (const u of [...forbidden, driver]) {
        pool.query.mockClear();
        await expect(svc.locations(u as any)).rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
        expect(pool.query).not.toHaveBeenCalled();
      }
    });

    it('drivers/locations — Principal, Vice Principal, Owner pass the gate', async () => {
      const svc = new TransportService(pool);
      for (const u of [admin, vp, superadmin]) {
        for (const call of [
          () => svc.drivers(u as any),
          () => svc.locations(u as any),
        ]) {
          try { await call(); }
          catch (e: any) { expect(e).not.toBeInstanceOf(ForbiddenException); expect((e as any)?.response?.code).not.toBe('NOT_AUTHORISED'); }
        }
      }
    });
  });
});
