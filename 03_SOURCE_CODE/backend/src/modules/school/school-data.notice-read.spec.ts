import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';

/**
 * P-114 — notices per-item read state (screen 8).
 * GET /school/notices now projects readAt; PATCH /school/notices/:id/read
 * marks ONE of the caller's own notices read (tenant-scoped). Unit-only.
 */
describe('SchoolDataService — notices read state (P-114)', () => {
  let service: SchoolDataService;
  let pool: { query: jest.Mock };
  const user = { sub: 'u1', role: 'school_admin', clientId: 'c1' } as any;

  beforeEach(() => {
    pool = {
      query: jest.fn().mockResolvedValue({ rows: [{ id: 'n1', read_at: new Date() }], rowCount: 1 }),
    } as any;
    service = new SchoolDataService(pool as unknown as Pool);
    (service as any).resolveClient = jest.fn().mockResolvedValue('c1');
  });

  it('marks one notice read, tenant-scoped', async () => {
    const r = await service.markNoticeRead(user, 'n1');
    expect(r.data.id).toBe('n1');
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE notices'),
      ['n1', 'c1'],
    );
  });

  it('rejects when the notice is not found / not owned', async () => {
    pool.query.mockResolvedValue({ rows: [], rowCount: 0 });
    await expect(service.markNoticeRead(user, 'nX')).rejects.toMatchObject({
      response: { code: 'NOTICE_NOT_FOUND' },
    });
  });

  it('projects readAt in the notices list (null when unread)', async () => {
    pool.query.mockResolvedValue({
      rows: [
        { id: 'n1', title: 't', body: 'b', created_at: new Date(), read_at: new Date() },
        { id: 'n2', title: 't2', body: 'b2', created_at: new Date(), read_at: null },
      ],
    });
    const r = await service.notices(user);
    expect(r.data).toHaveLength(2);
    expect(r.data[0].readAt).toBeTruthy();
    expect(r.data[1].readAt).toBeNull();
  });
});
