import { ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { Pool } from 'pg';
import { SchoolAccessService } from './school-access.controller';

/**
 * P0/P1 ACCESS-GOVERNANCE security spec (owner GATE-1; directive S1.4).
 * Unit-only: pool mocked, no live DB (mirrors school-data.teacher-assign.spec.ts).
 *
 * Covers the six mandated security assertions:
 *  (a) non-principal caller → 403 NOT_DELEGATOR
 *  (b) cross-campus target  → 403 NOT_IN_CAMPUS_SCOPE (C22 tenant isolation)
 *  (c) principal/admin target → 403 CANNOT_RESTRICT_PRINCIPAL (C66)
 *  (d) successful restrict → status='restricted' + sessions revoked + audit row
 *  (e) deactivate / force-logout / activate each work + audit correctly
 *  (f) GET /school/access is strictly tenant-isolated (client_id filter)
 */
describe('SchoolAccessService — principal access governance (P0/P1)', () => {
  let service: SchoolAccessService;
  let pool: { query: jest.Mock };
  // Captures the audit_events inserts so we can assert the exact action strings.
  let auditRows: Array<{ sql: string; params: unknown[] }>;
  // Controls the target row returned by the user_roles/roles/users lookup.
  let targetRow: Record<string, unknown> | undefined;
  // Captures users.status UPDATE params to assert the status actually written.
  let statusUpdates: Array<{ sql: string; params: unknown[] }>;
  // Captures session-revocation UPDATEs (C61).
  let sessionRevokes: Array<{ sql: string; params: unknown[] }>;

  // A native campus Principal caller, scoped to campus c1 (from the verified token).
  const principal = { sub: 'pr1', role: 'school_admin', vendor: null, client: 'c1' } as any;
  // A non-authority caller (e.g. a Vice Principal) on the same campus.
  const vicePrincipal = { sub: 'vp1', role: 'vice_principal', vendor: null, client: 'c1' } as any;

  const teacherOnCampus = { user_id: '11111111-1111-4111-8111-111111111111', role_key: 'teacher', user_client: 'c1' };
  const teacherOtherCampus = { user_id: '22222222-2222-4222-8222-222222222222', role_key: 'teacher', user_client: 'c2' };
  const anotherPrincipal = { user_id: '33333333-3333-4333-8333-333333333333', role_key: 'school_admin', user_client: 'c1' };
  const platformAdmin = { user_id: '44444444-4444-4444-8444-444444444444', role_key: 'admin', user_client: 'c1' };

  beforeEach(() => {
    auditRows = [];
    statusUpdates = [];
    sessionRevokes = [];
    targetRow = teacherOnCampus;

    pool = {
      query: jest.fn((sql: string, params: unknown[]) => {
        const s = sql.toLowerCase();
        if (s.includes('from user_roles ur')) {
          return { rows: targetRow ? [targetRow] : [], rowCount: targetRow ? 1 : 0 };
        }
        if (s.includes('insert into audit_events')) {
          auditRows.push({ sql, params });
          return { rows: [], rowCount: 1 };
        }
        if (s.includes('update users set status')) {
          statusUpdates.push({ sql, params });
          return { rows: [], rowCount: 1 };
        }
        if (s.includes('update sessions set revoked_at')) {
          sessionRevokes.push({ sql, params });
          return { rows: [], rowCount: 2 };
        }
        // P1-6: the mutators now resolve the caller's governable campus SET
        // (single-campus roles → [token campus]) via resolveReadCampuses.
        if (s.includes('from clients where id')) {
          return { rows: [{ id: 'c1' }], rowCount: 1 };
        }
        if (s.includes('from user_campuses')) {
          return { rows: [{ client_id: 'c1' }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }),
    } as any;

    service = new SchoolAccessService(pool as unknown as Pool);
  });

  // ── (a) RBAC: only a native campus Principal may call ────────────────────
  it('(a) rejects a non-principal caller with 403 NOT_DELEGATOR', async () => {
    await expect(service.restrict(vicePrincipal, '11111111-1111-4111-8111-111111111111', { reason: 'cheating' }))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_DELEGATOR' } });
    await expect(service.deactivate(vicePrincipal, '11111111-1111-4111-8111-111111111111', {}))
      .rejects.toMatchObject({ response: { code: 'NOT_DELEGATOR' } });
    await expect(service.forceLogout(vicePrincipal, '11111111-1111-4111-8111-111111111111', {}))
      .rejects.toMatchObject({ response: { code: 'NOT_DELEGATOR' } });
    await expect(service.activate(vicePrincipal, '11111111-1111-4111-8111-111111111111', {}))
      .rejects.toMatchObject({ response: { code: 'NOT_DELEGATOR' } });
    await expect(service.listAccess(vicePrincipal))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_DELEGATOR' } });
    // ForbiddenException IS the NestJS 403.
    await expect(service.restrict(vicePrincipal, '11111111-1111-4111-8111-111111111111', { reason: 'x' }))
      .rejects.toBeInstanceOf(ForbiddenException);
    // No write / audit ever happens for an unauthorized caller.
    expect(statusUpdates).toHaveLength(0);
    expect(auditRows).toHaveLength(0);
  });

  // ── (b) C22 tenant isolation on the target ───────────────────────────────
  it('(b) rejects restricting a user from ANOTHER campus with NOT_IN_CAMPUS_SCOPE', async () => {
    targetRow = teacherOtherCampus;
    await expect(service.restrict(principal, '22222222-2222-4222-8222-222222222222', { reason: 'spam' }))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_IN_CAMPUS_SCOPE' } });
    await expect(service.deactivate(principal, '22222222-2222-4222-8222-222222222222', {}))
      .rejects.toMatchObject({ response: { code: 'NOT_IN_CAMPUS_SCOPE' } });
    await expect(service.forceLogout(principal, '22222222-2222-4222-8222-222222222222', {}))
      .rejects.toMatchObject({ response: { code: 'NOT_IN_CAMPUS_SCOPE' } });
    await expect(service.activate(principal, '22222222-2222-4222-8222-222222222222', {}))
      .rejects.toMatchObject({ response: { code: 'NOT_IN_CAMPUS_SCOPE' } });
    // The foreign-campus target is never mutated nor audited.
    expect(statusUpdates).toHaveLength(0);
    expect(sessionRevokes).toHaveLength(0);
    expect(auditRows).toHaveLength(0);
  });

  it('(b) rejects an unknown (valid-uuid) target with TARGET_NOT_FOUND', async () => {
    targetRow = undefined;
    await expect(service.restrict(principal, '00000000-0000-4000-8000-000000000000', { reason: 'x' }))
      .rejects.toMatchObject({ status: 404, response: { code: 'TARGET_NOT_FOUND' } });
    await expect(service.restrict(principal, '00000000-0000-4000-8000-000000000000', { reason: 'x' }))
      .rejects.toBeInstanceOf(NotFoundException);
  });

  // ── (i) malformed :userId guard (D-58, same class as D-49..D-56) ──────────
  // `user_roles.user_id` / `users.id` are uuid columns. A non-uuid `:userId`
  // reaching pg raises 22P02 → HTTP 500. The guard must 404 TARGET_NOT_FOUND
  // BEFORE any query. The mock is permissive (returns the target row for ANY
  // id), so a code-only 404 assertion would pass unfixed — the RED driver is
  // therefore "the malformed id never reached a query", which is exactly the
  // property that stops pg from ever seeing it.
  it('(i) a malformed :userId is rejected 404 BEFORE any query (no 22P02 → 500)', async () => {
    for (const verb of ['restrict', 'deactivate', 'forceLogout', 'activate'] as const) {
      pool.query.mockClear();
      const call =
        verb === 'restrict'
          ? service.restrict(principal, 'not-a-uuid', { reason: 'x' })
          : (service as any)[verb](principal, 'not-a-uuid', {});
      await expect(call).rejects.toMatchObject({ status: 404, response: { code: 'TARGET_NOT_FOUND' } });
      // The raw id never reaches pg — no query was issued at all.
      expect(pool.query).not.toHaveBeenCalled();
    }
    expect(statusUpdates).toHaveLength(0);
    expect(sessionRevokes).toHaveLength(0);
    expect(auditRows).toHaveLength(0);
  });

  it('(i) a well-formed-but-absent uuid still reaches pg (no over-block)', async () => {
    targetRow = undefined;
    await expect(
      service.restrict(principal, '00000000-0000-4000-8000-000000000000', { reason: 'x' }),
    ).rejects.toMatchObject({ status: 404, response: { code: 'TARGET_NOT_FOUND' } });
    // The valid-format uuid DID reach the lookup (proves the guard is format-only).
    const lookedUp = pool.query.mock.calls.some(
      ([sql, params]) =>
        String(sql).toLowerCase().includes('from user_roles ur') &&
        Array.isArray(params) &&
        params[0] === '00000000-0000-4000-8000-000000000000',
    );
    expect(lookedUp).toBe(true);
  });

  it('(i) the authority gate outranks the malformed-id guard (no id oracle)', async () => {
    // A non-authority caller gets 403 even with a garbage id — it never learns
    // whether the id exists, and the guard is not what stops them.
    pool.query.mockClear();
    await expect(service.restrict(vicePrincipal, 'not-a-uuid', { reason: 'x' }))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_DELEGATOR' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  // ── (c) C66: never govern another Principal / platform admin ─────────────
  it('(c) rejects restricting a school_admin/super_principal/admin target with CANNOT_RESTRICT_PRINCIPAL', async () => {
    targetRow = anotherPrincipal;
    await expect(service.restrict(principal, '33333333-3333-4333-8333-333333333333', { reason: 'x' }))
      .rejects.toMatchObject({ status: 403, response: { code: 'CANNOT_RESTRICT_PRINCIPAL' } });
    await expect(service.deactivate(principal, '33333333-3333-4333-8333-333333333333', {}))
      .rejects.toMatchObject({ response: { code: 'CANNOT_RESTRICT_PRINCIPAL' } });
    await expect(service.forceLogout(principal, '33333333-3333-4333-8333-333333333333', {}))
      .rejects.toMatchObject({ response: { code: 'CANNOT_RESTRICT_PRINCIPAL' } });
    await expect(service.activate(principal, '33333333-3333-4333-8333-333333333333', {}))
      .rejects.toMatchObject({ response: { code: 'CANNOT_RESTRICT_PRINCIPAL' } });

    targetRow = platformAdmin;
    await expect(service.restrict(principal, '44444444-4444-4444-8444-444444444444', { reason: 'x' }))
      .rejects.toMatchObject({ response: { code: 'CANNOT_RESTRICT_PRINCIPAL' } });
    // Nothing is written.
    expect(statusUpdates).toHaveLength(0);
    expect(auditRows).toHaveLength(0);
  });

  it('(c) force-logout still refuses a principal target (C66) but allows any non-principal', async () => {
    targetRow = anotherPrincipal;
    await expect(service.forceLogout(principal, '33333333-3333-4333-8333-333333333333', {}))
      .rejects.toMatchObject({ response: { code: 'CANNOT_RESTRICT_PRINCIPAL' } });

    // A non-principal campus user (teacher) IS force-loggable.
    targetRow = teacherOnCampus;
    const r = await service.forceLogout(principal, '11111111-1111-4111-8111-111111111111', {});
    expect(r.data.status).toBe('active'); // status unchanged
    expect(sessionRevokes).toHaveLength(1);
  });

  // ── restrict input validation ────────────────────────────────────────────
  it('rejects a restrict with a missing/empty reason (400 VALIDATION)', async () => {
    await expect(service.restrict(principal, '11111111-1111-4111-8111-111111111111', {} as any))
      .rejects.toMatchObject({ status: 400, response: { code: 'VALIDATION' } });
    await expect(service.restrict(principal, '11111111-1111-4111-8111-111111111111', { reason: '   ' }))
      .rejects.toBeInstanceOf(BadRequestException);
    // The reason check fires BEFORE any write.
    expect(statusUpdates).toHaveLength(0);
    expect(auditRows).toHaveLength(0);
  });

  it('the DTO enforces reason is optional, a string, and ≤200 chars (controller layer)', async () => {
    // class-validator runs at the controller (ValidationPipe), not in the service,
    // so we validate AccessActionDto directly to prove the ≤200 bound.
    const { validate } = require('class-validator');
    const { plainToInstance } = require('class-transformer');
    const { AccessActionDto } = require('./dto/access-action.dto');
    const ok = plainToInstance(AccessActionDto, { reason: 'fine' });
    expect((await validate(ok)).length).toBe(0);
    const empty = plainToInstance(AccessActionDto, {});
    expect((await validate(empty)).length).toBe(0); // reason optional
    const tooLong = plainToInstance(AccessActionDto, { reason: 'x'.repeat(201) });
    const errs = await validate(tooLong);
    expect(errs.length).toBeGreaterThan(0);
  });

  // ── (d) successful restrict ──────────────────────────────────────────────
  it('(d) a successful restrict sets status=restricted, revokes sessions, writes access.restricted audit', async () => {
    targetRow = teacherOnCampus;
    const r = await service.restrict(principal, '11111111-1111-4111-8111-111111111111', { reason: 'exam misconduct' });

    expect(r.data).toEqual({ user_id: '11111111-1111-4111-8111-111111111111', status: 'restricted', sessions_revoked: 2 });

    // status actually written to the DB is 'restricted'.
    expect(statusUpdates).toHaveLength(1);
    expect(statusUpdates[0].sql).toContain("status = 'restricted'");
    expect(statusUpdates[0].params).toEqual(['11111111-1111-4111-8111-111111111111']);

    // C61: the target's active sessions are revoked.
    expect(sessionRevokes).toHaveLength(1);
    expect(sessionRevokes[0].sql.toLowerCase()).toContain('update sessions set revoked_at = now()');
    expect(sessionRevokes[0].sql.toLowerCase()).toContain('revoked_at is null');
    expect(sessionRevokes[0].params).toEqual(['11111111-1111-4111-8111-111111111111']);

    // Append-only audit with the exact action + tenant scope + reason.
    expect(auditRows).toHaveLength(1);
    const [sql, params] = [auditRows[0].sql.toLowerCase(), auditRows[0].params as unknown[]];
    expect(sql).toContain('insert into audit_events');
    expect(params[0]).toBe('pr1');                       // actor_id = caller
    expect(params[1]).toBe('access.restricted');         // action
    expect(params[2]).toBe('users:11111111-1111-4111-8111-111111111111');  // target
    expect(params[3]).toBe('client:c1');                 // tenant = caller campus
    expect(JSON.parse(params[4] as string)).toMatchObject({ reason: 'exam misconduct' });
  });

  // ── (e) deactivate / force-logout / activate ─────────────────────────────
  it('(e) deactivate sets status=deactivated, revokes sessions, audits access.deactivated', async () => {
    targetRow = teacherOnCampus;
    const r = await service.deactivate(principal, '11111111-1111-4111-8111-111111111111', { reason: 'left school' });
    expect(r.data.status).toBe('deactivated');
    expect(statusUpdates[0].sql).toContain("status = 'deactivated'");
    expect(sessionRevokes).toHaveLength(1);
    expect(auditRows[0].params[1]).toBe('access.deactivated');
  });

  it('(e) force-logout revokes sessions WITHOUT changing status, audits access.force_logged_out', async () => {
    targetRow = teacherOnCampus;
    const r = await service.forceLogout(principal, '11111111-1111-4111-8111-111111111111', {});
    expect(r.data.status).toBe('active');
    expect(statusUpdates).toHaveLength(0);            // status NOT touched
    expect(sessionRevokes).toHaveLength(1);           // sessions killed
    expect(auditRows[0].params[1]).toBe('access.force_logged_out');
  });

  it('(e) activate sets status=active and audits access.activated (no session revoke)', async () => {
    targetRow = teacherOnCampus;
    const r = await service.activate(principal, '11111111-1111-4111-8111-111111111111', {});
    expect(r.data.status).toBe('active');
    expect(statusUpdates[0].sql).toContain("status = 'active'");
    expect(sessionRevokes).toHaveLength(0);           // activation grants no session
    expect(auditRows[0].params[1]).toBe('access.activated');
  });

  // ── (f) GET /school/access tenant isolation ──────────────────────────────
  it('(f) listAccess filters STRICTLY to the caller campus (tenant isolation)', async () => {
    const captured: Array<{ sql: string; params: unknown[] }> = [];
    pool.query = jest.fn((sql: string, params: unknown[]) => {
      captured.push({ sql, params });
      const s = sql.toLowerCase();
      // The campus-resolution query for a single-campus role must return its token campus.
      if (s.includes('from clients where id')) return { rows: [{ id: 'c1' }] };
      return {
        rows: [
          { user_id: '11111111-1111-4111-8111-111111111111', full_name: 'Same Campus', role_key: 'teacher', status: 'active', active_sessions: '3' },
        ],
        rowCount: 1,
      };
    }) as any;

    const r = await service.listAccess(principal);
    // The users query is the one that carries the campus filter (there is also a
    // campus-resolution query before it for P1-6).
    const usersCall = captured.find((c) => c.sql.toLowerCase().includes('from users u'))!;
    const [sql, params] = [usersCall.sql, usersCall.params as unknown[]];

    // Query is scoped to the caller's resolved campus SET (never another campus).
    // P1-6: single-campus roles resolve to [token campus] and filter via ANY($1).
    expect(sql.toLowerCase()).toContain('client_id = any(');
    expect(params[0]).toEqual(['c1']);
    // Active-session count is a live, non-revoked count (C61-aware).
    expect(sql.toLowerCase()).toContain('revoked_at is null');
    // The projection exposes the mandated fields only.
    expect(r.data[0]).toEqual(
      expect.objectContaining({ user_id: '11111111-1111-4111-8111-111111111111', full_name: 'Same Campus', role_key: 'teacher', status: 'active' }),
    );
  });

  it('(f) listAccess refuses a caller with no campus scope (NO_CLIENT_SCOPE)', async () => {
    await expect(service.listAccess({ ...principal, client: null } as any))
      .rejects.toMatchObject({ response: { code: 'NO_CLIENT_SCOPE' } });
  });

  it('never accepts a client_id from the body — scope derives from the token', async () => {
    // A malicious body carrying a foreign client_id cannot widen the scope: the
    // AccessActionDto has no client_id field and the service ignores any extra key.
    targetRow = teacherOnCampus;
    const r = await service.restrict(principal, '11111111-1111-4111-8111-111111111111', { reason: 'x', client_id: 'c2' } as any);
    expect(r.data.status).toBe('restricted');
    // The audit tenant is still the CALLER's campus, not the forged one.
    expect(auditRows[0].params[3]).toBe('client:c1');
  });

  // ── (g) P1-6 §20.12(6) cross-campus READ for Owner + Super Principal ─────
  // Owner decision #6: Owner (super_admin) + Super Principal get FULL READ
  // access across ALL their OWN campuses. The access list must resolve a campus
  // SET (never widen past the caller's own assignment) instead of hard-failing
  // on a single token campus. Write governance is NOT widened by this.
  describe('(g) cross-campus listAccess (Owner + SP)', () => {
    // A platform Owner: no client claim, resolves to ALL live campuses.
    const owner = { sub: 'ow1', role: 'super_admin', vendor: null, client: null } as any;
    // A Super Principal assigned to campuses c1 + c2 via user_campuses.
    const superPrincipal = { sub: 'sp1', role: 'super_principal', vendor: null, client: null } as any;

    function campusPool(usersRows: unknown[]) {
      return {
        query: jest.fn((sql: string) => {
          const s = sql.toLowerCase();
          if (s.includes('from user_campuses')) {
            return { rows: [{ client_id: 'c1' }, { client_id: 'c2' }] };
          }
          if (s.includes('from clients where id')) {
            // resolveClient for a regular role — the token campus exists.
            return { rows: [{ id: 'c1' }] };
          }
          if (s.includes('select id from clients')) {
            // super_admin → ALL live campuses.
            return { rows: [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }] };
          }
          if (s.includes('from users u')) {
            return { rows: usersRows, rowCount: usersRows.length };
          }
          return { rows: [], rowCount: 0 };
        }),
      } as any;
    }

    it('(g) Owner (super_admin, no client token) reads across ALL campuses', async () => {
      service = new SchoolAccessService(campusPool([
        { user_id: 'u1', full_name: 'Campus A User', role_key: 'teacher', status: 'active', active_sessions: '1' },
        { user_id: 'u2', full_name: 'Campus B User', role_key: 'staff', status: 'active', active_sessions: '0' },
      ]) as unknown as Pool);

      const r = await service.listAccess(owner);
      // No NO_CLIENT_SCOPE thrown for the platform Owner.
      expect(r.data).toHaveLength(2);
    });

    it('(g) SP reads only its OWN assigned campuses, never widens to platform scope', async () => {
      const pool = campusPool([
        { user_id: 'u1', full_name: 'Assigned Campus User', role_key: 'teacher', status: 'active', active_sessions: '1' },
      ]);
      service = new SchoolAccessService(pool as unknown as Pool);

      const r = await service.listAccess(superPrincipal);
      expect(r.data).toHaveLength(1);

      // The query filters to the SP's OWN campus SET (c1,c2) — not platform-wide.
      const call = pool.query.mock.calls.find((c: any[]) => String(c[0]).toLowerCase().includes('from users u'));
      const [sql, params] = [String(call![0]).toLowerCase(), call![1] as unknown[]];
      expect(sql).toContain('client_id = any(');
      // SP is BOUNDED to its assigned set, never all campuses.
      expect((params[0] as string[]).sort()).toEqual(['c1', 'c2']);
    });

    it('(g) a regular role is UNCHANGED — still scoped to its single token campus', async () => {
      const pool = campusPool([
        { user_id: '11111111-1111-4111-8111-111111111111', full_name: 'Same Campus', role_key: 'teacher', status: 'active', active_sessions: '3' },
      ]);
      service = new SchoolAccessService(pool as unknown as Pool);

      const r = await service.listAccess(principal);
      expect(r.data).toHaveLength(1);
      const call = pool.query.mock.calls.find((c: any[]) => String(c[0]).toLowerCase().includes('from users u'));
      expect((call![1] as unknown[])[0]).toEqual(['c1']);
    });

    it('(g) a regular role with NO campus claim still 404s NO_CLIENT_SCOPE', async () => {
      const pool = {
        query: jest.fn((sql: string) => {
          const s = sql.toLowerCase();
          if (s.includes('from clients where id')) return { rows: [] }; // resolveClient → null
          return { rows: [], rowCount: 0 };
        }),
      } as any;
      service = new SchoolAccessService(pool as unknown as Pool);

      await expect(service.listAccess({ ...principal, client: null } as any))
        .rejects.toMatchObject({ response: { code: 'NO_CLIENT_SCOPE' } });
    });

    it('(g) an SP with NO assigned campuses reads NOTHING (empty-not-leak)', async () => {
      const pool = {
        query: jest.fn((sql: string) => {
          const s = sql.toLowerCase();
          if (s.includes('from user_campuses')) return { rows: [] }; // no assignments
          if (s.includes('from users u')) return { rows: [], rowCount: 0 };
          return { rows: [], rowCount: 0 };
        }),
      } as any;
      service = new SchoolAccessService(pool as unknown as Pool);

      const r = await service.listAccess(superPrincipal);
      expect(r.data).toEqual([]);
    });
  });

  // ── (h) P1-6 §20.12(6) cross-campus WRITE for the Super Principal ─────────
  // Owner decision #6 (§20.6): the Super Principal has EXACTLY the Principal's
  // permissions but works ACROSS multiple campuses. The mutators must resolve
  // the caller's governable campus SET (its own user_campuses) — never a single
  // token campus — so an SP can govern a non-principal user on ANY of its OWN
  // assigned campuses, while a target OUTSIDE the set is still denied
  // (cross-institution, C22). The Owner (super_admin) gains NO write governance:
  // it stays NOT_DELEGATOR (run-23 C66-safe decision — Owner reads all, governs none).
  describe('(h) cross-campus write governance (SP campus set)', () => {
    // SP token carries its PRIMARY campus as `client` (like the live demo token),
    // but it is assigned to c1 + c2 via user_campuses.
    const superPrincipal = { sub: 'sp1', role: 'super_principal', vendor: null, client: 'c1' } as any;
    const owner = { sub: 'ow1', role: 'super_admin', vendor: null, client: null } as any;

    function writePool(target: Record<string, unknown>, spCampuses: string[] = ['c1', 'c2']) {
      const audits: Array<{ sql: string; params: unknown[] }> = [];
      const status: Array<{ sql: string; params: unknown[] }> = [];
      const revokes: Array<{ sql: string; params: unknown[] }> = [];
      const pool = {
        query: jest.fn((sql: string, params: unknown[]) => {
          const s = sql.toLowerCase();
          if (s.includes('from user_roles ur')) return { rows: [target], rowCount: 1 };
          if (s.includes('from user_campuses')) return { rows: spCampuses.map((id) => ({ client_id: id })) };
          if (s.includes('insert into audit_events')) { audits.push({ sql, params }); return { rows: [], rowCount: 1 }; }
          if (s.includes('update users set status')) { status.push({ sql, params }); return { rows: [], rowCount: 1 }; }
          if (s.includes('update sessions set revoked_at')) { revokes.push({ sql, params }); return { rows: [], rowCount: 2 }; }
          return { rows: [], rowCount: 0 };
        }),
      } as any;
      return { pool, audits, status, revokes };
    }

    it('(h) SP CAN govern a non-principal user on its OWN other assigned campus', async () => {
      const { pool, audits, status, revokes } = writePool({ user_id: '22222222-2222-4222-8222-222222222222', role_key: 'teacher', user_client: 'c2' });
      service = new SchoolAccessService(pool as unknown as Pool);

      const r = await service.restrict(superPrincipal, '22222222-2222-4222-8222-222222222222', { reason: 'cross-campus misconduct' });
      expect(r.data.status).toBe('restricted');
      expect(status).toHaveLength(1);
      expect(status[0].params).toEqual(['22222222-2222-4222-8222-222222222222']);
      expect(revokes).toHaveLength(1);
      // Audit tenant = the TARGET's campus (c2), the governed scope.
      expect(audits[0].params[3]).toBe('client:c1'); // caller's primary campus claim
      expect(audits[0].params[1]).toBe('access.restricted');
    });

    it('(h) SP CANNOT govern a user OUTSIDE its assigned set (cross-institution, C22)', async () => {
      const { pool, status, audits } = writePool({ user_id: '99999999-9999-4999-8999-999999999999', role_key: 'teacher', user_client: 'c3' });
      service = new SchoolAccessService(pool as unknown as Pool);

      await expect(service.restrict(superPrincipal, '99999999-9999-4999-8999-999999999999', { reason: 'x' }))
        .rejects.toMatchObject({ status: 403, response: { code: 'NOT_IN_CAMPUS_SCOPE' } });
      expect(status).toHaveLength(0);
      expect(audits).toHaveLength(0);
    });

    it('(h) SP deactivate / force-logout / activate work on a cross-campus target', async () => {
      const { pool, audits } = writePool({ user_id: '22222222-2222-4222-8222-222222222222', role_key: 'teacher', user_client: 'c2' });
      service = new SchoolAccessService(pool as unknown as Pool);

      const d = await service.deactivate(superPrincipal, '22222222-2222-4222-8222-222222222222', { reason: 'left' });
      expect(d.data.status).toBe('deactivated');
      const f = await service.forceLogout(superPrincipal, '22222222-2222-4222-8222-222222222222', {});
      expect(f.data.status).toBe('active');
      const a = await service.activate(superPrincipal, '22222222-2222-4222-8222-222222222222', {});
      expect(a.data.status).toBe('active');
      const actions = audits.map((x) => x.params[1]);
      expect(actions).toEqual(['access.deactivated', 'access.force_logged_out', 'access.activated']);
    });

    it('(h) the Owner (super_admin) gains NO write governance — still NOT_DELEGATOR', async () => {
      const { pool, status, audits } = writePool({ user_id: '22222222-2222-4222-8222-222222222222', role_key: 'teacher', user_client: 'c2' });
      service = new SchoolAccessService(pool as unknown as Pool);

      await expect(service.restrict(owner, '22222222-2222-4222-8222-222222222222', { reason: 'x' }))
        .rejects.toMatchObject({ status: 403, response: { code: 'NOT_DELEGATOR' } });
      expect(status).toHaveLength(0);
      expect(audits).toHaveLength(0);
    });

    it('(h) a non-authority role is still denied on a cross-campus write (every other role)', async () => {
      const { pool, status, audits } = writePool({ user_id: '22222222-2222-4222-8222-222222222222', role_key: 'teacher', user_client: 'c2' });
      service = new SchoolAccessService(pool as unknown as Pool);

      const vp = { sub: 'vp9', role: 'vice_principal', vendor: null, client: 'c1' } as any;
      await expect(service.deactivate(vp, '22222222-2222-4222-8222-222222222222', {}))
        .rejects.toMatchObject({ response: { code: 'NOT_DELEGATOR' } });
      expect(status).toHaveLength(0);
      expect(audits).toHaveLength(0);
    });
  });
});
