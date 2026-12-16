import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SchoolProofService } from './school-proof.controller';

/**
 * School-side proof sign-off guards (C36/C88/C89). The D1/D-08 convention:
 * a garbage / non-UUID `:id` (or a garbage id in a bulk batch) must 404 /
 * per-proof-reject BEFORE it reaches pg — otherwise `WHERE p.id = $1` throws
 * `invalid input syntax for type uuid` and the route returns 500.
 */
describe('SchoolProofService', () => {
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
    return { query, calls };
  }

  const principal = { sub: 'user-p', role: 'school_admin', vendor: null, client: 'client-1' };
  const garbageId = 'not-a-uuid';

  it('sign-off rejects a garbage (non-UUID) proof id with 404 PROOF_NOT_FOUND BEFORE any pg query (never 500)', async () => {
    const pool = mockPool([
      (sql: string, params: any[]) => {
        if (params?.some((p) => p === garbageId)) {
          throw new Error(`invalid input syntax for type uuid: "${garbageId}"`);
        }
        return undefined;
      },
    ]);
    const svc = new SchoolProofService(pool as any);
    await expect(svc.signOff(principal, garbageId)).rejects.toThrow(NotFoundException);
    await expect(svc.signOff(principal, garbageId)).rejects.toMatchObject({ response: { code: 'PROOF_NOT_FOUND' } });
    expect(pool.calls.filter((c) => c.params?.includes(garbageId))).toHaveLength(0);
  });

  it('bulk sign-off reports a garbage id as a per-proof PROOF_NOT_FOUND rejection — never a whole-batch 500', async () => {
    const pool = mockPool([
      (sql: string, params: any[]) => {
        if (params?.some((p) => p === garbageId)) {
          throw new Error(`invalid input syntax for type uuid: "${garbageId}"`);
        }
        return undefined;
      },
    ]);
    const svc = new SchoolProofService(pool as any);
    const res = await svc.bulkSignOff(principal, [garbageId]);
    expect(res.data.rejected).toContainEqual({ proof_id: garbageId, code: 'PROOF_NOT_FOUND' });
    expect(res.data.approved).toEqual([]);
    expect(pool.calls.filter((c) => c.params?.includes(garbageId))).toHaveLength(0);
  });

  it('a real UUID proof id still queries pg (guard does not block valid ids)', async () => {
    const goodId = '11111111-2222-3333-4444-555555555555';
    const pool = mockPool([
      (sql: string, params: any[]) =>
        sql.includes('FROM proofs p') && params?.[0] === goodId
          ? { rows: [{ id: goodId, project_id: 'pr-1', client_id: 'client-1', status: 'pending' }] }
          : undefined,
      (sql: string) => (sql.includes('INTO proof_reviews') ? { rows: [{ proof_id: goodId }] } : undefined),
      (sql: string) => (sql.includes('UPDATE proofs') ? { rows: [{ id: goodId, status: 'approved' }] } : undefined),
    ]);
    const svc = new SchoolProofService(pool as any);
    const res = await svc.signOff(principal, goodId);
    expect(res.data.status).toBe('approved');
    expect(res.data.proof_id).toBe(goodId);
  });

  /**
   * D-97: the delegation LEDGER is an access-control map (who delegated which
   * authority to whom, with the Principal's and the delegate's full_name). It is
   * a `@RequireScope('client')`-only route, so without a service gate every
   * client-scoped end-recipient role reads it. The gate must run BEFORE any
   * query (deny-before-touch), and the grantor set must still work.
   */
  it('D-97: an end-recipient role cannot read the delegation ledger — 403 with ZERO queries', async () => {
    const pool = mockPool();
    const svc = new SchoolProofService(pool as any);
    for (const role of ['student', 'parent', 'teacher', 'staff', 'driver']) {
      const who = { sub: `u-${role}`, role, vendor: null, client: 'client-1' };
      await expect(svc.listDelegations(who as any)).rejects.toThrow(ForbiddenException);
      await expect(svc.listDelegations(who as any)).rejects.toMatchObject({ response: { code: 'NOT_AUTHORISED' } });
    }
    expect(pool.calls).toHaveLength(0);
  });

  it('D-97: an end-recipient role cannot probe delegation ids on revoke — 403 with ZERO queries', async () => {
    const pool = mockPool();
    const svc = new SchoolProofService(pool as any);
    const student = { sub: 'u-student', role: 'student', vendor: null, client: 'client-1' };
    const realId = '11111111-2222-3333-4444-555555555555';
    await expect(svc.revokeDelegation(student as any, realId)).rejects.toMatchObject({
      response: { code: 'NOT_AUTHORISED' },
    });
    await expect(svc.revokeDelegation(student as any, garbageId)).rejects.toMatchObject({
      response: { code: 'NOT_AUTHORISED' },
    });
    expect(pool.calls).toHaveLength(0);
  });

  it('D-97: the whole grantor set still reads the campus ledger (gate does not over-block)', async () => {
    for (const role of ['school_admin', 'super_principal', 'super_admin']) {
      const pool = mockPool([
        (sql: string) =>
          sql.includes('FROM delegations d')
            ? { rows: [{ id: 'del-1', authority: 'proof.approve', delegate_name: 'VP', principal_name: 'Principal' }] }
            : undefined,
      ]);
      const svc = new SchoolProofService(pool as any);
      const who = { sub: 'u-grantor', role, vendor: null, client: 'client-1' };
      const res = await svc.listDelegations(who as any);
      expect(res.data).toHaveLength(1);
      expect(pool.calls.filter((c) => c.sql.includes('FROM delegations d'))).toHaveLength(1);
    }
  });
});
