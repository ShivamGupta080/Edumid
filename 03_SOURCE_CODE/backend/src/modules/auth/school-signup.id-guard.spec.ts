import { NotFoundException } from '@nestjs/common';
import { AuthService } from './auth.service';

/**
 * School-signup malformed-`:id` guards (D-51).
 *
 * `AuthService.approveSchoolSignupRequest` / `rejectSchoolSignupRequest` passed the
 * RAW path `:id` into `WHERE id = $1` on `school_signup_requests`, whose `id` column
 * is uuid → any non-UUID segment raised pg `22P02 invalid input syntax for type uuid`
 * → unhandled → HTTP 500 (same class as D-08/D-10/D-27/D-29/D-48/D-49/D-50).
 *
 * Convention (edumid-m1-backend pitfall 38 + edumid-backend-e2e): garbage → 404 with
 * the module's own code (`SIGNUP_NOT_FOUND`), NEVER 500. The guard fires BEFORE the
 * FOR UPDATE transaction opens (approve) / before the UPDATE runs (reject). The
 * vendor-only 403 is enforced in the CONTROLLER (`vendorOf`) before the service is
 * reached, so an unauthorised caller is 403 whatever the id (no id-oracle).
 * Valid-format unknown UUIDs still reach pg (no over-block).
 */
describe('AuthService school-signup malformed-id guards (D-51)', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const clientCalls: { sql: string; params: any[] }[] = [];
    const run = (bucket: { sql: string; params: any[] }[]) => async (sql: string, params: any[] = []) => {
      bucket.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ? r.rows.length : 0) };
      }
      return { rows: [], rowCount: 0 };
    };
    const query = jest.fn(run(calls));
    const clientQuery = jest.fn(run(clientCalls));
    const release = jest.fn();
    const connect = jest.fn(async () => ({ query: clientQuery, release }));
    return { query, calls, connect, clientCalls, clientQuery, release };
  }

  const build = (pool: any) =>
    new AuthService(pool, null as any, null as any, null as any, null as any);

  const codeOf = async (p: Promise<unknown>): Promise<string> => {
    try {
      await p;
      return 'NO_THROW';
    } catch (e: any) {
      return e?.response?.code ?? '';
    }
  };

  const VALID = '00000000-0000-0000-0000-000000000001';
  const VENDOR = '00000000-0000-0000-0000-0000000000aa';
  const APPROVER = '00000000-0000-0000-0000-0000000000bb';

  // ── approve ───────────────────────────────────────────────────────────────
  it('approve garbage :id → NotFound SIGNUP_NOT_FOUND and NEVER opens the transaction', async () => {
    const pool = mockPool();
    const svc = build(pool);
    await expect(
      svc.approveSchoolSignupRequest(APPROVER, VENDOR, 'not-a-uuid'),
    ).rejects.toThrow(NotFoundException);
    const code = await codeOf(svc.approveSchoolSignupRequest(APPROVER, VENDOR, 'not-a-uuid'));
    // The real signal FIRST: no connection was taken and no query ran (the 22P02 path).
    expect(pool.connect).not.toHaveBeenCalled();
    expect(pool.clientQuery).not.toHaveBeenCalled();
    expect(pool.query).not.toHaveBeenCalled();
    expect(code).toBe('SIGNUP_NOT_FOUND');
  });

  it('approve SQL-injection-shaped :id → NotFound SIGNUP_NOT_FOUND, no query', async () => {
    const pool = mockPool();
    const svc = build(pool);
    const code = await codeOf(svc.approveSchoolSignupRequest(APPROVER, VENDOR, "1' OR '1'='1"));
    expect(pool.connect).not.toHaveBeenCalled();
    expect(code).toBe('SIGNUP_NOT_FOUND');
  });

  it('approve valid-format UNKNOWN uuid still reaches pg (no over-block) → 404', async () => {
    const pool = mockPool(); // every query returns 0 rows = no pending request
    const svc = build(pool);
    expect(await codeOf(svc.approveSchoolSignupRequest(APPROVER, VENDOR, VALID))).toBe(
      'SIGNUP_NOT_FOUND',
    );
    expect(pool.connect).toHaveBeenCalledTimes(1);
    expect(pool.clientQuery).toHaveBeenCalled();
    expect(pool.release).toHaveBeenCalled();
  });

  it('approve valid pending request still provisions (guard does not block real work)', async () => {
    const pool = mockPool([
      (sql) =>
        sql.includes('FROM school_signup_requests')
          ? {
              rows: [
                {
                  id: VALID,
                  school_code: 'SS2-RUN160',
                  school_name: 'Guard Test School',
                  owner_vendor_id: VENDOR,
                  intended_role: 'school_admin',
                  email: 'guard-run160@demo.edumid',
                  phone: '9000000160',
                  password_hash: 'x',
                  admin_name: 'Guard Admin',
                },
              ],
              rowCount: 1,
            }
          : undefined,
      (sql) => (sql.includes('INSERT INTO clients') ? { rows: [{ id: 'client-new' }], rowCount: 1 } : undefined),
      (sql) => (sql.includes('FROM roles') ? { rows: [{ id: 'role-sa' }], rowCount: 1 } : undefined),
      (sql) => (sql.includes('INSERT INTO users') ? { rows: [{ id: 'user-new' }], rowCount: 1 } : undefined),
      (sql) => (sql.includes('INSERT INTO user_roles') ? { rows: [], rowCount: 1 } : undefined),
      (sql) => (sql.includes('UPDATE school_signup_requests') ? { rows: [], rowCount: 1 } : undefined),
    ]);
    const svc = build(pool);
    const out = await svc.approveSchoolSignupRequest(APPROVER, VENDOR, VALID);
    expect(out).toEqual({
      requestId: VALID,
      status: 'approved',
      schoolId: 'client-new',
      userId: 'user-new',
    });
    expect(pool.connect).toHaveBeenCalledTimes(1);
  });

  // ── reject ────────────────────────────────────────────────────────────────
  it('reject garbage :id → NotFound SIGNUP_NOT_FOUND and NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = build(pool);
    await expect(
      svc.rejectSchoolSignupRequest(VENDOR, 'not-a-uuid', 'reason'),
    ).rejects.toThrow(NotFoundException);
    const code = await codeOf(svc.rejectSchoolSignupRequest(VENDOR, 'not-a-uuid', 'reason'));
    expect(pool.query).not.toHaveBeenCalled();
    expect(code).toBe('SIGNUP_NOT_FOUND');
  });

  it('reject valid-format UNKNOWN uuid still reaches pg (no over-block) → 404', async () => {
    const pool = mockPool(); // UPDATE returns 0 rows
    const svc = build(pool);
    expect(await codeOf(svc.rejectSchoolSignupRequest(VENDOR, VALID, 'reason'))).toBe(
      'SIGNUP_NOT_FOUND',
    );
    expect(pool.query).toHaveBeenCalled();
  });
});
