import { Pool } from 'pg';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StudentsService } from './students.service';

/**
 * D-64(b): pin the PRECEDENCE invariants of the malformed-id guards, so a future
 * edit cannot hoist a guard above the scope gate and turn a 403/empty answer into
 * an id-existence oracle with every other test still green.
 *   - a school-side caller (client claim) is refused 403 before any query —
 *     D-94 strengthened this from the old empty-list answer, same zero-query
 *     invariant, and it is now explicit rather than a silent empty page;
 *   - a write from a caller with no vendor scope stays 403, before any query;
 *   - a vendor-scoped caller gets 404 for a malformed id, also with no query.
 */
describe('StudentsService — guard precedence (D-64b)', () => {
  let pool: { query: jest.Mock };
  let service: StudentsService;

  const noScope = { sub: 'u1', role: 'school_admin', vendor: null, client: 'c0' } as any;
  const vendorUser = { sub: 'u2', role: 'vendor_admin', vendor: 'v1', client: null } as any;

  beforeEach(() => {
    pool = { query: jest.fn().mockResolvedValue({ rows: [], rowCount: 0 }) };
    service = new StudentsService(pool as unknown as Pool);
  });

  it('school-side caller + garbage clientId → 403 before any query (D-94)', async () => {
    await expect(service.list(noScope, 'not-a-uuid')).rejects.toMatchObject({
      status: 403,
      response: { code: 'NOT_AUTHORISED' },
    });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('a caller with neither claim keeps the empty-list answer, zero queries', async () => {
    const bare = { sub: 'u3', role: 'school_admin', vendor: null, client: null } as any;
    await expect(service.list(bare, 'not-a-uuid')).resolves.toEqual({ data: [] });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('no vendor scope on create → 403, zero queries (authority outranks the guard)', async () => {
    await expect(service.create(noScope, 'not-a-uuid', { full_name: 'X' } as any))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('vendor scope + garbage clientId → 404 CLIENT_NOT_FOUND, zero queries', async () => {
    await expect(service.list(vendorUser, 'not-a-uuid')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.list(vendorUser, 'not-a-uuid')).rejects.toMatchObject({
      response: { code: 'CLIENT_NOT_FOUND' },
    });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('vendor scope + well-formed clientId still reaches pg (no over-block)', async () => {
    await service.list(vendorUser, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    expect(pool.query).toHaveBeenCalled();
  });
});
