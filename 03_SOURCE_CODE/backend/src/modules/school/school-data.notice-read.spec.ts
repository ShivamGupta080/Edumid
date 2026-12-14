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
  // D-12 guards require UUID-format :id — use real UUIDs for notice fixtures.
  const NID = '11111111-1111-4111-8111-111111111111';
  const NX  = '99999999-9999-4999-8999-999999999999';

  beforeEach(() => {
    pool = {
      query: jest.fn().mockResolvedValue({ rows: [{ id: NID, read_at: new Date() }], rowCount: 1 }),
    } as any;
    service = new SchoolDataService(pool as unknown as Pool);
    (service as any).resolveClient = jest.fn().mockResolvedValue('c1');
  });

  it('marks one notice read, tenant-scoped (campus-set)', async () => {
    const r = await service.markNoticeRead(user, NID);
    expect(r.data.id).toBe(NID);
    // P1-6 cross-campus: the notice is scoped to the caller's allowed campus SET
    // (client_id = ANY($2::uuid[])), not a single client_id literal. A single-campus
    // caller resolves to ['c1'] — same isolation, now a campus SET.
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('UPDATE notices'));
    expect(call).toBeDefined();
    // P1-6 cross-campus: the notice is scoped to the caller's allowed campus SET
    // (client_id = ANY($2::uuid[])), not a single client_id literal. A single-campus
    // caller resolves to ['c1'] — same isolation, now a campus SET.
    expect(call[0]).toContain('client_id = ANY($2::uuid[])');
    expect(call[1]).toEqual([NID, ['c1']]);
  });

  it('rejects when the notice is not found / not owned', async () => {
    pool.query.mockResolvedValue({ rows: [], rowCount: 0 });
    await expect(service.markNoticeRead(user, NX)).rejects.toMatchObject({
      response: { code: 'NOTICE_NOT_FOUND' },
    });
  });

  it('projects readAt in the notices list (null when unread)', async () => {
    pool.query.mockResolvedValue({
      rows: [
        { id: NID, title: 't', body: 'b', created_at: new Date(), read_at: new Date() },
        { id: 'n2', title: 't2', body: 'b2', created_at: new Date(), read_at: null },
      ],
    });
    const r = await service.notices(user);
    expect(r.data).toHaveLength(2);
    expect(r.data[0].readAt).toBeTruthy();
    expect(r.data[1].readAt).toBeNull();
  });

  it('projects targetScope/targetIds/attachments in the list (defaults when absent)', async () => {
    pool.query.mockResolvedValue({
      rows: [
        {
          id: NID, title: 't', body: 'b', created_at: new Date(), read_at: null,
          target_scope: 'class',
          target_ids: ['11111111-1111-4111-8111-111111111112'],
          attachments: [{ type: 'image', assetId: 'uploads/x.png' }],
        },
        {
          id: 'n2', title: 't2', body: 'b2', created_at: new Date(), read_at: null,
          target_scope: null, target_ids: null, attachments: null,
        },
      ],
    });
    const r = await service.notices(user);
    expect(r.data[0].targetScope).toBe('class');
    expect(r.data[0].targetIds).toEqual(['11111111-1111-4111-8111-111111111112']);
    expect(r.data[0].attachments).toEqual([{ type: 'image', assetId: 'uploads/x.png' }]);
    // Absent columns → documented defaults, never null.
    expect(r.data[1].targetScope).toBe('full_school');
    expect(r.data[1].targetIds).toEqual([]);
    expect(r.data[1].attachments).toEqual([]);
    // The list SELECT must actually request the new PR21 columns.
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM notices'));
    expect(call).toBeDefined();
    expect(call[0]).toContain('target_scope');
    expect(call[0]).toContain('target_ids');
    expect(call[0]).toContain('attachments');
    expect(call[0]).toContain('push_enabled');
    expect(call[0]).toContain('voice_call_enabled');
  });

  it('persists push/voice-call flags on create (default false when absent)', async () => {
    (service as any).resolveWriteCampus = jest.fn().mockResolvedValue('c1');
    pool.query.mockResolvedValue({
      rows: [{
        id: NID, title: 't', body: 'b', created_at: new Date(),
        target_scope: 'class', target_ids: [], attachments: [],
        push_enabled: true, voice_call_enabled: true,
      }],
    });
    const r = await service.createNotice(user, { title: 't', pushEnabled: true, voiceCallEnabled: true });
    expect(r.data.pushEnabled).toBe(true);
    expect(r.data.voiceCallEnabled).toBe(true);
    const ins = pool.query.mock.calls.find((c: any[]) => c[0].includes('INSERT INTO notices'));
    expect(ins).toBeDefined();
    expect(ins[0]).toContain('push_enabled');
    expect(ins[0]).toContain('voice_call_enabled');
    expect(ins[1]).toContain(true); // push param
    expect(ins[1]).toContain(true); // voice param
  });

  it('projects the flags in the list (false defaults when absent)', async () => {
    pool.query.mockResolvedValue({
      rows: [
        { id: NID, title: 't', body: 'b', created_at: new Date(), read_at: null,
          target_scope: 'full_school', target_ids: [], attachments: [],
          push_enabled: true, voice_call_enabled: false },
        { id: 'n2', title: 't2', body: 'b2', created_at: new Date(), read_at: null,
          target_scope: null, target_ids: null, attachments: null,
          push_enabled: null, voice_call_enabled: null },
      ],
    });
    const r = await service.notices(user);
    expect(r.data[0].pushEnabled).toBe(true);
    expect(r.data[0].voiceCallEnabled).toBe(false);
    // Absent columns → documented defaults, never null.
    expect(r.data[1].pushEnabled).toBe(false);
    expect(r.data[1].voiceCallEnabled).toBe(false);
  });
});
