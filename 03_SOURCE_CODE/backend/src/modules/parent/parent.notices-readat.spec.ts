import { Pool } from 'pg';
import { ParentService } from './parent.service';

/**
 * PUSH ROUND FIX (2026-12-20): `GET /parent/notices` never projected `readAt`,
 * so the parent app could not show an unread badge across sessions (the school
 * side already did). Row-level assert on the REAL mapping.
 */
describe('ParentService.notices — readAt projection', () => {
  const user = { sub: 'p1', role: 'parent', vendor: null, client: 'c1' } as any;
  let pool: { query: jest.Mock };
  let service: ParentService;

  const WARD = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
  const READ_AT = new Date('2026-12-19T10:00:00Z');

  beforeEach(() => {
    pool = {
      query: jest.fn(async (sql: string) => {
        if (String(sql).includes('FROM notices n')) {
          return {
            rows: [
              {
                id: 'n1',
                title: 'Read notice',
                body: 'b',
                created_by: 'u1',
                created_at: READ_AT,
                read_at: READ_AT,
                target_scope: 'full_school',
                attachments: [],
                push_enabled: true,
                voice_call_enabled: true,
              },
              {
                id: 'n2',
                title: 'Unread notice',
                body: 'b',
                created_by: 'u1',
                created_at: READ_AT,
                read_at: null,
                target_scope: 'full_school',
                attachments: [],
                push_enabled: false,
                voice_call_enabled: false,
              },
            ],
          };
        }
        if (String(sql).includes('SELECT phone FROM users')) return { rows: [{ phone: '9876543210' }] };
        if (String(sql).includes('FROM students s')) return { rows: [{ id: WARD }] };
        return { rows: [] };
      }),
    };
    service = new ParentService(pool as unknown as Pool);
  });

  it('projects readAt (null when unread) and the SELECT asks for read_at', async () => {
    const r = await service.notices(user);
    expect(r.data).toHaveLength(2);
    expect(r.data[0].readAt).toEqual(READ_AT);
    expect(r.data[1].readAt).toBeNull();
    const call = pool.query.mock.calls.find((c: any[]) => String(c[0]).includes('FROM notices n'));
    expect(call).toBeDefined();
    expect(String(call![0])).toContain('n.read_at');
  });

  it('a row with no read_at column value still renders readAt:null (never undefined)', async () => {
    pool.query.mockImplementation(async (sql: string) => {
      if (String(sql).includes('FROM notices n')) {
        return {
          rows: [
            {
              id: 'n1', title: 't', body: 'b', created_by: 'u1', created_at: READ_AT,
              target_scope: 'full_school', attachments: [], push_enabled: null, voice_call_enabled: null,
            },
          ],
        };
      }
      if (String(sql).includes('SELECT phone FROM users')) return { rows: [{ phone: '' }] };
      if (String(sql).includes('FROM students s')) return { rows: [] };
      return { rows: [] };
    });
    const r = await service.notices(user);
    expect(r.data[0]).toHaveProperty('readAt', null);
  });
});
