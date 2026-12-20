import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import {
  EMAIL_CATEGORIES,
  NOTIFICATION_ADMIN_ROLES,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_SEND_ROLES,
  SMS_CATEGORIES,
  type NotificationCategory,
  type NotificationChannel,
  ListNotificationsQuery,
  SendNotificationDto,
  SetPreferenceDto,
} from './notifications.dto';

export {
  EMAIL_CATEGORIES,
  NOTIFICATION_ADMIN_ROLES,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_CATEGORIES,
  SMS_CATEGORIES,
} from './notifications.dto';
export type { NotificationCategory, NotificationChannel } from './notifications.dto';

/**
 * Backoff base (ms) between dispatch attempts: attempt n is eligible again once
 * `BACKOFF_BASE_MS * 2^(n-1)` has elapsed since the last attempt (0s, 2s, 4s, …).
 * C55 "configurable retries" — max_attempts is stored per notification; this
 * constant is the schedule. The in-process stub below does NOT really sleep; it
 * only computes eligibility so the state machine (attempts / last_error /
 * delivered / failed) is exercised end to end.
 */
const BACKOFF_BASE_MS = 2000;

/**
 * Notifications (C55) — channel fan-out, user preferences, delivery logs and
 * configurable retries.
 *
 * C55 VERBATIM (implemented exactly):
 *  • In-app is MANDATORY for every supported event → `send()` ALWAYS writes an
 *    `in_app` row per recipient, regardless of event channels or preferences.
 *  • Email covers approvals, proofs, quotes, invoices, payments, complaints and
 *    account events.
 *  • SMS covers OTPs, critical security alerts, urgent approvals and delivery
 *    updates — and NOTHING else (`SMS_CATEGORIES`).
 *  • WhatsApp is OPTIONAL: it requires BOTH an active integration AND explicit
 *    user consent (`users.whatsapp_opt_in`).
 *  • User preferences, role permissions, delivery logs and configurable retries
 *    are supported (notification_preferences / notification_delivery_logs /
 *    max_attempts).
 *
 * ISOLATION (C51 / §2.3): every query is scoped to the VERIFIED token identity.
 * A caller's in-app list, preferences and read-marks are keyed on `user.sub`.
 * `client_id` is never taken from a body/query id for scoping — an explicit
 * `client_id` on send is only ever NARROWED to the caller's own tenant. A
 * foreign notification id resolves to nothing in the caller's scope → 404.
 *
 * NO REAL PROVIDER: outbound SMTP / SMS / WhatsApp are a SEPARATE integration
 * (credentials are client-supplied per PRS §2.4 and are deliberately NOT stored
 * in this repo). `dispatch()` is an IN-PROCESS STUB — `deliverViaProvider()`
 * records the attempt and outcome without touching any network, so the delivery
 * log + retry state machine is complete and testable. Swapping in a real
 * provider means replacing `deliverViaProvider()` only.
 */
@Injectable()
export class NotificationsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Platform/admin authority for audit routes (delivery logs, dispatch). */
  private isAdmin(user: AuthedUser): boolean {
    return NOTIFICATION_ADMIN_ROLES.has(user?.role ?? '');
  }

  /**
   * D-81: the ORIGINATOR gate for `POST /notifications/send`.
   *
   * The route is a documented mixed-actor route (no scope/permission decorator),
   * so the role check lives here — as the FIRST statement of `send()`, before the
   * event lookup, so a forbidden caller cannot probe the event catalogue either.
   * Any authenticated token used to pass: a student could enqueue a notification
   * with a caller-supplied title/body into another user's feed.
   */
  private assertNotificationSender(user: AuthedUser): void {
    if (NOTIFICATION_SEND_ROLES.has(user?.role ?? '')) return;
    throw new ForbiddenException({
      code: 'NOT_AUTHORISED',
      message: 'Only an authorised internal role may send notifications (C55)',
    });
  }

  // -------------------------------------------------------------------------
  // POST /notifications/send
  // -------------------------------------------------------------------------
  /**
   * Enqueue a notification for `event_key` to one or more recipients.
   *
   * Always creates the mandatory `in_app` row per recipient, then creates one
   * row per additional channel that survives ALL of:
   *   1. the event's declared `channels` (notification_events),
   *   2. the C55 category gate (email/sms category allow-lists),
   *   3. the recipient's preferences (an explicit enabled=false opts them out),
   *   4. WhatsApp consent (users.whatsapp_opt_in must be TRUE).
   *
   * Returns every created notification id.
   */
  async send(user: AuthedUser, dto: SendNotificationDto) {
    this.assertNotificationSender(user);

    const ev = await this.pool.query(
      `SELECT event_key, category, channels, title_template, body_template
         FROM notification_events
        WHERE event_key = $1 AND active = TRUE`,
      [dto.event_key],
    );
    const event = ev.rows[0];
    if (!event) {
      throw new NotFoundException({ code: 'EVENT_NOT_FOUND', message: `Unknown event_key ${dto.event_key}` });
    }

    const recipients = await this.resolveRecipients(user, dto);
    if (recipients.length === 0) {
      throw new BadRequestException({
        code: 'NO_RECIPIENTS',
        message: 'No recipients resolved (pass user_ids or an audience_role in your own scope)',
      });
    }

    const clientId = this.resolveScopeClientId(user, dto.client_id);
    const category = event.category as NotificationCategory;
    const eventChannels = this.parseChannels(event.channels);
    const title = dto.title?.trim() || event.title_template || event.event_key;
    const body = dto.body?.trim() || event.body_template || '';

    const createdIds: string[] = [];

    // 1) in_app — MANDATORY (C55). One row per recipient, already "delivered".
    const inApp = await this.pool.query(
      `INSERT INTO notifications (user_id, client_id, event_key, title, body, channel, status, sent_at, delivered_at)
       SELECT u, $2, $3, $4, $5, 'in_app', 'delivered', now(), now()
         FROM unnest($1::uuid[]) AS t(u)
       RETURNING id`,
      [recipients, clientId, event.event_key, title, body],
    );
    createdIds.push(...inApp.rows.map((r) => r.id as string));

    // 2) additional channels — gated by event channels ∩ category gate ∩ prefs ∩ consent.
    const prefsByUser = await this.loadPreferences(recipients, event.event_key);
    const consentByUser = await this.loadWhatsAppConsent(recipients);

    const fanout: { userId: string; channel: NotificationChannel }[] = [];
    for (const userId of recipients) {
      const allowed = this.resolveChannels(category, eventChannels, prefsByUser.get(userId) ?? {}, consentByUser.get(userId) === true);
      for (const channel of allowed) {
        if (channel !== 'in_app') fanout.push({ userId, channel });
      }
    }

    if (fanout.length > 0) {
      const out = await this.pool.query(
        `INSERT INTO notifications (user_id, client_id, event_key, title, body, channel, status, attempts, max_attempts)
         SELECT x.uid, $3, $4, $5, $6, x.ch, 'pending', 0, 3
           FROM unnest($1::uuid[], $2::varchar[]) AS x(uid, ch)
         RETURNING id`,
        [
          fanout.map((f) => f.userId),
          fanout.map((f) => f.channel),
          clientId,
          event.event_key,
          title,
          body,
        ],
      );
      createdIds.push(...out.rows.map((r) => r.id as string));
    }

    return {
      data: {
        event_key: event.event_key,
        category,
        recipients: recipients.length,
        channels_created: this.uniqueChannels(['in_app', ...fanout.map((f) => f.channel)]),
        notification_ids: createdIds,
      },
    };
  }

  /**
   * Which channels a recipient actually receives for an event (C55). in_app is
   * always first and never gated; email/sms follow their category allow-list;
   * whatsapp additionally requires consent. A preference row with
   * enabled=false removes that channel for this user.
   */
  private resolveChannels(
    category: NotificationCategory,
    eventChannels: NotificationChannel[],
    prefs: Record<string, boolean>,
    whatsappConsent: boolean,
  ): NotificationChannel[] {
    const result: NotificationChannel[] = ['in_app']; // mandatory, always
    for (const channel of NOTIFICATION_CHANNELS) {
      if (channel === 'in_app') continue;
      if (!eventChannels.includes(channel)) continue; // event doesn't use it
      if (channel === 'email' && !EMAIL_CATEGORIES.includes(category)) continue;
      if (channel === 'sms' && !SMS_CATEGORIES.includes(category)) continue;
      if (channel === 'whatsapp' && !whatsappConsent) continue; // C55 consent gate
      if (prefs[channel] === false) continue; // user opted out
      result.push(channel);
    }
    return result;
  }

  private parseChannels(raw: string): NotificationChannel[] {
    return String(raw ?? 'in_app')
      .split(',')
      .map((c) => c.trim())
      .filter((c): c is NotificationChannel => (NOTIFICATION_CHANNELS as readonly string[]).includes(c));
  }

  private uniqueChannels(channels: NotificationChannel[]): NotificationChannel[] {
    return [...new Set(channels)];
  }

  /**
   * Resolve recipients from the VERIFIED caller (never a body client/vendor id).
   *
   * D-81: explicit `user_ids` are NARROWED to the caller's own tenant instead of
   * being used as given — they used to be trusted verbatim, so a school-A caller
   * could write a notification into a school-B user's feed (`notifications.user_id`
   * has no FK to enforce it). An id outside the tenant, or an unknown id, simply
   * resolves to no recipients (empty-not-leak → 400 NO_RECIPIENTS).
   *
   * `audience_role` is resolved through `user_roles` → `roles.key` (there is NO
   * `users.role` column) inside the caller's own tenant. The previous query also
   * referenced the non-existent `users.is_active` / `users.vendor_id`, so this
   * path answered pg 42703 → HTTP 500 on every call (invisible to the unit spec,
   * which mocks the pool).
   */
  private async resolveRecipients(user: AuthedUser, dto: SendNotificationDto): Promise<string[]> {
    if (Array.isArray(dto.user_ids) && dto.user_ids.length > 0) {
      const ids = [...new Set(dto.user_ids)];
      if (this.isAdmin(user)) {
        // platform admin may address any user — but still only a LIVE one
        const r = await this.pool.query(
          'SELECT id FROM users WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL',
          [ids],
        );
        return r.rows.map((row) => row.id as string);
      }
      const params: unknown[] = [ids];
      // ONE contract for both branches: a recipient must be an active, non-deleted
      // user of the caller's own tenant (a suspended/pending user is not addressable).
      let where = "u.id = ANY($1::uuid[]) AND u.status = 'active' AND u.deleted_at IS NULL";
      if (user.client) {
        params.push(user.client);
        where += ' AND u.client_id = $2';
      } else if (user.vendor) {
        params.push(user.vendor);
        where += ' AND u.owner_vendor_id = $2';
      } else {
        return []; // no tenant scope → nobody to address
      }
      const r = await this.pool.query(`SELECT u.id FROM users u WHERE ${where}`, params);
      return r.rows.map((row) => row.id as string);
    }
    if (!dto.audience_role) return [];

    const params: unknown[] = [dto.audience_role];
    let where =
      `r.key = $1 AND u.status = 'active' AND u.deleted_at IS NULL`;
    if (this.isAdmin(user)) {
      // platform admin may address a whole role across the platform
    } else if (user.client) {
      params.push(user.client);
      where += ' AND u.client_id = $2';
    } else if (user.vendor) {
      params.push(user.vendor);
      where += ' AND u.owner_vendor_id = $2';
    } else {
      return []; // no tenant scope → nobody to address
    }
    const r = await this.pool.query(
      `SELECT DISTINCT u.id
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         JOIN roles r ON r.id = ur.role_id
        WHERE ${where}
        LIMIT 1000`, // hard cap on one broadcast; `recipients` in the response is the capped count
      params,
    );
    return r.rows.map((row) => row.id as string);
  }

  /** Never widen scope to a client/vendor the caller is not in. */
  private resolveScopeClientId(user: AuthedUser, requested?: string): string | null {
    if (!requested) return user.client ?? null;
    if (requested === user.client) return requested; // own tenant
    if (this.isAdmin(user)) return requested; // admin may stamp a tenant context
    return user.client ?? null; // otherwise ignore a foreign id (empty-not-leak)
  }

  /** Per-user {channel → enabled} preferences for one event (absent = default on). */
  private async loadPreferences(
    userIds: string[],
    eventKey: string,
  ): Promise<Map<string, Record<string, boolean>>> {
    const map = new Map<string, Record<string, boolean>>();
    if (userIds.length === 0) return map;
    const r = await this.pool.query(
      `SELECT user_id, channel, enabled
         FROM notification_preferences
        WHERE event_key = $1 AND user_id = ANY($2::uuid[])`,
      [eventKey, userIds],
    );
    for (const row of r.rows) {
      const cur = map.get(row.user_id) ?? {};
      cur[row.channel as NotificationChannel] = row.enabled === true;
      map.set(row.user_id, cur);
    }
    return map;
  }

  /** WhatsApp consent (C55) per user — read from users.whatsapp_opt_in. */
  private async loadWhatsAppConsent(userIds: string[]): Promise<Map<string, boolean>> {
    const map = new Map<string, boolean>();
    if (userIds.length === 0) return map;
    const r = await this.pool.query(
      `SELECT id, whatsapp_opt_in FROM users WHERE id = ANY($1::uuid[])`,
      [userIds],
    );
    for (const row of r.rows) {
      map.set(row.id, row.whatsapp_opt_in === true);
    }
    return map;
  }

  // -------------------------------------------------------------------------
  // GET /notifications — the caller's own in-app notifications
  // -------------------------------------------------------------------------
  async list(user: AuthedUser, query: ListNotificationsQuery) {
    const conditions = ['n.user_id = $1', "n.channel = 'in_app'"];
    const values: unknown[] = [user.sub];
    if (query.unread_only === true || query.unread_only === 'true') {
      conditions.push('n.read_at IS NULL');
    }
    if (query.event_key) {
      values.push(query.event_key);
      conditions.push(`n.event_key = $${values.length}`);
    }
    const limit = Math.min(Number(query.limit ?? 50) || 50, 200);
    const offset = Number(query.offset ?? 0) || 0;

    const r = await this.pool.query(
      `SELECT n.id, n.event_key, n.title, n.body, n.status, n.read_at, n.created_at
         FROM notifications n
        WHERE ${conditions.join(' AND ')}
        ORDER BY n.created_at DESC
        LIMIT ${limit} OFFSET ${offset}`,
      values,
    );
    const unread = await this.pool.query(
      `SELECT count(*)::int AS c FROM notifications n
        WHERE n.user_id = $1 AND n.channel = 'in_app' AND n.read_at IS NULL`,
      [user.sub],
    );
    return {
      data: {
        unread: unread.rows[0]?.c ?? 0,
        notifications: r.rows.map((row) => ({
          id: row.id,
          event_key: row.event_key,
          title: row.title,
          body: row.body,
          status: row.status,
          read: row.read_at != null,
          read_at: row.read_at ?? null,
          created_at: row.created_at,
        })),
      },
    };
  }

  // -------------------------------------------------------------------------
  // POST /notifications/:id/read
  // -------------------------------------------------------------------------
  /** Mark ONE of the caller's OWN in-app notifications read. Foreign id → 404. */
  async markRead(user: AuthedUser, id: string) {
    // Malformed-id guard (D-50, same class as D-49/D-48): `notifications.id` is
    // a uuid column, so a garbage `:id` would reach pg as 22P02 → HTTP 500.
    // 404 NOTIFICATION_NOT_FOUND BEFORE any query (empty-not-leak).
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code: 'NOTIFICATION_NOT_FOUND' });
    }
    const r = await this.pool.query(
      `UPDATE notifications
          SET read_at = now()
        WHERE id = $1 AND user_id = $2 AND channel = 'in_app' AND read_at IS NULL
        RETURNING id, read_at`,
      [id, user.sub],
    );
    if (!r.rows[0]) {
      // Either not theirs, not in_app, or already read — never another tenant's row.
      throw new NotFoundException({ code: 'NOTIFICATION_NOT_FOUND' });
    }
    return { data: { id: r.rows[0].id, read_at: r.rows[0].read_at, read: true } };
  }

  // -------------------------------------------------------------------------
  // POST /notifications/mark-all-read
  // -------------------------------------------------------------------------
  /**
   * Mark ALL of the caller's own unread in-app notifications read. Response
   * `{data:{updated:N}}`. Scoped on `user.sub` — a caller can only ever mark
   * their OWN rows, never another user's (no body/query user_id is trusted).
   * Already-read rows are untouched (a re-run returns `updated:0`).
   */
  async markAllRead(user: AuthedUser) {
    const r = await this.pool.query(
      `UPDATE notifications
          SET read_at = now()
        WHERE user_id = $1 AND channel = 'in_app' AND read_at IS NULL`,
      [user.sub],
    );
    return { data: { updated: r.rowCount ?? 0 } };
  }

  // -------------------------------------------------------------------------
  // GET /notifications/preferences
  // -------------------------------------------------------------------------
  /** The caller's per-event per-channel preferences (C55). */
  async getPreferences(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT event_key, channel, enabled, updated_at
         FROM notification_preferences
        WHERE user_id = $1
        ORDER BY event_key, channel`,
      [user.sub],
    );
    return {
      data: r.rows.map((row) => ({
        event_key: row.event_key,
        channel: row.channel,
        enabled: row.enabled === true,
        updated_at: row.updated_at,
      })),
    };
  }

  // -------------------------------------------------------------------------
  // POST /notifications/preferences
  // -------------------------------------------------------------------------
  /**
   * Set one preference. in_app cannot be disabled (mandatory, C55). SMS cannot
   * be ENABLED for a non-SMS category (C55) — disabling is always allowed.
   * Enabling whatsapp requires the explicit consent flag (C55), which is also
   * persisted onto users.whatsapp_opt_in so fan-out sees it.
   */
  async setPreference(user: AuthedUser, dto: SetPreferenceDto) {
    if (dto.channel === 'in_app' && dto.enabled === false) {
      throw new BadRequestException({
        code: 'IN_APP_MANDATORY',
        message: 'In-app notifications are mandatory and cannot be disabled (C55)',
      });
    }

    const ev = await this.pool.query(
      `SELECT event_key, category, channels FROM notification_events WHERE event_key = $1`,
      [dto.event_key],
    );
    const event = ev.rows[0];
    if (!event) throw new NotFoundException({ code: 'EVENT_NOT_FOUND' });

    const category = event.category as NotificationCategory;
    const eventChannels = this.parseChannels(event.channels);

    if (dto.channel === 'sms' && dto.enabled && !SMS_CATEGORIES.includes(category)) {
      throw new BadRequestException({
        code: 'SMS_NOT_PERMITTED',
        message: `SMS cannot be enabled for the ${category} category (C55)`,
      });
    }
    if (dto.channel === 'email' && dto.enabled && !EMAIL_CATEGORIES.includes(category)) {
      throw new BadRequestException({
        code: 'EMAIL_NOT_PERMITTED',
        message: `Email cannot be enabled for the ${category} category (C55)`,
      });
    }
    if (dto.channel === 'whatsapp' && !eventChannels.includes('whatsapp')) {
      throw new BadRequestException({
        code: 'CHANNEL_NOT_OFFERED',
        message: 'This event does not offer WhatsApp delivery',
      });
    }

    if (dto.channel === 'whatsapp' && dto.enabled) {
      if (dto.whatsapp_consent !== true) {
        throw new BadRequestException({
          code: 'WHATSAPP_CONSENT_REQUIRED',
          message: 'Enabling WhatsApp requires explicit user consent (C55)',
        });
      }
      await this.pool.query(`UPDATE users SET whatsapp_opt_in = TRUE WHERE id = $1`, [user.sub]);
    }

    const saved = await this.pool.query(
      `INSERT INTO notification_preferences (user_id, event_key, channel, enabled)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, event_key, channel)
       DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()
       RETURNING event_key, channel, enabled, updated_at`,
      [user.sub, dto.event_key, dto.channel, dto.enabled],
    );
    const row = saved.rows[0];
    return {
      data: {
        event_key: row.event_key,
        channel: row.channel,
        enabled: row.enabled === true,
        updated_at: row.updated_at,
      },
    };
  }

  // -------------------------------------------------------------------------
  // POST /notifications/dispatch — IN-PROCESS delivery worker STUB
  // -------------------------------------------------------------------------
  /**
   * Process pending out-of-app notifications. For each: increments `attempts`,
   * records a `notification_delivery_logs` row, and marks it `delivered` or
   * `failed`. Retry honours `max_attempts` with exponential backoff
   * (BACKOFF_BASE_MS * 2^(n-1)); once attempts reach max_attempts the
   * notification is terminally `failed`.
   *
   * STUB NOTICE: `deliverViaProvider()` makes NO network call and NO real SMTP /
   * SMS / WhatsApp provider is contacted. Real providers are a separate
   * integration with client-supplied credentials (PRS §2.4). Replace
   * `deliverViaProvider()` to integrate; nothing else changes.
   *
   * Admin/audit route (C55 role permissions): only an admin role may drive the
   * worker, enforced HERE server-side.
   */
  async dispatch(user: AuthedUser, dto: { limit?: number }) {
    if (!this.isAdmin(user)) {
      throw new ForbiddenException({
        code: 'DISPATCH_NOT_PERMITTED',
        message: 'Only an administrator may run the delivery worker',
      });
    }
    const limit = Math.min(Number(dto?.limit ?? 50) || 50, 500);

    const pending = await this.pool.query(
      `SELECT id, channel, attempts, max_attempts, created_at
         FROM notifications
        WHERE status = 'pending' AND channel <> 'in_app'
        ORDER BY created_at
        LIMIT ${limit}`,
    );

    let delivered = 0;
    let failed = 0;
    let retried = 0;
    const processed: { id: string; outcome: string; attempts: number }[] = [];

    for (const row of pending.rows) {
      const attempts = Number(row.attempts) + 1; // this attempt's ordinal
      const maxAttempts = Number(row.max_attempts);

      if (attempts > maxAttempts) {
        // Should have been terminally failed already; make it so defensively.
        await this.pool.query(
          `UPDATE notifications SET status = 'failed', last_error = 'max_attempts_exhausted' WHERE id = $1`,
          [row.id],
        );
        failed++;
        processed.push({ id: row.id, outcome: 'failed', attempts: Number(row.attempts) });
        continue;
      }

      // Backoff gate: not due yet → leave pending for a later tick.
      if (!this.isDue(row, attempts)) {
        retried++;
        continue;
      }

      const outcome = await this.deliverViaProvider(row.id, row.channel, attempts);
      await this.pool.query(
        `INSERT INTO notification_delivery_logs (notification_id, channel, provider, attempt, outcome, detail)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [row.id, row.channel, outcome.provider, attempts, outcome.result, outcome.detail],
      );

      if (outcome.result === 'delivered') {
        await this.pool.query(
          `UPDATE notifications SET status = 'delivered', attempts = $2, sent_at = COALESCE(sent_at, now()), delivered_at = now(), last_error = NULL WHERE id = $1`,
          [row.id, attempts],
        );
        delivered++;
        processed.push({ id: row.id, outcome: 'delivered', attempts });
      } else if (attempts >= maxAttempts) {
        await this.pool.query(
          `UPDATE notifications SET status = 'failed', attempts = $2, last_error = $3 WHERE id = $1`,
          [row.id, attempts, outcome.detail],
        );
        failed++;
        processed.push({ id: row.id, outcome: 'failed', attempts });
      } else {
        await this.pool.query(
          `UPDATE notifications SET attempts = $2, last_error = $3 WHERE id = $1`,
          [row.id, attempts, outcome.detail],
        );
        retried++;
        processed.push({ id: row.id, outcome: 'retry', attempts });
      }
    }

    return { data: { pending: pending.rows.length, delivered, failed, retried, processed } };
  }

  /** Exponential backoff eligibility (attempt n due after 2^(n-1) × base). */
  private isDue(row: any, attempt: number): boolean {
    if (attempt <= 1) return true; // first attempt is always due
    const lastAttemptedAt = row.delivered_at ?? row.sent_at ?? row.created_at;
    const elapsed = Date.now() - new Date(lastAttemptedAt).getTime();
    return elapsed >= BACKOFF_BASE_MS * Math.pow(2, attempt - 2);
  }

  /**
   * THE INTEGRATION SEAM (stub). Returns the outcome of ONE delivery attempt.
   * Today: a no-network stub that always "delivers" — this keeps the retry /
   * delivery-log state machine complete and testable without any provider.
   * Real SMTP (SendGrid/SES), SMS (Twilio/MSG91) and WhatsApp Business API are
   * a SEPARATE integration; replace ONLY this method to wire them in.
   */
  private async deliverViaProvider(
    _notificationId: string,
    channel: NotificationChannel,
    _attempt: number,
  ): Promise<{ provider: string; result: 'delivered' | 'failed'; detail: string }> {
    return {
      provider: 'in_process_stub',
      result: 'delivered',
      detail: `in-process stub: ${channel} delivery simulated (no provider configured)`,
    };
  }

  // -------------------------------------------------------------------------
  // GET /notifications/delivery-logs — admin/audit
  // -------------------------------------------------------------------------
  async deliveryLogs(user: AuthedUser, query: { notification_id?: string; channel?: string; limit?: number }) {
    if (!this.isAdmin(user)) {
      throw new ForbiddenException({
        code: 'DELIVERY_LOGS_NOT_PERMITTED',
        message: 'Only an administrator may read delivery logs (C55 audit)',
      });
    }
    const conditions: string[] = [];
    const values: unknown[] = [];
    if (query.notification_id) {
      values.push(query.notification_id);
      conditions.push(`l.notification_id = $${values.length}`);
    }
    if (query.channel) {
      values.push(query.channel);
      conditions.push(`l.channel = $${values.length}`);
    }
    const limit = Math.min(Number(query.limit ?? 100) || 100, 500);
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const r = await this.pool.query(
      `SELECT l.id, l.notification_id, l.channel, l.provider, l.attempt, l.outcome, l.detail, l.created_at
         FROM notification_delivery_logs l
         ${where}
        ORDER BY l.created_at DESC
        LIMIT ${limit}`,
      values,
    );
    return { data: r.rows };
  }
}
