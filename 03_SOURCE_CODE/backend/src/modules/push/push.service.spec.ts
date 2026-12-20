import * as crypto from 'crypto';
import { Pool } from 'pg';

// `web-push` is mocked — the unit suite never talks to a real push service.
jest.mock('web-push', () => ({
  setVapidDetails: jest.fn(),
  sendNotification: jest.fn(),
  generateVAPIDKeys: jest.fn(),
}));
// eslint-disable-next-line @typescript-eslint/no-var-requires
const webpush = require('web-push') as {
  setVapidDetails: jest.Mock;
  sendNotification: jest.Mock;
};

import { PushService, FcmClient, loadServiceAccount, readPushConfig } from './push.service';

/**
 * PUSH INFRASTRUCTURE (owner-approved "A+B", 2026-12-20) — unit coverage.
 * Every assertion is on the REAL code path: the SQL sent to the pool, the
 * payload handed to web-push, and the FCM HTTP v1 body (global fetch mocked).
 */
describe('PushService — subscriptions + voice-call fan-out', () => {
  const user = { sub: 'u1', role: 'parent', vendor: null, client: 'c1' } as any;
  const SUB_ID = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
  const NOTICE_ID = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
  let pool: { query: jest.Mock };
  let service: PushService;
  let logs: string[];

  const ENV_KEYS = [
    'VAPID_PUBLIC_KEY',
    'VAPID_PRIVATE_KEY',
    'VAPID_SUBJECT',
    'FCM_SERVICE_ACCOUNT_JSON',
  ];
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    jest.clearAllMocks();
    for (const k of ENV_KEYS) {
      savedEnv[k] = process.env[k];
      delete process.env[k];
    }
    logs = [];
    jest.spyOn(console, 'log').mockImplementation((m?: any) => {
      logs.push(String(m));
    });
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    pool = { query: jest.fn() };
    service = new PushService(pool as unknown as Pool);
  });

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    jest.restoreAllMocks();
  });

  // ── config / honest logs ──────────────────────────────────────────────────
  it('GET /push/public-key with NO VAPID keys → key:null, enabled:false + honest log', async () => {
    const r = await service.publicKey();
    expect(r.data).toEqual({ key: null, enabled: false });
    expect(logs).toContain('push: web disabled (no VAPID keys)');
  });

  it('GET /push/public-key with VAPID keys → key returned, enabled:true', async () => {
    process.env.VAPID_PUBLIC_KEY = 'pub-key';
    process.env.VAPID_PRIVATE_KEY = 'priv-key';
    process.env.VAPID_SUBJECT = 'mailto:owner@edumid.in';
    const s2 = new PushService(pool as unknown as Pool);
    const r = await s2.publicKey();
    expect(r.data).toEqual({ key: 'pub-key', enabled: true });
    expect(webpush.setVapidDetails).toHaveBeenCalledWith(
      'mailto:owner@edumid.in',
      'pub-key',
      'priv-key',
    );
  });

  it('no service account → fcm disabled, honest log, no crash', () => {
    service.init();
    expect(logs).toContain('push: fcm disabled (no service account)');
  });

  it('FCM_SERVICE_ACCOUNT_JSON accepts a JSON string AND a file path', () => {
    const sa = { project_id: 'p1', client_email: 'a@b.c', private_key: 'k' };
    expect(loadServiceAccount(JSON.stringify(sa))).toEqual(sa);
    expect(loadServiceAccount(null)).toBeNull();
    expect(loadServiceAccount('C:/nope/missing.json')).toBeNull();
    expect(loadServiceAccount('{"broken":')).toBeNull();
    expect(readPushConfig().fcmServiceAccount).toBeNull();
  });

  // ── web subscribe / upsert ────────────────────────────────────────────────
  it('POST /push/subscribe upserts on the endpoint (same endpoint twice → 1 row)', async () => {
    pool.query.mockResolvedValue({ rows: [{ id: SUB_ID }], rowCount: 1 });
    const dto = {
      kind: 'web' as const,
      endpoint: 'https://push.example/abc',
      keys: { p256dh: 'P', auth: 'A' },
      deviceLabel: 'Chrome · Windows',
    };
    const first = await service.subscribe(user, dto);
    const second = await service.subscribe(user, dto);
    expect(first.data.id).toBe(SUB_ID);
    expect(second.data.id).toBe(SUB_ID);
    const calls = pool.query.mock.calls.filter((c: any[]) =>
      String(c[0]).includes('INSERT INTO push_subscriptions'),
    );
    expect(calls).toHaveLength(2);
    // Both writes hit the SAME unique endpoint → ON CONFLICT DO UPDATE, never a
    // second row (UNIQUE(endpoint) NULLS DISTINCT in migration 0080).
    for (const c of calls) {
      expect(c[0]).toContain('ON CONFLICT (endpoint) WHERE endpoint IS NOT NULL');
      expect(c[0]).toContain('DO UPDATE SET');
      expect(c[0]).toContain('active       = TRUE');
    }
    // Owner comes from the VERIFIED token, never the body.
    expect(calls[0][1][0]).toBe('u1');
    expect(calls[0][1][1]).toBe('c1');
  });

  it('POST /push/subscribe also accepts the browser PushSubscription JSON the Flutter lane posts', async () => {
    pool.query.mockResolvedValue({ rows: [{ id: SUB_ID }], rowCount: 1 });
    const r = await service.subscribe(user, {
      subscription: {
        endpoint: 'https://push.example/nested',
        expirationTime: null,
        keys: { p256dh: 'PN', auth: 'AN' },
      },
      deviceLabel: 'Chrome · Android',
    } as any);
    expect(r.data.id).toBe(SUB_ID);
    const c = pool.query.mock.calls[0];
    expect(c[1]).toEqual([
      'u1',
      'c1',
      'https://push.example/nested',
      'PN',
      'AN',
      'Chrome · Android',
    ]);
  });

  it('POST /push/subscribe rejects a body without the push keys', async () => {
    await expect(
      service.subscribe(user, { endpoint: 'https://x', keys: { p256dh: '', auth: '' } } as any),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('POST /push/device upserts the FCM token (same token twice → 1 row)', async () => {
    pool.query.mockResolvedValue({ rows: [{ id: SUB_ID }], rowCount: 1 });
    await service.registerDevice(user, { kind: 'android', token: 'tok-1' });
    const c = pool.query.mock.calls[0];
    expect(c[0]).toContain('ON CONFLICT (fcm_token) WHERE fcm_token IS NOT NULL');
    expect(c[1]).toEqual(['u1', 'c1', 'android', 'tok-1', null]);
  });

  // ── unsubscribe / delete (own rows only) ──────────────────────────────────
  it('POST /push/unsubscribe returns the updated count', async () => {
    pool.query.mockResolvedValue({ rows: [], rowCount: 2 });
    const r = await service.unsubscribe(user, { endpoint: 'https://push.example/abc' });
    expect(r.data.updated).toBe(2);
    expect(pool.query.mock.calls[0][0]).toContain('user_id = $1');
    expect(pool.query.mock.calls[0][1]).toEqual(['u1', 'https://push.example/abc', null]);
  });

  it('POST /push/unsubscribe without endpoint or token → 400 VALIDATION', async () => {
    await expect(service.unsubscribe(user, {})).rejects.toMatchObject({
      response: { code: 'VALIDATION' },
    });
  });

  it('DELETE /push/subscriptions/:id of ANOTHER user → 404 (never 403, no id oracle)', async () => {
    pool.query.mockResolvedValue({ rows: [], rowCount: 0 });
    await expect(service.deleteSubscription(user, SUB_ID)).rejects.toMatchObject({
      response: { code: 'PUSH_SUBSCRIPTION_NOT_FOUND' },
    });
    // Scoped on BOTH id and the caller's own user_id.
    expect(pool.query.mock.calls[0][1]).toEqual([SUB_ID, 'u1']);
  });

  // ── notice fan-out → WEB PUSH payload shape ──────────────────────────────
  it('notice create (voiceCallEnabled) → web push sent with the exact payload', async () => {
    process.env.VAPID_PUBLIC_KEY = 'pub-key';
    process.env.VAPID_PRIVATE_KEY = 'priv-key';
    const s2 = new PushService(pool as unknown as Pool);
    webpush.sendNotification.mockResolvedValue({ statusCode: 201 });

    pool.query.mockImplementation(async (sql: string) => {
      if (String(sql).includes('AS uid')) return { rows: [{ uid: 'u1' }] };
      if (String(sql).includes('SELECT name FROM clients')) return { rows: [{ name: 'Demo School' }] };
      if (String(sql).includes('FROM push_subscriptions')) {
        return {
          rows: [
            {
              id: SUB_ID,
              user_id: 'u1',
              kind: 'web',
              endpoint: 'https://push.example/abc',
              p256dh: 'P',
              auth: 'A',
              fcm_token: null,
            },
          ],
        };
      }
      return { rows: [] };
    });

    const out = await s2.notifyVoiceCall({
      clientId: 'c1',
      noticeId: NOTICE_ID,
      noticeTitle: 'School closed tomorrow',
      targetScope: 'full_school',
      targetIds: [],
      pushEnabled: true,
      voiceCallEnabled: true,
    });

    expect(out.sent).toBe(1);
    expect(webpush.sendNotification).toHaveBeenCalledTimes(1);
    const [sub, rawPayload, opts] = webpush.sendNotification.mock.calls[0];
    expect(sub).toEqual({
      endpoint: 'https://push.example/abc',
      keys: { p256dh: 'P', auth: 'A' },
    });
    const payload = JSON.parse(rawPayload);
    expect(payload).toEqual({
      type: 'voice_call',
      noticeId: NOTICE_ID,
      title: 'Demo School · Important call from EdumID',
      body: 'School closed tomorrow',
      school: 'Demo School',
      noticeTitle: 'School closed tomorrow',
      url: '/',
      tag: `notice-${NOTICE_ID}`,
    });
    expect(opts).toEqual({ TTL: 300 });
  });

  it('notice with push/voice OFF → no send at all', async () => {
    const out = await service.notifyVoiceCall({
      clientId: 'c1',
      noticeId: NOTICE_ID,
      noticeTitle: 't',
      targetScope: 'full_school',
      targetIds: [],
      pushEnabled: true,
      voiceCallEnabled: false,
    });
    expect(out).toMatchObject({ sent: 0, reason: 'push_not_requested' });
    expect(webpush.sendNotification).not.toHaveBeenCalled();
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('web push 410 Gone → that subscription is deactivated (cleanup)', async () => {
    process.env.VAPID_PUBLIC_KEY = 'pub-key';
    process.env.VAPID_PRIVATE_KEY = 'priv-key';
    const s2 = new PushService(pool as unknown as Pool);
    webpush.sendNotification.mockRejectedValue(Object.assign(new Error('gone'), { statusCode: 410 }));

    pool.query.mockImplementation(async (sql: string) => {
      if (String(sql).includes('AS uid')) return { rows: [{ uid: 'u1' }] };
      if (String(sql).includes('SELECT name FROM clients')) return { rows: [{ name: 'S' }] };
      if (String(sql).includes('FROM push_subscriptions')) {
        return {
          rows: [
            { id: SUB_ID, user_id: 'u1', kind: 'web', endpoint: 'e', p256dh: 'p', auth: 'a', fcm_token: null },
          ],
        };
      }
      return { rows: [], rowCount: 1 };
    });

    const out = await s2.notifyVoiceCall({
      clientId: 'c1',
      noticeId: NOTICE_ID,
      noticeTitle: 't',
      targetScope: 'full_school',
      targetIds: [],
      pushEnabled: true,
      voiceCallEnabled: true,
    });
    expect(out.sent).toBe(0);
    expect(out.skipped).toBe(1);
    const upd = pool.query.mock.calls.find((c: any[]) =>
      String(c[0]).includes('SET active = FALSE'),
    );
    expect(upd).toBeDefined();
    expect(upd[1]).toEqual([SUB_ID]);
  });

  // ── FCM ──────────────────────────────────────────────────────────────────
  it('FCM disabled → android subscription skipped, honest log, no throw', async () => {
    pool.query.mockImplementation(async (sql: string) => {
      if (String(sql).includes('AS uid')) return { rows: [{ uid: 'u1' }] };
      if (String(sql).includes('SELECT name FROM clients')) return { rows: [{ name: 'S' }] };
      if (String(sql).includes('FROM push_subscriptions')) {
        return {
          rows: [
            { id: SUB_ID, user_id: 'u1', kind: 'android', endpoint: null, p256dh: null, auth: null, fcm_token: 'tok' },
          ],
        };
      }
      return { rows: [] };
    });
    const out = await service.notifyVoiceCall({
      clientId: 'c1',
      noticeId: NOTICE_ID,
      noticeTitle: 't',
      targetScope: 'full_school',
      targetIds: [],
      pushEnabled: true,
      voiceCallEnabled: true,
    });
    expect(out).toMatchObject({ sent: 0, failed: 0, skipped: 1 });
    expect(logs).toContain('push: fcm disabled (no service account)');
  });

  it('FCM UNREGISTERED → token deactivated (cleanup)', async () => {
    const { privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    process.env.FCM_SERVICE_ACCOUNT_JSON = JSON.stringify({
      project_id: 'edumid-test',
      client_email: 'svc@edumid-test.iam.gserviceaccount.com',
      private_key: privateKey,
      token_uri: 'https://oauth2.googleapis.com/token',
    });

    const fetchMock = jest.fn(async (url: string, _init?: any) => {
      if (String(url).includes('oauth2')) {
        return { ok: true, json: async () => ({ access_token: 'at', expires_in: 3600 }) } as any;
      }
      return {
        ok: false,
        status: 404,
        text: async () => '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}',
      } as any;
    });
    (globalThis as any).fetch = fetchMock;

    const s2 = new PushService(pool as unknown as Pool);
    pool.query.mockImplementation(async (sql: string) => {
      if (String(sql).includes('AS uid')) return { rows: [{ uid: 'u1' }] };
      if (String(sql).includes('SELECT name FROM clients')) return { rows: [{ name: 'S' }] };
      if (String(sql).includes('FROM push_subscriptions')) {
        return {
          rows: [
            { id: SUB_ID, user_id: 'u1', kind: 'android', endpoint: null, p256dh: null, auth: null, fcm_token: 'tok' },
          ],
        };
      }
      return { rows: [], rowCount: 1 };
    });

    const out = await s2.notifyVoiceCall({
      clientId: 'c1',
      noticeId: NOTICE_ID,
      noticeTitle: 'School closed',
      targetScope: 'full_school',
      targetIds: [],
      pushEnabled: true,
      voiceCallEnabled: true,
    });

    expect(out).toMatchObject({ sent: 0, skipped: 1 });
    const sendCall = fetchMock.mock.calls.find((c: any[]) =>
      String(c[0]).includes('messages:send'),
    );
    expect(sendCall).toBeDefined();
    const body = JSON.parse((sendCall![1] as any).body);
    // DATA-ONLY: no `notification` block (the native full-screen intent owns it).
    expect(body.message.notification).toBeUndefined();
    expect(body.message.data).toEqual({
      type: 'voice_call',
      noticeId: NOTICE_ID,
      title: 'S · Important call from EdumID',
      body: 'School closed',
      school: 'S',
      schoolName: 'S',
      noticeTitle: 'School closed',
    });
    expect(body.message.android).toEqual({ priority: 'high', ttl: '300s' });
    const upd = pool.query.mock.calls.find((c: any[]) =>
      String(c[0]).includes('SET active = FALSE'),
    );
    expect(upd).toBeDefined();
  });

  it('FcmClient signs an RS256 JWT and posts a data-only message', async () => {
    const { privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const calls: any[] = [];
    const fetchMock = jest.fn(async (url: string, init: any) => {
      calls.push({ url, init });
      if (String(url).includes('oauth2')) {
        return { ok: true, json: async () => ({ access_token: 'at', expires_in: 3600 }) } as any;
      }
      return { ok: true, status: 200 } as any;
    });
    const client = new FcmClient(
      { project_id: 'proj-1', client_email: 'svc@x', private_key: privateKey },
      fetchMock as any,
    );
    const out = await client.send('tok', { type: 'voice_call' });
    expect(out.ok).toBe(true);
    expect(calls[0].url).toContain('oauth2.googleapis.com/token');
    expect(String(calls[0].init.body)).toContain('grant_type=urn%3Aietf%3Aparams%3Aoauth');
    expect(calls[1].url).toBe('https://fcm.googleapis.com/v1/projects/proj-1/messages:send');
    expect(calls[1].init.headers.Authorization).toBe('Bearer at');
  });

  // ── POST /push/test ──────────────────────────────────────────────────────
  it('POST /push/test only touches the caller OWN subscriptions', async () => {
    process.env.VAPID_PUBLIC_KEY = 'pub-key';
    process.env.VAPID_PRIVATE_KEY = 'priv-key';
    const s2 = new PushService(pool as unknown as Pool);
    webpush.sendNotification.mockResolvedValue({ statusCode: 201 });
    pool.query.mockImplementation(async (sql: string) => {
      if (String(sql).includes('SELECT name FROM clients')) {
        return { rows: [{ name: 'Demo School' }] };
      }
      if (String(sql).includes('FROM push_subscriptions')) {
        return {
          rows: [
            { id: SUB_ID, user_id: 'u1', kind: 'web', endpoint: 'e', p256dh: 'p', auth: 'a', fcm_token: null },
          ],
        };
      }
      return { rows: [] };
    });
    const out = await s2.test(user);
    expect(out.sent).toBe(1);
    const subsCall = pool.query.mock.calls.find((c: any[]) =>
      String(c[0]).includes('FROM push_subscriptions'),
    );
    // Only the CALLER's own subscriptions.
    expect(subsCall![1]).toEqual([['u1']]);
    const payload = JSON.parse(webpush.sendNotification.mock.calls[0][1]);
    expect(payload.type).toBe('test');
    // Owner ruling (2026-12-20): the test push names the school too.
    expect(payload.title).toBe('Demo School · Push test');
    expect(payload.school).toBe('Demo School');
  });

  // ── SCOPE → recipient resolution (owner ruling 2026-12-20) ────────────────
  describe('recipientUserIds — scope semantics', () => {
    const CID = 'c1';
    const sqlOf = () => String(pool.query.mock.calls[0][0]);

    it('teacher scope joins user_roles→roles and filters key=teacher (active users only)', async () => {
      pool.query.mockResolvedValue({ rows: [{ uid: 't1' }] });
      const ids = await service.recipientUserIds(CID, 'teacher', []);
      expect(ids).toEqual(['t1']);
      const sql = sqlOf();
      expect(sql).toContain('JOIN user_roles ur ON ur.user_id = u.id');
      expect(sql).toContain('JOIN roles r ON r.id = ur.role_id');
      expect(sql).toContain('AND r.key = $2::text');
      expect(sql).toContain("u.status = 'active' AND u.deleted_at IS NULL");
      // Empty target list = ALL teachers of the campus (never every user).
      expect(sql).toContain('cardinality($3::text[]) = 0');
      expect(pool.query.mock.calls[0][1]).toEqual([CID, 'teacher', []]);
    });

    it('staff scope filters key=staff (never teacher, never every user)', async () => {
      pool.query.mockResolvedValue({ rows: [{ uid: 's1' }] });
      const ids = await service.recipientUserIds(CID, 'staff', []);
      expect(ids).toEqual(['s1']);
      expect(sqlOf()).toContain('AND r.key = $2::text');
      expect(pool.query.mock.calls[0][1]).toEqual([CID, 'staff', []]);
    });

    it('teacher scope with explicit target_ids narrows to those users', async () => {
      const t = ['aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa'];
      pool.query.mockResolvedValue({ rows: [{ uid: t[0] }] });
      const ids = await service.recipientUserIds(CID, 'teacher', t);
      expect(ids).toEqual(t);
      expect(sqlOf()).toContain('u.id::text = ANY($3::text[])');
      expect(pool.query.mock.calls[0][1]).toEqual([CID, 'teacher', t]);
    });

    it('full_school scope is unchanged: every active user of the campus', async () => {
      pool.query.mockResolvedValue({ rows: [{ uid: 'u1' }, { uid: 'u2' }] });
      const ids = await service.recipientUserIds(CID, 'full_school', []);
      expect(ids).toHaveLength(2);
      const sql = sqlOf();
      expect(sql).toContain("$2::text = 'full_school' AND u.client_id = $1::uuid");
      expect(pool.query.mock.calls[0][1]).toEqual([CID, 'full_school', []]);
    });

    it('student scope is unchanged: student accounts + their parents', async () => {
      pool.query.mockResolvedValue({ rows: [{ uid: 'st1' }, { uid: 'pa1' }] });
      const ids = await service.recipientUserIds(CID, 'student', ['aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa']);
      expect(ids).toEqual(['st1', 'pa1']);
      const sql = sqlOf();
      expect(sql).toContain('SELECT s.user_id AS uid FROM students s');
      expect(sql).toContain('SELECT s.parent_user_id AS uid FROM students s');
    });

    // Bug #2 (owner ruling): an EMPTY target list on `student` means "all students
    // and their parents" — the compose screen's "All students" mode sends no ids.
    it('student scope with EMPTY target_ids → all students + parents (no id filter)', async () => {
      pool.query.mockResolvedValue({ rows: [{ uid: 'st1' }, { uid: 'pa1' }, { uid: 'st2' }] });
      const ids = await service.recipientUserIds(CID, 'student', []);
      expect(ids).toEqual(['st1', 'pa1', 'st2']);
      const sql = sqlOf();
      const opt = 'AND (cardinality($3::text[]) = 0 OR s.id::text = ANY($3::text[]))';
      // Both student branches are optional; the hard condition must be gone.
      expect(sql.split(opt)).toHaveLength(3);
      expect(sql).not.toContain('AND s.id::text = ANY($3::text[])');
      expect(pool.query.mock.calls[0][1]).toEqual([CID, 'student', []]);
    });

    it('student scope with target_ids still narrows to those students', async () => {
      const t = ['aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa'];
      pool.query.mockResolvedValue({ rows: [{ uid: 'st1' }] });
      const ids = await service.recipientUserIds(CID, 'student', t);
      expect(ids).toEqual(['st1']);
      expect(sqlOf()).toContain('AND (cardinality($3::text[]) = 0 OR s.id::text = ANY($3::text[]))');
      expect(pool.query.mock.calls[0][1]).toEqual([CID, 'student', t]);
    });

    it('class scope keeps class ids REQUIRED (empty list = no recipients)', async () => {
      pool.query.mockResolvedValue({ rows: [] });
      const ids = await service.recipientUserIds(CID, 'class', []);
      expect(ids).toEqual([]);
      const sql = sqlOf();
      expect(sql).toContain('AND s.class_id::text = ANY($3::text[])');
      expect(sql).not.toContain('cardinality($3::text[]) = 0 OR s.class_id');
    });

    it('class scope is unchanged: students + parents + user_classes', async () => {
      pool.query.mockResolvedValue({ rows: [{ uid: 'x' }] });
      await service.recipientUserIds(CID, 'class', ['aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa']);
      const sql = sqlOf();
      expect(sql).toContain('FROM user_classes uc');
      expect(sql).toContain('SELECT s.parent_user_id AS uid FROM students s');
    });

    it('unknown scope → no branch matches → 0 recipients (never a campus-wide send)', async () => {
      pool.query.mockResolvedValue({ rows: [] });
      const ids = await service.recipientUserIds(CID, 'everyone_please', []);
      expect(ids).toEqual([]);
    });

    it('malformed target_ids (non-strings) are dropped before the query', async () => {
      pool.query.mockResolvedValue({ rows: [] });
      await service.recipientUserIds(CID, 'teacher', [123 as any, null as any]);
      expect(pool.query.mock.calls[0][1]).toEqual([CID, 'teacher', []]);
    });

    // ── deleted / inactive USER must never become a recipient ──────────────
    // Owner ruling (2026-12-20): a user deleted from the school record (soft or
    // hard) or deactivated gets NO notification — students.deleted_at alone was
    // not enough (the student row can stay while the login dies).
    it('student scope: BOTH branches join users and require an alive user', async () => {
      pool.query.mockResolvedValue({ rows: [{ uid: 'st1' }] });
      await service.recipientUserIds(CID, 'student', []);
      const sql = sqlOf();
      expect(sql).toContain('SELECT s.user_id AS uid FROM students s');
      expect(sql).toContain('SELECT s.parent_user_id AS uid FROM students s');
      expect(sql).toContain('JOIN users u ON u.id = s.user_id');
      expect(sql).toContain('JOIN users u ON u.id = s.parent_user_id');
      // full_school + 2 student + 2 class + user_classes + teacher/staff = 7 alive filters
      expect(sql.split("u.status = 'active' AND u.deleted_at IS NULL")).toHaveLength(8);
    });

    it('class scope: student user, parent user AND user_classes all require an alive user', async () => {
      pool.query.mockResolvedValue({ rows: [] });
      await service.recipientUserIds(CID, 'class', ['aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa']);
      const sql = sqlOf();
      expect(sql).toContain('JOIN users u ON u.id = s.user_id');
      expect(sql).toContain('JOIN users u ON u.id = s.parent_user_id');
      expect(sql).toContain('JOIN users u ON u.id = uc.user_id');
      expect(sql.split("u.status = 'active' AND u.deleted_at IS NULL")).toHaveLength(8);
    });

    it('full_school / teacher / staff keep their own alive filter (untouched)', async () => {
      pool.query.mockResolvedValue({ rows: [] });
      await service.recipientUserIds(CID, 'full_school', []);
      const sql = sqlOf();
      expect(sql).toContain("$2::text = 'full_school' AND u.client_id = $1::uuid");
      expect(sql).toContain("AND r.key = $2::text");
      expect(sql).toContain("u.status = 'active' AND u.deleted_at IS NULL");
    });
  });

  // ── sendToUsers: a deleted/inactive user is never pushed to ───────────────
  it('sendToUsers SELECT joins users and requires status=active + deleted_at IS NULL', async () => {
    process.env.VAPID_PUBLIC_KEY = 'pub-key';
    process.env.VAPID_PRIVATE_KEY = 'priv-key';
    const s2 = new PushService(pool as unknown as Pool);
    webpush.sendNotification.mockResolvedValue({ statusCode: 201 });
    pool.query.mockImplementation(async (sql: string) => {
      if (String(sql).includes('AS uid')) return { rows: [{ uid: 'u1' }] };
      if (String(sql).includes('SELECT name FROM clients')) return { rows: [{ name: 'S' }] };
      if (String(sql).includes('FROM push_subscriptions')) {
        return {
          rows: [
            { id: SUB_ID, user_id: 'u1', kind: 'web', endpoint: 'e', p256dh: 'p', auth: 'a', fcm_token: null },
          ],
        };
      }
      return { rows: [] };
    });

    await s2.notifyVoiceCall({
      clientId: 'c1',
      noticeId: NOTICE_ID,
      noticeTitle: 't',
      targetScope: 'full_school',
      targetIds: [],
      pushEnabled: true,
      voiceCallEnabled: true,
    });

    const subsCall = pool.query.mock.calls.find((c: any[]) =>
      String(c[0]).includes('FROM push_subscriptions'),
    );
    const sql = String(subsCall![0]);
    expect(sql).toContain('JOIN users u ON u.id = ps.user_id');
    expect(sql).toContain("u.status = 'active'");
    expect(sql).toContain('u.deleted_at IS NULL');
    // Still scoped to the resolved recipients and still only active rows.
    expect(sql).toContain('ps.user_id = ANY($1::uuid[])');
    expect(sql).toContain('ps.active IS TRUE');
    expect(subsCall![1]).toEqual([['u1']]);
  });

  it('a subscription whose user is deleted/inactive → DB returns no row → 0 sends', async () => {
    process.env.VAPID_PUBLIC_KEY = 'pub-key';
    process.env.VAPID_PRIVATE_KEY = 'priv-key';
    const s2 = new PushService(pool as unknown as Pool);
    webpush.sendNotification.mockResolvedValue({ statusCode: 201 });
    pool.query.mockImplementation(async (sql: string) => {
      if (String(sql).includes('AS uid')) return { rows: [{ uid: 'deleted-user' }] };
      if (String(sql).includes('SELECT name FROM clients')) return { rows: [{ name: 'S' }] };
      // The JOIN + alive filter drops the row: the deleted user has no live row.
      if (String(sql).includes('FROM push_subscriptions')) {
        expect(String(sql)).toContain('JOIN users u ON u.id = ps.user_id');
        return { rows: [] };
      }
      return { rows: [] };
    });

    const out = await s2.notifyVoiceCall({
      clientId: 'c1',
      noticeId: NOTICE_ID,
      noticeTitle: 't',
      targetScope: 'full_school',
      targetIds: [],
      pushEnabled: true,
      voiceCallEnabled: true,
    });
    expect(out).toMatchObject({ sent: 0, failed: 0, skipped: 0 });
    expect(webpush.sendNotification).not.toHaveBeenCalled();
  });
});
