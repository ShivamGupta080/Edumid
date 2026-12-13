import { NotFoundException } from '@nestjs/common';
import { DesignService } from './design.service';

/**
 * Design module malformed-id guards (D-29).
 *
 * The design service passed RAW user-supplied ids (path `:id`/`:pid` params + the
 * createBatch/createInstance body ids) straight into uuid-keyed queries
 * (`WHERE t.id = $1`, `WHERE pdi.id = $1`, `WHERE dpr.id = $1`, `WHERE pb.id = $1`,
 * `WHERE cr.id = $1`, `INSERT ... project_id = $1`) with NO UUID-format guard → a
 * garbage/non-UUID id hit pg `22P02 invalid input syntax for type uuid` → HTTP 500.
 *
 * Convention (documented in edumid-backend-e2e + the empty-not-leak precedent):
 * garbage → 404 (NotFoundException with the caller's OWN code), NEVER 500, and the
 * guard fires BEFORE any pg query. Role/scope decorator 403 outranks the id guard
 * (no id-oracle). Valid-format nonexistent ids still reach pg (no over-block).
 */
describe('DesignService malformed-id guards (D-29)', () => {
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

  // Designer: VENDOR-scoped (migration 0032) — carries a vendor claim, NO client claim.
  const designer = { sub: 'user-d', role: 'designer', vendor: 'vendor-1', client: null };
  // Client (school) caller — for the client-path methods (createInstance/mappings/proofs/lock).
  const schoolAdmin = { sub: 'user-sa', role: 'school_admin', vendor: 'vendor-1', client: 'client-1' };

  const VALID = '00000000-0000-0000-0000-000000000001';

  // ── Layer 1 · publishRevision ──
  it('publishRevision garbage :id → NotFoundException, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(svc.publishRevision(designer as any, 'not-a-uuid', { design_json: {} })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  // ── Layer 2 · createInstance (path :pid + body template_design_id) ──
  it('createInstance garbage :pid → NotFoundException, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(svc.createInstance(schoolAdmin as any, 'not-a-uuid', { template_design_id: VALID })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('createInstance garbage body template_design_id → NotFoundException, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(svc.createInstance(schoolAdmin as any, VALID, { template_design_id: 'not-a-uuid' })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  // ── updateMappings ──
  it('updateMappings garbage :id → NotFoundException, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(svc.updateMappings(schoolAdmin as any, 'not-a-uuid', { mappings: [] })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  // ── generateProof ──
  it('generateProof garbage :id → NotFoundException, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(svc.generateProof(schoolAdmin as any, 'not-a-uuid', { data_ref: {} })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  // ── lockProof ──
  it('lockProof garbage :id → NotFoundException, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(svc.lockProof(schoolAdmin as any, 'not-a-uuid')).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  // ── Production · createBatch (body proof_id) ──
  it('createBatch garbage body proof_id → NotFoundException, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(svc.createBatch(designer as any, { proof_id: 'not-a-uuid' })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  // ── Production · releaseBatch ──
  it('releaseBatch garbage :id → NotFoundException, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(svc.releaseBatch(designer as any, 'not-a-uuid')).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  // ── Change control · raiseChange ──
  it('raiseChange garbage :id → NotFoundException, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(svc.raiseChange(designer as any, 'not-a-uuid', { reason: 'x' })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  // ── Change control · decideChange ──
  it('decideChange garbage :id → NotFoundException, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(svc.decideChange(designer as any, 'not-a-uuid', { decision: 'approve' })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  // ── no-over-block control: a VALID-format id must still reach pg ──
  it('publishRevision valid-format nonexistent :id STILL queries pg (no over-block), then 404s', async () => {
    const pool = mockPool();
    const svc = new DesignService(pool as any);
    await expect(
      svc.publishRevision(designer as any, '00000000-0000-0000-0000-000000000000', { design_json: {} }),
    ).rejects.toThrow(NotFoundException);
    expect(pool.query).toHaveBeenCalled();
  });
});
