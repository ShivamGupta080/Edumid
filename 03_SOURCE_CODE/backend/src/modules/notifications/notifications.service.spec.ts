import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';

/**
 * Notifications service specs (C55) — mock the pg pool and assert on the SQL +
 * params the service issues (same style as attendance.service.spec.ts).
 *
 * Covered here:
 *  • in_app is ALWAYS created (mandatory, C55), even when the event offers only
 *    another channel.
 *  • whatsapp requires explicit consent (C55).
 *  • sms is restricted to its C55 categories.
 *  • user preferences are honoured (an explicit enabled=false opts out).
 *  • dispatch retries up to max_attempts then terminally fails; delivery logs
 *    are recorded per attempt.
 *  • scoping: a user reads/marks only their OWN notifications.
 */
describe('NotificationsService', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ? r.rows.length : 0) };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query, calls };
  }

  const user = { sub: 'user-1', role: 'teacher', vendor: null, client: 'client-1' };
  const admin = { sub: 'admin-1', role: 'super_admin', vendor: null, client: null };

  /** The channel fan-out INSERT — unnest over (user_id[], channel[]). */
  const channelInsert = (calls: { sql: string; params: any[] }[]) =>
    calls.find((c) => c.sql.includes('INTO notifications') && c.sql.includes('$2::varchar[]'));
  /** The mandatory in_app INSERT — unnest over user_id[] only. */
  const inAppInsert = (calls: { sql: string; params: any[] }[]) =>
    calls.find(
      (c) =>
        c.sql.includes('INTO notifications') &&
        c.sql.includes('unnest($1::uuid[])') &&
        !c.sql.includes('$2::varchar[]'),
    );

  const eventHandler = (channels: string, category: string, eventKey = 'proof.sent') =>
    (sql: string) =>
      sql.includes('FROM notification_events')
        ? {
            rows: [{
              event_key: eventKey,
              category,
              channels,
              title_template: 'T',
              body_template: 'B',
            }],
          }
        : undefined;

  const consentHandler = (optIn: boolean) =>
    (sql: string) =>
      sql.includes('FROM users WHERE id = ANY')
        ? { rows: [{ id: 'user-1', whatsapp_opt_in: optIn }] }
        : undefined;

  const inAppId = (id: string) =>
    (sql: string) =>
      sql.includes('INTO notifications') &&
      sql.includes('unnest($1::uuid[])') &&
      !sql.includes('$2::varchar[]')
        ? { rows: [{ id }], rowCount: 1 }
        : undefined;

  const channelId = (id: string) =>
    (sql: string) =>
      sql.includes('INTO notifications') && sql.includes('$2::varchar[]')
        ? { rows: [{ id }], rowCount: 1 }
        : undefined;

  it('send ALWAYS creates the in_app row (mandatory C55), plus gated channels', async () => {
    const pool = mockPool([
      eventHandler('in_app,email', 'proof'),
      consentHandler(false),   // no whatsapp consent
      inAppId('n-app-1'),
      channelId('n-email-1'),
    ]);
    const svc = new NotificationsService(pool as any);
    const res = await svc.send(user, { event_key: 'proof.sent', user_ids: ['user-1'] });

    const inApp = inAppInsert(pool.calls)!;
    expect(inApp).toBeDefined();
    expect(inApp.sql).toContain("'in_app'");
    expect(inApp.params[0]).toContain('user-1'); // recipients array (unnest $1)
    expect(inApp.params[1]).toBe('client-1');

    const fan = channelInsert(pool.calls)!;
    expect(fan).toBeDefined();
    expect(fan.params[1]).toContain('email');
    expect(fan.params[1]).not.toContain('whatsapp'); // no consent
    expect(res.data.notification_ids).toEqual(expect.arrayContaining(['n-app-1']));
  });

  it('send requires whatsapp consent — without it no whatsapp row is created', async () => {
    const pool = mockPool([
      eventHandler('in_app,whatsapp', 'account_event'),
      consentHandler(false), // NO consent
      inAppId('n-app-1'),
      channelId('n-wa-1'),
    ]);
    const svc = new NotificationsService(pool as any);
    await svc.send(user, { event_key: 'account.changed', user_ids: ['user-1'] });

    expect(channelInsert(pool.calls)).toBeUndefined(); // nothing beyond in_app allowed
    expect(inAppInsert(pool.calls)).toBeDefined();     // mandatory surface still written
  });

  it('send creates a whatsapp row when consent is present', async () => {
    const pool = mockPool([
      eventHandler('in_app,whatsapp', 'account_event'),
      consentHandler(true), // consented
      inAppId('n-app-1'),
      channelId('n-wa-1'),
    ]);
    const svc = new NotificationsService(pool as any);
    await svc.send(user, { event_key: 'account.changed', user_ids: ['user-1'] });

    const fan = channelInsert(pool.calls)!;
    expect(fan.params[1]).toContain('whatsapp');
  });

  it('sms is restricted to its C55 categories — rejected for a non-SMS category', async () => {
    const pool = mockPool([
      eventHandler('in_app,email,sms', 'approval'), // email allowed, SMS NOT (C55)
      consentHandler(false),
      inAppId('n-app-1'),
      channelId('n-mail-1'),
    ]);
    const svc = new NotificationsService(pool as any);
    await svc.send(user, { event_key: 'approval.granted', user_ids: ['user-1'] });

    const fan = channelInsert(pool.calls)!;
    expect(fan.params[1]).toContain('email');
    expect(fan.params[1]).not.toContain('sms');
  });

  it('sms IS created for an otp category (C55)', async () => {
    const pool = mockPool([
      eventHandler('in_app,sms', 'otp'),
      consentHandler(false),
      inAppId('n-app-1'),
      channelId('n-sms-1'),
    ]);
    const svc = new NotificationsService(pool as any);
    await svc.send(user, { event_key: 'otp.issued', user_ids: ['user-1'] });

    const fan = channelInsert(pool.calls)!;
    expect(fan.params[1]).toContain('sms');
  });

  it('honours user preferences — an explicit email=false opts the user OUT of email', async () => {
    const pool = mockPool([
      eventHandler('in_app,email', 'proof'),
      // user-1 has disabled email for this event
      (sql: string) =>
        sql.includes('FROM notification_preferences')
          ? { rows: [{ user_id: 'user-1', channel: 'email', enabled: false }] }
          : undefined,
      consentHandler(false),
      inAppId('n-app-1'),
      channelId('n-mail-1'),
    ]);
    const svc = new NotificationsService(pool as any);
    await svc.send(user, { event_key: 'proof.sent', user_ids: ['user-1'] });

    expect(channelInsert(pool.calls)).toBeUndefined(); // email opted out
    expect(inAppInsert(pool.calls)).toBeDefined();     // in_app unaffected (mandatory)
  });

  it('setPreference rejects disabling in_app (C55 mandatory)', async () => {
    const pool = mockPool([]);
    const svc = new NotificationsService(pool as any);
    await expect(
      svc.setPreference(user, { event_key: 'proof.sent', channel: 'in_app', enabled: false }),
    ).rejects.toThrow(BadRequestException);
  });

  it('setPreference rejects enabling sms for a non-SMS category (C55)', async () => {
    const pool = mockPool([eventHandler('in_app,email,sms', 'approval')]);
    const svc = new NotificationsService(pool as any);
    await expect(
      svc.setPreference(user, { event_key: 'approval.granted', channel: 'sms', enabled: true }),
    ).rejects.toThrow(BadRequestException);
  });

  it('setPreference enabling whatsapp requires the consent flag (C55)', async () => {
    const pool = mockPool([eventHandler('in_app,whatsapp', 'account_event')]);
    const svc = new NotificationsService(pool as any);
    await expect(
      svc.setPreference(user, { event_key: 'account.changed', channel: 'whatsapp', enabled: true }),
    ).rejects.toThrow(BadRequestException);
  });

  it('setPreference with whatsapp consent persists opt-in + upserts the preference', async () => {
    const pool = mockPool([
      eventHandler('in_app,whatsapp', 'account_event'),
      (sql: string) => (sql.includes('UPDATE users') ? { rows: [], rowCount: 1 } : undefined),
      (sql: string) =>
        sql.includes('INTO notification_preferences')
          ? {
              rows: [{
                event_key: 'account.changed', channel: 'whatsapp', enabled: true,
                updated_at: '2026-12-01T10:00:00Z',
              }],
            }
          : undefined,
    ]);
    const svc = new NotificationsService(pool as any);
    const res = await svc.setPreference(user, {
      event_key: 'account.changed', channel: 'whatsapp', enabled: true, whatsapp_consent: true,
    });
    expect(res.data.enabled).toBe(true);
    expect(pool.calls.some((c) => c.sql.includes('UPDATE users'))).toBe(true);
    expect(pool.calls.some((c) => c.sql.includes('ON CONFLICT (user_id, event_key, channel)'))).toBe(true);
  });

  it('dispatch is denied for a non-admin caller (C55 role permissions)', async () => {
    const pool = mockPool([]);
    const svc = new NotificationsService(pool as any);
    await expect(svc.dispatch(user, {})).rejects.toThrow(ForbiddenException);
  });

  it('dispatch delivers, increments attempts, records a delivery log', async () => {
    const past = new Date(Date.now() - 86400000).toISOString(); // a day ago → backoff due
    const pool = mockPool([
      (sql: string) =>
        sql.includes('FROM notifications') && sql.includes("status = 'pending'")
          ? {
              rows: [{
                id: 'n-1', channel: 'email', attempts: 0, max_attempts: 3,
                created_at: past, sent_at: null, delivered_at: null,
              }],
            }
          : undefined,
      (sql: string) => (sql.includes('INTO notification_delivery_logs') ? { rows: [], rowCount: 1 } : undefined),
      (sql: string) => (sql.includes("SET status = 'delivered'") ? { rows: [{ id: 'n-1' }] } : undefined),
    ]);
    const svc = new NotificationsService(pool as any);
    const res = await svc.dispatch(admin, {});

    expect(res.data.delivered).toBe(1);
    expect(res.data.failed).toBe(0);
    const logCall = pool.calls.find((c) => c.sql.includes('INTO notification_delivery_logs'))!;
    expect(logCall.params[2]).toBe('in_process_stub');
    expect(logCall.params[3]).toBe(1); // attempt ordinal
  });

  it('dispatch retries up to max_attempts then terminally fails', async () => {
    const past = new Date(Date.now() - 86400000).toISOString();
    let attemptsSoFar = 0; // stateful mock: reflects attempts written back by dispatch
    let failed = false;
    const pool = mockPool([
      (sql: string) =>
        sql.includes('FROM notifications') && sql.includes("status = 'pending'")
          ? {
              rows: [{
                id: 'n-1', channel: 'sms', attempts: attemptsSoFar, max_attempts: 2,
                created_at: past, sent_at: null, delivered_at: null,
              }],
            }
          : undefined,
      (sql: string) => (sql.includes('INTO notification_delivery_logs') ? { rows: [], rowCount: 1 } : undefined),
      // UPDATE ... SET attempts = $2, last_error = $3 (retry path)
      (sql: string) => {
        if (sql.includes('SET attempts = $2, last_error = $3')) {
          attemptsSoFar = 1;
          return { rows: [], rowCount: 1 };
        }
        return undefined;
      },
      // UPDATE ... SET status = 'failed' (terminal)
      (sql: string) => {
        if (sql.includes("SET status = 'failed'")) {
          failed = true;
          return { rows: [], rowCount: 1 };
        }
        return undefined;
      },
    ]);
    const svc = new NotificationsService(pool as any);

    // Provider stub always FAILS — exercises retry → terminal-failure path.
    jest
      .spyOn(svc as any, 'deliverViaProvider')
      .mockImplementation(async () => ({
        provider: 'in_process_stub',
        result: 'failed',
        detail: 'simulated provider failure',
      }));

    // Attempt 1 (< max_attempts 2) → retried, still pending, one delivery log.
    let res = await svc.dispatch(admin, {});
    expect(res.data.failed).toBe(0);
    expect(pool.calls.filter((c) => c.sql.includes('INTO notification_delivery_logs')).length).toBe(1);

    // Attempt 2 (== max_attempts) → terminally failed, second delivery log.
    pool.calls.length = 0;
    res = await svc.dispatch(admin, {});
    expect(res.data.failed).toBe(1);
    expect(failed).toBe(true);
    expect(pool.calls.filter((c) => c.sql.includes('INTO notification_delivery_logs')).length).toBe(1);

    jest.restoreAllMocks();
  });

  it('list returns only the caller OWN in-app notifications (scoping, C51)', async () => {
    const pool = mockPool([
      (sql: string) =>
        sql.includes('count(*)') && sql.includes('read_at IS NULL')
          ? { rows: [{ c: 0 }] }
          : undefined,
      (sql: string) =>
        sql.includes('FROM notifications') && !sql.includes('count(*)')
          ? {
              rows: [{
                id: 'n-1', event_key: 'proof.sent', title: 'T', body: 'B',
                status: 'delivered', read_at: null, created_at: '2026-12-01T09:00:00Z',
              }],
            }
          : undefined,
    ]);
    const svc = new NotificationsService(pool as any);
    const res = await svc.list(user, {});

    const select = pool.calls.find((c) => c.sql.includes('FROM notifications') && !c.sql.includes('count(*)'))!;
    expect(select.params[0]).toBe('user-1'); // OWN scope only
    expect(select.sql).toContain('n.user_id = $1');
    expect(select.sql).toContain("channel = 'in_app'");
    expect(res.data.notifications[0]).toMatchObject({ id: 'n-1', read: false });
  });

  it('markRead only updates the caller OWN notification (foreign id → 404)', async () => {
    // `notifications.id` is a uuid column, so the path id must be a real UUID to
    // exercise the ownership path (D-50: a malformed id 404s before any query).
    const FOREIGN = '44444444-4444-4444-8444-444444444444';
    const pool = mockPool([
      (sql: string) => (sql.includes('UPDATE notifications') ? { rows: [], rowCount: 0 } : undefined),
    ]);
    const svc = new NotificationsService(pool as any);
    await expect(svc.markRead(user, FOREIGN)).rejects.toThrow(NotFoundException);
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE notifications'))!;
    expect(upd.params[0]).toBe(FOREIGN);
    expect(upd.params[1]).toBe('user-1'); // scoped to caller
  });

  // D-50 — malformed-`:id` guard class: `notifications.id` is uuid, so a garbage
  // path id raised pg 22P02 → HTTP 500. Must 404 NOTIFICATION_NOT_FOUND with
  // ZERO queries (the code-only assertion would pass unfixed; the call count is
  // what proves the query path is closed).
  it('markRead rejects a malformed :id with 404 and NO pg query (was a 500 via pg 22P02)', async () => {
    const pool = mockPool([]);
    const svc = new NotificationsService(pool as any);
    const codeOf = async (p: Promise<unknown>) => {
      try { await p; return 'NO_THROW'; } catch (e: any) { return e?.response?.code ?? ''; }
    };
    expect(await codeOf(svc.markRead(user, 'not-a-uuid'))).toBe('NOTIFICATION_NOT_FOUND');
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('deliveryLogs is admin-only (C55 audit)', async () => {
    const pool = mockPool([]);
    const svc = new NotificationsService(pool as any);
    await expect(svc.deliveryLogs(user, {})).rejects.toThrow(ForbiddenException);
    const res = await svc.deliveryLogs(admin, { channel: 'email' });
    expect(res).toBeDefined();
  });
});
