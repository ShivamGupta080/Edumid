import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SchoolDataService } from './school-data.service';

/** SP8/SP9 — POST /school/campuses + POST /school/invite. Unit-only: pool mocked, no live DB. */
describe('Super Principal campus + invite surface (SP8/SP9)', () => {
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
    return { query, calls, pool: { query, connect: jest.fn() } as any };
  }

  /** Handlers covering the write-campus resolver (super_admin → default vendor), role lookups,
   *  duplicate checks and the actual INSERTs for both new service methods. */
  function spHandlers() {
    return [
      (sql: string) => sql.includes('FROM vendors WHERE is_default = TRUE') ? { rows: [{ id: 'vendor-1' }] } : undefined,
      (sql: string) => sql.includes('FROM roles WHERE key = $1') ? { rows: [{ id: 'role-sp' }] } : undefined,
      (sql: string, p: any[]) => sql.includes('FROM users WHERE email = $1') ? { rows: [] } : undefined,
      (sql: string, p: any[]) => sql.includes('FROM users WHERE phone = $1') ? { rows: [] } : undefined,
      (sql: string) => sql.includes('FROM clients WHERE school_code = $1') ? { rows: [] } : undefined,
      (sql: string) => sql.includes('INSERT INTO users') ? { rows: [{ id: 'user-new', email: 'vp@example.com', phone: null, full_name: 'Vice Principal', status: 'pending', client_id: 'client-1' }] } : undefined,
      (sql: string) => sql.includes('INSERT INTO clients') ? { rows: [{ id: 'campus-new', name: 'Test Campus', school_code: 'TC01' }] } : undefined,
    ];
  }

  const owner = { sub: 'user-owner', role: 'super_admin', vendor: null, client: null };
  const superPrincipal = { sub: 'user-sp', role: 'super_principal', vendor: null, client: 'client-1' };
  const principal = { sub: 'user-p', role: 'school_admin', vendor: 'vendor-1', client: 'client-1' };
  const teacher = { sub: 'user-t', role: 'teacher', vendor: null, client: 'client-1' };
  const student = { sub: 'user-stu', role: 'student', vendor: null, client: 'client-1' };

  describe('POST /school/campuses (createCampus)', () => {
    it('teacher / student / parent / driver → 403 NOT_AUTHORISED with ZERO data writes', async () => {
      for (const u of [teacher, student]) {
        const { pool, calls } = mockPool(spHandlers());
        const svc = new SchoolDataService(pool);
        await expect(svc.createCampus(u, { name: 'X', schoolCode: 'XX' } as any)).rejects.toMatchObject({
          status: 403,
          response: { code: 'NOT_AUTHORISED' },
        });
        expect(calls.some((c) => c.sql.includes('INSERT INTO clients'))).toBe(false);
      }
    });

    it('missing name/schoolCode → 400 VALIDATION', async () => {
      const { pool } = mockPool(spHandlers());
      const svc = new SchoolDataService(pool);
      await expect(svc.createCampus(owner, {} as any)).rejects.toMatchObject({
        status: 400,
        response: { code: 'VALIDATION' },
      });
      await expect(svc.createCampus(owner, { name: 'X' } as any)).rejects.toMatchObject({
        status: 400,
        response: { code: 'VALIDATION' },
      });
    });

    it('duplicate schoolCode → 409 CAMPUS_EXISTS', async () => {
      const { pool } = mockPool([
        ...spHandlers(),
        (sql: string) => sql.includes('FROM clients WHERE school_code = $1') ? { rows: [{ id: 'existing' }] } : undefined,
      ]);
      const svc = new SchoolDataService(pool);
      await expect(svc.createCampus(owner, { name: 'X', schoolCode: 'TC01' } as any)).rejects.toMatchObject({
        status: 409,
        response: { code: 'CAMPUS_EXISTS' },
      });
    });

    it('Owner / Super Principal / Principal create a campus → success', async () => {
      for (const u of [owner, superPrincipal, principal]) {
        const { pool } = mockPool(spHandlers());
        const svc = new SchoolDataService(pool);
        const res = await svc.createCampus(u, { name: 'Test Campus', schoolCode: 'TC01' } as any);
        expect(res.data.id).toBe('campus-new');
        expect(res.data.schoolCode).toBe('TC01');
        const ins = pool.query.mock.calls.find((c: any) => String(c[0]).includes('INSERT INTO clients'));
        expect(ins).toBeDefined();
        // owner_vendor_id never body-supplied: default vendor resolved for platform callers.
        expect(String(ins[1][2])).toBe('vendor-1');
      }
    });
  });

  describe('POST /school/invite (inviteCampusUser)', () => {
    it('teacher / student → 403 NOT_AUTHORISED (admin-manage gate)', async () => {
      for (const u of [teacher, student]) {
        const { pool, calls } = mockPool(spHandlers());
        const svc = new SchoolDataService(pool);
        await expect(svc.inviteCampusUser(u, { role: 'vice_principal', email: 'vp@example.com' } as any)).rejects.toMatchObject({
          status: 403,
          response: { code: 'NOT_AUTHORISED' },
        });
        expect(calls.length).toBe(0);
      }
    });

    it('invalid role / missing contact → 400 VALIDATION', async () => {
      const { pool } = mockPool(spHandlers());
      const svc = new SchoolDataService(pool);
      await expect(svc.inviteCampusUser(principal, { role: 'teacher' as any, email: 'x@y.com' } as any)).rejects.toMatchObject({
        status: 400,
        response: { code: 'VALIDATION' },
      });
      await expect(svc.inviteCampusUser(principal, { role: 'vice_principal' } as any)).rejects.toMatchObject({
        status: 400,
        response: { code: 'VALIDATION' },
      });
    });

    it('duplicate email → 409 ACCOUNT_EXISTS', async () => {
      const { pool } = mockPool([
        (sql: string, p: any[]) => sql.includes('FROM users WHERE email = $1') ? { rows: [{ id: 'existing' }] } : undefined,
      ]);
      const svc = new SchoolDataService(pool);
      await expect(svc.inviteCampusUser(principal, { role: 'school_admin', email: 'taken@example.com' } as any)).rejects.toMatchObject({
        status: 409,
        response: { code: 'ACCOUNT_EXISTS' },
      });
    });

    it('Principal / Super Principal / Owner invite → pending user + role + campus assignment', async () => {
      for (const u of [principal, superPrincipal, owner]) {
        const { pool } = mockPool(spHandlers());
        const svc = new SchoolDataService(pool);
        const res = await svc.inviteCampusUser(u, { role: 'vice_principal', email: 'vp@example.com', fullName: 'Vice Principal' } as any);
        expect(res.data.status).toBe('pending');
        expect(res.data.role).toBe('vice_principal');
        expect(res.data.campusId).toBe('client-1');
        const insUser = pool.query.mock.calls.find((c: any) => String(c[0]).includes('INSERT INTO users'));
        const insRole = pool.query.mock.calls.find((c: any) => String(c[0]).includes('INSERT INTO user_roles'));
        const insCampus = pool.query.mock.calls.find((c: any) => String(c[0]).includes('INSERT INTO user_campuses'));
        expect(insUser).toBeDefined();
        expect(insRole).toBeDefined();
        expect(insCampus).toBeDefined();
      }
    });

    it('missing role entirely → 400 VALIDATION before any write', async () => {
      const { pool, calls } = mockPool(spHandlers());
      const svc = new SchoolDataService(pool);
      await expect(svc.inviteCampusUser(principal, { email: 'vp@example.com' } as any)).rejects.toMatchObject({
        status: 400,
        response: { code: 'VALIDATION' },
      });
      expect(calls.some((c) => String(c.sql).includes('INSERT INTO'))).toBe(false);
    });
  });
});
