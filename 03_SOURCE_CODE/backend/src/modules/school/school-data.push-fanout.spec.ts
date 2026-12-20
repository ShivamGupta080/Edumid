import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';

/**
 * PUSH INFRASTRUCTURE (owner-approved "A+B", 2026-12-20) — notice → push hook.
 * A published voice-call notice must fan out to PushService, and a push
 * failure must NEVER fail (or slow) the notice create.
 */
describe('SchoolDataService.createNotice — voice-call push fan-out', () => {
  const user = { sub: 'u1', role: 'school_admin', vendor: null, client: 'c1' } as any;
  const NID = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
  let pool: { query: jest.Mock };
  let push: { notifyVoiceCall: jest.Mock };
  let service: SchoolDataService;

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    pool = {
      query: jest.fn().mockResolvedValue({
        rows: [
          {
            id: NID,
            title: 'School closed tomorrow',
            body: 'b',
            created_at: new Date(),
            target_scope: 'full_school',
            target_ids: [],
            attachments: [],
            push_enabled: true,
            voice_call_enabled: true,
          },
        ],
        rowCount: 1,
      }),
    };
    push = { notifyVoiceCall: jest.fn().mockResolvedValue({ sent: 1, failed: 0, skipped: 0 }) };
    service = new SchoolDataService(pool as unknown as Pool, undefined, undefined, push as any);
    (service as any).resolveWriteCampus = jest.fn().mockResolvedValue('c1');
  });

  afterEach(() => jest.restoreAllMocks());

  const tick = () => new Promise((r) => setImmediate(r));

  it('voice-call notice → PushService.notifyVoiceCall called with the notice audience', async () => {
    const r = await service.createNotice(user, {
      title: 'School closed tomorrow',
      pushEnabled: true,
      voiceCallEnabled: true,
      targetScope: 'class',
      targetIds: ['cccccccc-3333-4333-8333-cccccccccccc'],
    });
    await tick();
    expect(r.data.id).toBe(NID);
    expect(push.notifyVoiceCall).toHaveBeenCalledTimes(1);
    expect(push.notifyVoiceCall.mock.calls[0][0]).toEqual({
      clientId: 'c1',
      noticeId: NID,
      noticeTitle: 'School closed tomorrow',
      targetScope: 'full_school', // from the RETURNING row
      targetIds: [],
      pushEnabled: true,
      voiceCallEnabled: true,
    });
  });

  it('a push failure never fails the notice create', async () => {
    push.notifyVoiceCall.mockRejectedValue(new Error('push down'));
    const r = await service.createNotice(user, {
      title: 't',
      pushEnabled: true,
      voiceCallEnabled: true,
    });
    await tick();
    expect(r.data.id).toBe(NID);
    expect(push.notifyVoiceCall).toHaveBeenCalledTimes(1);
  });

  it('a notice with push OFF still returns 200 and the hook passes the flags through', async () => {
    pool.query.mockResolvedValue({
      rows: [
        {
          id: NID,
          title: 't',
          body: null,
          created_at: new Date(),
          target_scope: 'full_school',
          target_ids: [],
          attachments: [],
          push_enabled: false,
          voice_call_enabled: false,
        },
      ],
      rowCount: 1,
    });
    const r = await service.createNotice(user, { title: 't' });
    await tick();
    expect(r.data.pushEnabled).toBe(false);
    expect(push.notifyVoiceCall.mock.calls[0][0]).toMatchObject({
      pushEnabled: false,
      voiceCallEnabled: false,
    });
  });

  it('without a PushService (spec-friendly construction) createNotice still works', async () => {
    const plain = new SchoolDataService(pool as unknown as Pool);
    (plain as any).resolveWriteCampus = jest.fn().mockResolvedValue('c1');
    const r = await plain.createNotice(user, { title: 't', pushEnabled: true, voiceCallEnabled: true });
    expect(r.data.id).toBe(NID);
  });
});
