import { NotFoundException } from '@nestjs/common';
import { TemplatesService } from './templates.service';

/**
 * D-27 guard tests — a garbage / non-UUID :clientId / :templateId / :projectId /
 * :proofId must 404 BEFORE it reaches a `WHERE id = $1` query. A raw id raises
 * pg `22P02 invalid input syntax for type uuid` → 500 (verified on :5433:
 * clients / templates / template_versions / projects / proofs id columns are ALL
 * uuid). Mirrors the photos.service (D-27) guard-first pattern; each helper is a
 * chokepoint covering all its callers. Scope/role (the vendor 403) outranks this
 * 404 — no id-oracle.
 */
describe('TemplatesService malformed-id guards (D-27)', () => {
  let pool: { query: jest.Mock };
  let service: TemplatesService;

  const vendor = { sub: 'user-v1', role: 'vendor_admin', vendor: 'vendor-1', client: null } as any;
  const GARBAGE = 'not-a-uuid';
  const VALID_UUID = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    // Default impl returns "no row" — in the NO-GUARD case the garbage id REACHES
    // the query (so `not.toHaveBeenCalled` is the meaningful RED assertion, the
    // permissive-mock trap the docs-wallet/complaints guards caught).
    pool = { query: jest.fn(async () => ({ rows: [], rowCount: 0 })) };
    service = new TemplatesService(pool as any);
  });

  it('rejects a garbage :clientId with 404 and NEVER queries pg', async () => {
    await expect(service.createTemplate(vendor, GARBAGE, { name: 'x', design_json: {} })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
    await expect(service.list(vendor, GARBAGE)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rejects a garbage :templateId with 404 and NEVER queries pg', async () => {
    await expect(service.approveVersion(vendor, GARBAGE, 1)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rejects a garbage :projectId with 404 and NEVER queries pg', async () => {
    await expect(service.createProof(vendor, GARBAGE, { version: 1 })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rejects a garbage :proofId with 404 and NEVER queries pg', async () => {
    await expect(service.reviewProof(vendor, GARBAGE, { decision: 'approved' })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('does NOT over-block — a valid-format nonexistent :clientId still reaches pg (clean 404)', async () => {
    pool.query.mockResolvedValue({ rows: [], rowCount: 0 }); // assertClient → false
    await expect(service.createTemplate(vendor, VALID_UUID, { name: 'x', design_json: {} })).rejects.toThrow(NotFoundException);
    expect(pool.query).toHaveBeenCalled();
    expect(pool.query.mock.calls[0][0]).toContain('FROM clients');
  });
});
