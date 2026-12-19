import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DesignService } from './design.service';

/**
 * BW3 — Designer app (matrix DS1 / DS2).
 *   1. GET /designer/proof-queue — vendor-role gate (school_admin 403), vendor
 *      isolation (owner_vendor_id / servicing_vendor_id), honest empty.
 *   2. POST /proofs/:id/review — decision validation, vendor isolation (404),
 *      already-locked 400, approve reuses the lock transition + RDL-013 conflict
 *      gate, reject writes the rejection metadata and returns the instance to
 *      proof_pending.
 */

const PID = '33333333-3333-4333-8333-333333333333';
const IID = '44444444-4444-4444-8444-444444444444';
const VND = '3cc09f11-cd2a-446f-8f7b-1df069f54ed0';

const vendorUser = { sub: 'u-designer', role: 'designer', vendor: VND, client: null } as any;
const schoolUser = { sub: 'u-principal', role: 'school_admin', vendor: null, client: 'c1' } as any;
const ownerUser = { sub: 'u-owner', role: 'super_admin', vendor: null, client: null } as any;

function mockPool(handlers: Array<(sql: string, params: any[]) => any[] | undefined>) {
  const calls: { sql: string; params: any[] }[] = [];
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    return { rows: [], rowCount: 0 };
  });
  return { query, calls } as any;
}

describe('BW3 — designer proof queue / review', () => {
  it('proof-queue: school role 403, vendor 200 with derived SLA, owner sees all', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM design_proof_revisions dpr') && sql.includes('sla')
        ? [{
            proof_id: PID, design_name: 'Standard ID', school_name: 'EdumID Demo Public School',
            version: 3, status: 'generated', submitted_at: '2026-12-17T09:00:00Z',
            sla_due_at: '2026-12-19T09:00:00Z',
          }] : undefined),
    ]);
    const svc = new DesignService(pool);
    await expect(svc.designerProofQueue(schoolUser)).rejects.toBeInstanceOf(ForbiddenException);

    const v: any = await svc.designerProofQueue(vendorUser);
    expect(v.meta.count).toBe(1);
    expect(v.data[0]).toMatchObject({ proofId: PID, designName: 'Standard ID', version: 3, slaDueAt: '2026-12-19T09:00:00Z' });
    // Vendor isolation: the vendor id is bound, platform flag false.
    const params = pool.calls.at(-1).params;
    expect(params).toEqual([false, VND]);

    await svc.designerProofQueue(ownerUser);
    expect(pool.calls.at(-1).params[0]).toBe(true);
  });

  it('review: school role 403, bad decision 400, malformed 404, foreign 404', async () => {
    const svc = new DesignService(mockPool([]));
    await expect(svc.reviewProof(schoolUser, PID, { decision: 'approve' })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.reviewProof(vendorUser, PID, { decision: 'maybe' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.reviewProof(vendorUser, 'nope', { decision: 'approve' })).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.reviewProof(vendorUser, PID, { decision: 'approve' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('review approve: RDL-013 conflict 403, then lock + instance proof_locked', async () => {
    const conflict = mockPool([
      (sql) => (sql.includes('FROM design_proof_revisions dpr')
        ? [{ id: PID, instance_id: IID, status: 'generated', rejected_at: null }] : undefined),
      (sql) => (sql.includes('FROM design_assignment_rules') ? [{ conflict_detected: true }] : undefined),
    ]);
    await expect(new DesignService(conflict).reviewProof(vendorUser, PID, { decision: 'approve' }))
      .rejects.toMatchObject({ response: { code: 'CONFLICT' } });

    const ok = mockPool([
      (sql) => (sql.includes('FROM design_proof_revisions dpr')
        ? [{ id: PID, instance_id: IID, status: 'generated', rejected_at: null }] : undefined),
      (sql) => (sql.includes('FROM design_assignment_rules') ? [] : undefined),
    ]);
    const out: any = await new DesignService(ok).reviewProof(vendorUser, PID, { decision: 'approve', note: 'ok' });
    expect(out.data).toMatchObject({ proofId: PID, decision: 'approve', status: 'locked', immutable: true });
    const sqls = ok.calls.map((c: any) => c.sql).join('\n');
    expect(sqls).toContain("SET status = 'locked'");
    expect(sqls).toContain("SET status = 'proof_locked'");
  });

  it('review reject: writes rejection metadata, instance back to proof_pending', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM design_proof_revisions dpr')
        ? [{ id: PID, instance_id: IID, status: 'generated', rejected_at: null }] : undefined),
    ]);
    const out: any = await new DesignService(pool).reviewProof(vendorUser, PID, { decision: 'reject', note: 'Wrong spelling' });
    expect(out.data).toMatchObject({ proofId: PID, decision: 'reject', status: 'rejected', note: 'Wrong spelling' });
    const sqls = pool.calls.map((c: any) => c.sql).join('\n');
    expect(sqls).toContain("SET status = 'rejected'");
    expect(sqls).toContain("SET status = 'proof_pending'");
  });

  it('review: already locked → 400 ALREADY_LOCKED; already rejected → 400 ALREADY_REJECTED', async () => {
    const locked = mockPool([
      (sql) => (sql.includes('FROM design_proof_revisions dpr')
        ? [{ id: PID, instance_id: IID, status: 'locked', rejected_at: null }] : undefined),
    ]);
    await expect(new DesignService(locked).reviewProof(vendorUser, PID, { decision: 'approve' }))
      .rejects.toMatchObject({ response: { code: 'ALREADY_LOCKED' } });

    const rejected = mockPool([
      (sql) => (sql.includes('FROM design_proof_revisions dpr')
        ? [{ id: PID, instance_id: IID, status: 'rejected', rejected_at: '2026-12-18T00:00:00Z' }] : undefined),
    ]);
    await expect(new DesignService(rejected).reviewProof(vendorUser, PID, { decision: 'reject' }))
      .rejects.toMatchObject({ response: { code: 'ALREADY_REJECTED' } });
  });
});
