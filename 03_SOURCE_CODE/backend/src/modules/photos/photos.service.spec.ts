import { ForbiddenException, NotFoundException } from '@nestjs/common';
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

/**
 * D-95 — the vendor-scope bypass. `ScopeGuard` resolves `@RequireScope('vendor')`
 * from the JWT `vendor` claim, which IS `users.owner_vendor_id`; every
 * D-021-provisioned school login carries its school's owner_vendor_id as that
 * claim. So a client-carrying (school-side) caller satisfied the scope and the
 * service then scoped to the school's own vendor. `assertVendorSide` refuses a
 * client-carrying caller BEFORE any query; a vendor-side caller is untouched.
 */
describe('PhotosService vendor-side authority (D-95)', () => {
  let pool: { query: jest.Mock };
  let service: PhotosService;

  const school = { sub: 'user-s1', role: 'student', vendor: 'vendor-1', client: 'client-1' } as any;
  const vendor = { sub: 'user-v1', role: 'vendor_staff', vendor: 'vendor-1', client: null } as any;
  const ID = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    pool = { query: jest.fn(async () => ({ rows: [], rowCount: 0 })) };
    service = new PhotosService(pool as any, { enqueueBulk: jest.fn(), enqueueSingle: jest.fn() } as any);
  });

  it('refuses every client-carrying caller with 403 and ZERO pg queries', async () => {
    const denied = async (p: Promise<unknown>) => {
      await expect(p).rejects.toThrow(ForbiddenException);
      await expect(p).rejects.toMatchObject({ response: { code: 'NOT_AUTHORISED' } });
    };
    await denied(service.register(school, ID, { original_url: 'u' }));
    await denied(service.list(school, ID));
    await denied(service.setAiStatus(school, ID, 'success'));
    await denied(service.setReview(school, ID, 'approved'));
    await denied(service.correct(school, ID, { data_base64: 'AA==' }));
    await denied(service.assignToStudent(school, ID, ID, ID));
    await denied(service.bulkMatch(school, ID));
    await denied(service.registerBulk(school, ID, { items: [] }));
    await denied(service.bulkStatus(school, ID, ID));
    await denied(service.restore(school, ID));
    await denied(service.retry(school, ID, ID));
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('does NOT over-block — a vendor-side caller still reaches pg (no client claim)', async () => {
    await service.list(vendor, ID);
    expect(pool.query).toHaveBeenCalled();
  });

  it('the platform bypass is live — a client-carrying super_admin passes the gate', async () => {
    const platform = { sub: 'user-a1', role: 'super_admin', vendor: 'vendor-1', client: 'client-1' } as any;
    await service.list(platform, ID);
    expect(pool.query).toHaveBeenCalled();
  });

  it('super_admin with no vendor claim still hits the pre-existing vendor-claim guard (honest-empty)', async () => {
    const platform = { sub: 'user-a1', role: 'super_admin', vendor: null, client: null } as any;
    await expect(service.list(platform, ID)).resolves.toEqual({ data: [] });
  });
});
