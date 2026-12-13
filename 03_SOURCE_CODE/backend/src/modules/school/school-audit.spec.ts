import { ForbiddenException } from '@nestjs/common';
import { Pool } from 'pg';
import { SchoolAuditService } from './school-audit.controller';
import { AbacService } from '../../common/abac/abac.service';

/**
 * Phase 1 (§20.11) P1-1 — cross-campus audit-log READ guard (unit).
 * Pool + AbacService mocked (no live DB). Locks the RBAC + same-institution
 * (campus ABAC) gates so they cannot be silently dropped:
 *   - ONLY super_admin (Owner) / super_principal may read (else 403 NOT_PERMITTED).
 *   - A Super Principal may only read campuses in its own user_campuses set
 *     (a campus outside that set → 403 NOT_IN_CAMPUS_SCOPE).
 *   - Empty-not-leak: an SP with NO campus assignment reads NOTHING (never all).
 *   - READ-ONLY: the service never issues an INSERT/UPDATE/DELETE.
 */

type Row = Record<string, any>;

function mockPool(handlers: Array<(sql: string, params: any[]) => Row[] | undefined>) {
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    return { rows: [], rowCount: 0 };
  });
  return { query } as any;
}

/** The service must NEVER mutate — every issued statement must be a SELECT. */
function assertReadOnly(pool: any) {
  for (const call of pool.query.mock.calls) {
    const sql = String(call[0]).toUpperCase();
    expect(sql).not.toMatch(/\bINSERT\b/);
    expect(sql).not.toMatch(/\bUPDATE\b/);
    expect(sql).not.toMatch(/\bDELETE\b/);
  }
}

const owner = { sub: 'own1', role: 'super_admin', vendor: null, client: null } as any;
const sp = { sub: 'sp1', role: 'super_principal', vendor: null, client: null } as any;
const principal = { sub: 'pr1', role: 'school_admin', vendor: null, client: 'c1' } as any;
const teacher = { sub: 't1', role: 'teacher', vendor: null, client: 'c1' } as any;
const vp = { sub: 'vp1', role: 'vice_principal', vendor: null, client: 'c1' } as any;

describe('SchoolAuditService — cross-campus audit READ gate', () => {
  function makeService(campusesFor: string[], campusRows: Row[] = []) {
    const pool = mockPool([(sql) => (sql.includes('FROM audit_events') ? campusRows : undefined)]);
    const abac = {
      campusesFor: jest.fn().mockResolvedValue(campusesFor),
      canAccessCampus: jest.fn().mockImplementation(async (_u, clientId) => campusesFor.includes(clientId)),
    } as unknown as AbacService;
    const svc = new SchoolAuditService(pool as unknown as Pool, abac);
    return { svc, pool, abac };
  }

  it('rejects a non-SP/non-Owner role with 403 NOT_PERMITTED', async () => {
    for (const u of [principal, teacher, vp]) {
      const { svc } = makeService([]);
      await expect(svc.crossCampus(u, {}))
        .rejects.toMatchObject({ status: 403, response: { code: 'NOT_PERMITTED' } });
    }
  });

  it('allows the Owner (super_admin) platform-wide (no campus restriction)', async () => {
    const rows = [{ id: 1, action: 'access.restricted' }];
    const { svc, pool } = makeService([], rows);
    const out = await svc.crossCampus(owner, {});
    expect(out.campuses).toBeNull(); // platform-wide
    expect(out.data).toEqual(rows);
    assertReadOnly(pool);
  });

  it('scopes a Super Principal to its OWN campuses (tenant = client:<campus>)', async () => {
    const { svc, pool, abac } = makeService(['c1', 'c2']);
    await svc.crossCampus(sp, {});
    expect(abac.campusesFor).toHaveBeenCalledWith(sp);
    // The query must restrict to the SP's own campus labels only.
    const call = pool.query.mock.calls.find((c) => String(c[0]).includes('FROM audit_events'))!;
    expect(call[0]).toMatch(/tenant = ANY/);
    expect(call[1][0]).toEqual(['client:c1', 'client:c2']);
    assertReadOnly(pool);
  });

  it('rejects a Super Principal reading a campus OUTSIDE its user_campuses (403)', async () => {
    const { svc } = makeService(['c1', 'c2']);
    await expect(svc.crossCampus(sp, { campus: 'c9' }))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_IN_CAMPUS_SCOPE' } });
  });

  it('empty-not-leak: a Super Principal with NO campus assignment reads NOTHING', async () => {
    const { svc, pool } = makeService([]);
    const out = await svc.crossCampus(sp, {});
    expect(out.data).toEqual([]);
    expect(out.campuses).toEqual([]);
    // It must not have queried audit_events without a campus restriction.
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('honours an explicit campus drill-down within the SP scope via canAccessCampus', async () => {
    const { svc, abac } = makeService(['c1', 'c2']);
    const out = await svc.crossCampus(sp, { campus: 'c1' });
    expect(abac.canAccessCampus).toHaveBeenCalledWith(sp, 'c1');
    expect(out.campuses).toEqual(['c1', 'c2']);
  });
});