import { Pool } from 'pg';
import { NotificationsService } from './notifications.service';

/**
 * POST /notifications/mark-all-read — user-scoped bulk read-mark.
 *
 * Contract (task): response `{data:{updated:N}}`, scoped on the VERIFIED token
 * (`user.sub`); no body/query user_id is trusted. The mobile parent app
 * honest-blocks "Mark all read" because no such endpoint existed; this adds the
 * real bulk read so the parent lane can wire it.
 */
describe('NotificationsService — mark-all-read', () => {
  const user = { sub: 'u-parent', role: 'parent', client: 'c1' } as any;

  let pool: { query: jest.Mock };
  let service: NotificationsService;

  function mockPool(rowCount: number | null = null) {
    pool = {
      query: jest.fn().mockResolvedValue({ rows: [], rowCount }),
    };
    service = new NotificationsService(pool as unknown as Pool);
  }

  it('marks ALL of the caller\'s own unread in_app rows read, returns updated:N', async () => {
    mockPool(3);
    const out = await service.markAllRead(user);
    const sql = String(pool.query.mock.calls[0][0]);
    expect(sql).toContain('UPDATE notifications');
    expect(sql).toContain("SET read_at = now()");
    expect(sql).toContain('user_id = $1');
    expect(sql).toContain("channel = 'in_app'");
    expect(sql).toContain('read_at IS NULL');
    // user.sub is the ONLY scope — never a body/query user_id.
    expect(pool.query.mock.calls[0][1]).toEqual(['u-parent']);
    expect(out).toEqual({ data: { updated: 3 } });
  });

  it('no unread rows → updated:0 (idempotent, not an error)', async () => {
    mockPool(0);
    const out = await service.markAllRead(user);
    expect(out).toEqual({ data: { updated: 0 } });
  });

  it('rowCount null (mock without rowCount) → updated:0, never undefined', async () => {
    mockPool(null);
    const out = await service.markAllRead(user);
    expect(out).toEqual({ data: { updated: 0 } });
  });
});
