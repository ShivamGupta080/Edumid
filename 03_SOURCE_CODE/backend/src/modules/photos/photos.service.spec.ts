import { NotFoundException } from '@nestjs/common';
import { PhotosService } from './photos.service';

/**
 * D-27 guard tests — a garbage / non-UUID :photoId / :clientId / :studentId /
 * :batchId must 404 BEFORE it reaches a `WHERE id = $1` / `WHERE client_id = $1`
 * query. A raw id raises pg `22P02 invalid input syntax for type uuid` → 500
 * (verified on :5433: photo_assets / clients / students / photo_jobs id columns
 * are ALL uuid). Mirrors the docs-wallet / complaints / reprint guard-first
 * pattern. Scope/role (the vendor 403) outranks this 404 — no id-oracle.
 */
describe('PhotosService malformed-id guards (D-27)', () => {
  let pool: { query: jest.Mock };
  let service: PhotosService;

  const vendor = { sub: 'user-v1', role: 'vendor_admin', vendor: 'vendor-1', client: null } as any;
  const GARBAGE = 'not-a-uuid';
  const VALID_UUID = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    // Default impl: assertClient / getScoped return "no row" — so in the
    // NO-GUARD case the garbage id REACHES the query (assertion red) and the
    // method still throws a clean 404 (rejection would pass — the `not.toHaveBeenCalled`
    // assertion is what makes RED meaningful, the run-92/93/94 permissive-mock trap).
    pool = { query: jest.fn(async () => ({ rows: [], rowCount: 0 })) };
    service = new PhotosService(pool as any, { enqueueBulk: jest.fn(), enqueueSingle: jest.fn() } as any);
  });

  it('rejects a garbage :photoId on the photoId routes with 404 and NEVER queries pg', async () => {
    // getScoped is the first pg touch for photoId in each of these routes.
    await expect(service.setAiStatus(vendor, GARBAGE, 'success')).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
    await expect(service.setReview(vendor, GARBAGE, 'approved')).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
    await expect(service.restore(vendor, GARBAGE)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rejects a garbage :clientId on the clientId routes with 404 and NEVER queries pg', async () => {
    await expect(service.register(vendor, GARBAGE, { original_url: 'u' })).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
    await expect(service.list(vendor, GARBAGE)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
    // retry's clientId never reaches a WHERE (only the queue payload); the
    // photoId is the chokepoint there, via getScoped.
    await expect(service.retry(vendor, VALID_UUID, GARBAGE)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rejects a garbage :studentId in assignToStudent with 404 and never runs the students query', async () => {
    // assertClient (call 1) → rowCount 1; getScoped (call 2) → a row; the students
    // SELECT (call 3) must NEVER run.
    pool.query
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [{ id: VALID_UUID }] });
    await expect(service.assignToStudent(vendor, VALID_UUID, VALID_UUID, GARBAGE))
      .rejects.toThrow(NotFoundException);
    expect(pool.query).toHaveBeenCalledTimes(2);
  });

  it('rejects a garbage :batchId in bulkStatus with 404 and never runs the photo_jobs query', async () => {
    pool.query.mockResolvedValueOnce({ rows: [], rowCount: 1 }); // assertClient
    await expect(service.bulkStatus(vendor, VALID_UUID, GARBAGE)).rejects.toThrow(NotFoundException);
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  it('does NOT over-block — a valid-format nonexistent :clientId still reaches pg (clean 404)', async () => {
    pool.query.mockResolvedValue({ rows: [], rowCount: 0 }); // assertClient → false
    await expect(service.register(vendor, VALID_UUID, { original_url: 'u' })).rejects.toThrow(NotFoundException);
    expect(pool.query).toHaveBeenCalled();
    expect(pool.query.mock.calls[0][0]).toContain('FROM clients');
  });
});
