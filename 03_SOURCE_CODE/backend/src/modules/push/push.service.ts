import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Pool } from 'pg';
import * as fs from 'fs';
import * as crypto from 'crypto';
import * as webpush from 'web-push';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { RegisterDeviceDto, SubscribeWebDto, UnsubscribeDto } from './push.dto';

/**
 * PUSH INFRASTRUCTURE — owner-approved "A+B" (2026-12-20).
 *
 * A) Web Push: self-hosted VAPID (no third-party push service, nothing leaves
 *    our infra). The browser's PushSubscription (endpoint + p256dh + auth) is
 *    stored per user/device and a Chrome/Android lock-screen notification is
 *    delivered with `web-push` (MIT). Tapping it opens `/` and the app routes
 *    to the call screen.
 * B) FCM: HTTP v1 with a service account. The message is DATA-ONLY (no
 *    `notification` block) so the Flutter/native lane can raise a
 *    full-screen-intent call UI even when the app is backgrounded or killed.
 *
 * Everything here is OPTIONAL config: with no VAPID keys / no service account
 * the module logs honestly and every endpoint still answers 200 (a notice
 * create must never fail because push is not configured).
 *
 * Redis is deliberately NOT used — the fan-out is in-process and best-effort;
 * a missing REDIS_URL cannot crash it.
 */

const WEB_PUSH_TTL_SECONDS = 300; // 5 min — a stale voice-call ping is useless
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

export interface PushConfig {
  vapidPublicKey: string | null;
  vapidPrivateKey: string | null;
  vapidSubject: string;
  fcmServiceAccount: string | null;
}

/** Env → config. NO secret is ever hard-coded; all four vars are optional. */
export function readPushConfig(): PushConfig {
  const s = (v: string | undefined) => (v ?? '').trim() || null;
  return {
    vapidPublicKey: s(process.env.VAPID_PUBLIC_KEY),
    vapidPrivateKey: s(process.env.VAPID_PRIVATE_KEY),
    // web-push requires a mailto: or https: subject; env wins when set.
    vapidSubject: s(process.env.VAPID_SUBJECT) ?? 'mailto:noreply@edumid.in',
    fcmServiceAccount: s(process.env.FCM_SERVICE_ACCOUNT_JSON),
  };
}

export interface FcmServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

/**
 * FCM_SERVICE_ACCOUNT_JSON accepts EITHER the JSON string itself OR a path to
 * the downloaded key file (D:\EDUMID\secrets\edumid-fcm.json). Anything
 * unreadable → null (module stays disabled, honest log, no crash).
 */
export function loadServiceAccount(raw: string | null): FcmServiceAccount | null {
  if (!raw) return null;
  let json = raw;
  if (!raw.trim().startsWith('{')) {
    try {
      if (!fs.existsSync(raw)) return null;
      json = fs.readFileSync(raw, 'utf8');
    } catch {
      return null;
    }
  }
  try {
    const sa = JSON.parse(json) as FcmServiceAccount;
    if (!sa?.project_id || !sa?.client_email || !sa?.private_key) return null;
    return sa;
  } catch {
    return null;
  }
}

/**
 * FCM HTTP v1 client — service account JWT (RS256) → OAuth token → send.
 * Manual JWT instead of google-auth-library so the backend gains exactly one
 * new dependency (`web-push`) and no extra supply chain.
 */
export class FcmClient {
  private token: string | null = null;
  private expiresAt = 0;

  constructor(
    private readonly sa: FcmServiceAccount,
    private readonly fetchImpl: (url: string, init?: any) => Promise<Response> = (url, init) =>
      (globalThis.fetch as any)(url, init),
  ) {}

  private async accessToken(): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    if (this.token && this.expiresAt > now + 60) return this.token;
    const tokenUri = this.sa.token_uri ?? 'https://oauth2.googleapis.com/token';
    const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
      iss: this.sa.client_email,
      scope: FCM_SCOPE,
      aud: tokenUri,
      iat: now,
      exp: now + 3600,
    })}`;
    const signature = crypto
      .createSign('RSA-SHA256')
      .update(unsigned)
      .sign(this.sa.private_key, 'base64url');
    const res = await this.fetchImpl(tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${unsigned}.${signature}`,
      }).toString(),
    });
    if (!res.ok) throw new Error(`fcm oauth ${res.status}: ${await res.text()}`);
    const j = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!j.access_token) throw new Error('fcm oauth: no access_token');
    this.token = j.access_token;
    this.expiresAt = now + (j.expires_in ?? 3600);
    return this.token;
  }

  /**
   * Data-only send (no `notification` block on purpose — a notification block
   * would let the OS draw the tray item and the native full-screen intent
   * would never run). Returns {ok} or {ok:false, dead} where `dead` means the
   * token is gone (UNREGISTERED / INVALID_ARGUMENT) and must be deactivated.
   */
  async send(
    token: string,
    data: Record<string, string>,
  ): Promise<{ ok: boolean; dead: boolean; error?: string }> {
    const accessToken = await this.accessToken();
    const res = await this.fetchImpl(
      `https://fcm.googleapis.com/v1/projects/${this.sa.project_id}/messages:send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            token,
            data,
            android: { priority: 'high', ttl: '300s' },
          },
        }),
      },
    );
    if (res.ok) return { ok: true, dead: false };
    const text = await res.text();
    const dead =
      res.status === 404 ||
      text.includes('UNREGISTERED') ||
      (res.status === 400 && text.includes('INVALID_ARGUMENT'));
    return { ok: false, dead, error: `fcm ${res.status}: ${text}`.slice(0, 500) };
  }
}

export interface PushSendResult {
  sent: number;
  failed: number;
  skipped: number;
  reason?: string;
}

export interface NoticePushInput {
  clientId: string;
  noticeId: string;
  noticeTitle: string;
  targetScope: string;
  targetIds: string[];
  pushEnabled: boolean;
  voiceCallEnabled: boolean;
}

interface SubscriptionRow {
  id: string;
  user_id: string;
  kind: string;
  endpoint: string | null;
  p256dh: string | null;
  auth: string | null;
  fcm_token: string | null;
}

@Injectable()
export class PushService implements OnModuleInit {
  private cfg: PushConfig = readPushConfig();
  private webReady = false;
  private fcm: FcmClient | null = null;
  private initialised = false;

  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  onModuleInit() {
    this.init();
  }

  /**
   * Reads env ONCE and logs the honest state of each channel:
   *   `push: web disabled (no VAPID keys)` / `push: fcm disabled (no service account)`
   * Never throws — a missing key is a degraded mode, not a crash.
   */
  init(): void {
    if (this.initialised) return;
    this.initialised = true;
    this.cfg = readPushConfig();
    if (this.cfg.vapidPublicKey && this.cfg.vapidPrivateKey) {
      try {
        webpush.setVapidDetails(
          this.cfg.vapidSubject,
          this.cfg.vapidPublicKey,
          this.cfg.vapidPrivateKey,
        );
        this.webReady = true;
        // eslint-disable-next-line no-console
        console.log('push: web push enabled (VAPID configured)');
      } catch (e) {
        this.webReady = false;
        // eslint-disable-next-line no-console
        console.warn(`push: web disabled (invalid VAPID keys: ${msgOf(e)})`);
      }
    } else {
      // eslint-disable-next-line no-console
      console.log('push: web disabled (no VAPID keys)');
    }
    const sa = loadServiceAccount(this.cfg.fcmServiceAccount);
    if (sa) {
      this.fcm = new FcmClient(sa);
      // eslint-disable-next-line no-console
      console.log(`push: fcm enabled (project ${sa.project_id})`);
    } else {
      this.fcm = null;
      // eslint-disable-next-line no-console
      console.log('push: fcm disabled (no service account)');
    }
  }

  /** GET /push/public-key — what the browser needs to subscribe (null when off). */
  async publicKey() {
    this.init();
    return {
      data: {
        key: this.webReady ? this.cfg.vapidPublicKey : null,
        enabled: this.webReady,
      },
    };
  }

  /** POST /push/subscribe — web PushSubscription; same endpoint twice = 1 row. */
  async subscribe(user: AuthedUser, dto: SubscribeWebDto) {
    this.init();
    // Two accepted shapes (see push.dto): the documented flat body and the
    // browser's own PushSubscription.toJSON() nested under `subscription`.
    const sub = dto?.subscription ?? {};
    const endpoint: string | undefined = dto?.endpoint ?? sub.endpoint;
    const p256dh: string | undefined = dto?.keys?.p256dh ?? sub?.keys?.p256dh;
    const auth: string | undefined = dto?.keys?.auth ?? sub?.keys?.auth;
    if (!endpoint || !p256dh || !auth) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'endpoint and keys.{p256dh,auth} are required',
      });
    }
    const r = await this.pool.query(
      `INSERT INTO push_subscriptions (user_id, client_id, kind, endpoint, p256dh, auth, device_label, active)
       VALUES ($1,$2,'web',$3,$4,$5,$6,TRUE)
       ON CONFLICT (endpoint) WHERE endpoint IS NOT NULL
       DO UPDATE SET user_id      = EXCLUDED.user_id,
                     client_id    = EXCLUDED.client_id,
                     p256dh       = EXCLUDED.p256dh,
                     auth         = EXCLUDED.auth,
                     device_label = COALESCE(EXCLUDED.device_label, push_subscriptions.device_label),
                     active       = TRUE,
                     updated_at   = now()
       RETURNING id`,
      [user.sub, user.client ?? null, endpoint, p256dh, auth, dto?.deviceLabel ?? null],
    );
    return { data: { id: r.rows[0].id } };
  }

  /** POST /push/device — android/ios FCM token; same token twice = 1 row. */
  async registerDevice(user: AuthedUser, dto: RegisterDeviceDto) {
    this.init();
    if (!dto?.token) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'token is required' });
    }
    const kind = dto.kind === 'ios' ? 'ios' : 'android';
    const r = await this.pool.query(
      `INSERT INTO push_subscriptions (user_id, client_id, kind, fcm_token, device_label, active)
       VALUES ($1,$2,$3,$4,$5,TRUE)
       ON CONFLICT (fcm_token) WHERE fcm_token IS NOT NULL
       DO UPDATE SET user_id      = EXCLUDED.user_id,
                     client_id    = EXCLUDED.client_id,
                     kind         = EXCLUDED.kind,
                     device_label = COALESCE(EXCLUDED.device_label, push_subscriptions.device_label),
                     active       = TRUE,
                     updated_at   = now()
       RETURNING id`,
      [user.sub, user.client ?? null, kind, dto.token, dto.deviceLabel ?? null],
    );
    return { data: { id: r.rows[0].id } };
  }

  /**
   * DELETE /push/subscriptions/:id — the caller's OWN row only.
   * A foreign / unknown id is 404 (never 403 — no id oracle).
   */
  async deleteSubscription(user: AuthedUser, id: string) {
    this.init();
    if (!UUID_RE.test(id)) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'id must be a uuid' });
    }
    const r = await this.pool.query(
      `DELETE FROM push_subscriptions WHERE id = $1 AND user_id = $2`,
      [id, user.sub],
    );
    if (!r.rowCount) {
      throw new NotFoundException({ code: 'PUSH_SUBSCRIPTION_NOT_FOUND' });
    }
    return { data: { deleted: 1 } };
  }

  /** POST /push/unsubscribe — soft-deactivate by endpoint or FCM token (own rows). */
  async unsubscribe(user: AuthedUser, dto: UnsubscribeDto) {
    this.init();
    const endpoint = dto?.endpoint ?? null;
    const token = dto?.token ?? null;
    if (!endpoint && !token) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'endpoint or token is required',
      });
    }
    const r = await this.pool.query(
      `UPDATE push_subscriptions
          SET active = FALSE, updated_at = now()
        WHERE user_id = $1
          AND (($2::text IS NOT NULL AND endpoint = $2::text)
            OR ($3::text IS NOT NULL AND fcm_token = $3::text))`,
      [user.sub, endpoint, token],
    );
    return { data: { updated: r.rowCount ?? 0 } };
  }

  /** POST /push/test — dev convenience: push to the caller's OWN devices only. */
  async test(user: AuthedUser) {
    this.init();
    // Owner ruling (2026-12-20): even the test push names the school.
    const schoolName = user.client ? await this.schoolName(user.client) : 'EdumID';
    const title = `${schoolName} · Push test`;
    const body = 'Push delivery test — if you see this, push works.';
    return this.sendToUsers(
      [user.sub],
      {
        type: 'test',
        noticeId: '',
        title,
        body,
        school: schoolName,
        noticeTitle: '',
        url: '/',
        tag: 'push-test',
      },
      {
        type: 'test',
        noticeId: '',
        title,
        body: 'Push delivery test',
        school: schoolName,
        schoolName,
        noticeTitle: '',
      },
    );
  }

  /**
   * Notice fan-out — called by SchoolDataService.createNotice.
   * Sends ONLY when the notice is both push-enabled and voice-call enabled.
   * NEVER throws: a push failure must not fail the notice create.
   */
  async notifyVoiceCall(input: NoticePushInput): Promise<PushSendResult> {
    this.init();
    if (!input.pushEnabled || !input.voiceCallEnabled) {
      return { sent: 0, failed: 0, skipped: 0, reason: 'push_not_requested' };
    }
    try {
      const userIds = await this.recipientUserIds(
        input.clientId,
        input.targetScope,
        input.targetIds,
      );
      if (!userIds.length) {
        return { sent: 0, failed: 0, skipped: 0, reason: 'no_recipients' };
      }
      const schoolName = await this.schoolName(input.clientId);
      // OWNER RULING (2026-12-20): the lock-screen line must carry the SCHOOL
      // name and the exact words "Important call from EdumID"; the notice title
      // is the body. `school` + `noticeTitle` ride in the data payload so the
      // app UI can re-render the same wording in its own call screen.
      const callTitle = `${schoolName} · Important call from EdumID`;
      return await this.sendToUsers(
        userIds,
        {
          type: 'voice_call',
          noticeId: input.noticeId,
          title: callTitle,
          body: input.noticeTitle,
          school: schoolName,
          noticeTitle: input.noticeTitle,
          url: '/',
          tag: `notice-${input.noticeId}`,
        },
        {
          type: 'voice_call',
          noticeId: input.noticeId,
          title: callTitle,
          body: input.noticeTitle,
          school: schoolName,
          schoolName,
          noticeTitle: input.noticeTitle,
        },
      );
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error(`push: fan-out failed for notice ${input.noticeId}: ${msgOf(e)}`);
      return { sent: 0, failed: 0, skipped: 0, reason: 'error' };
    }
  }

  /**
   * Target audience → user ids (owner scope ruling, 2026-12-20):
   *   full_school → every active user of the campus (every role)
   *   student     → the student accounts + their parent accounts (empty target list =
   *                 ALL students of the campus and their parents; owner ruling)
   *   class       → students of the class + their parents + the class teachers
   *   teacher     → ONLY users holding role key 'teacher' in this campus
   *   staff       → ONLY users holding role key 'staff' in this campus
   *
   * `users` has NO `role` column — a role is `user_roles` → `roles.key`, so the
   * teacher/staff scopes MUST join through it (without the join "All teachers"
   * fanned out to every user of the campus: parents, students, admins, vendors).
   * When target_ids is non-empty it NARROWS the role set (a principal picking
   * two teachers); an empty list means "all of that role in the campus".
   */
  async recipientUserIds(
    clientId: string,
    scope: string,
    targetIds: string[],
  ): Promise<string[]> {
    const ids = Array.isArray(targetIds) ? targetIds.filter((x) => typeof x === 'string') : [];
    const r = await this.pool.query(
      `SELECT DISTINCT t.uid::text AS uid
         FROM (
           SELECT u.id AS uid FROM users u
            WHERE $2::text = 'full_school' AND u.client_id = $1::uuid
              AND u.status = 'active' AND u.deleted_at IS NULL
           UNION
           SELECT s.user_id AS uid FROM students s
             JOIN users u ON u.id = s.user_id
            WHERE $2::text = 'student' AND s.client_id = $1::uuid AND s.deleted_at IS NULL
              AND u.status = 'active' AND u.deleted_at IS NULL
              AND (cardinality($3::text[]) = 0 OR s.id::text = ANY($3::text[]))
           UNION
           SELECT s.parent_user_id AS uid FROM students s
             JOIN users u ON u.id = s.parent_user_id
            WHERE $2::text = 'student' AND s.client_id = $1::uuid AND s.deleted_at IS NULL
              AND u.status = 'active' AND u.deleted_at IS NULL
              AND (cardinality($3::text[]) = 0 OR s.id::text = ANY($3::text[]))
           UNION
           SELECT s.user_id AS uid FROM students s
             JOIN users u ON u.id = s.user_id
            WHERE $2::text = 'class' AND s.client_id = $1::uuid AND s.deleted_at IS NULL
              AND u.status = 'active' AND u.deleted_at IS NULL
              AND s.class_id::text = ANY($3::text[])
           UNION
           SELECT s.parent_user_id AS uid FROM students s
             JOIN users u ON u.id = s.parent_user_id
            WHERE $2::text = 'class' AND s.client_id = $1::uuid AND s.deleted_at IS NULL
              AND u.status = 'active' AND u.deleted_at IS NULL
              AND s.class_id::text = ANY($3::text[])
           UNION
           SELECT uc.user_id AS uid FROM user_classes uc
             JOIN users u ON u.id = uc.user_id
            WHERE $2::text = 'class' AND uc.class_id::text = ANY($3::text[])
              AND u.status = 'active' AND u.deleted_at IS NULL
           UNION
           SELECT u.id AS uid
             FROM users u
             JOIN user_roles ur ON ur.user_id = u.id
             JOIN roles r ON r.id = ur.role_id
            WHERE $2::text IN ('teacher','staff')
              AND r.key = $2::text
              AND u.client_id = $1::uuid
              AND u.status = 'active' AND u.deleted_at IS NULL
              AND (cardinality($3::text[]) = 0 OR u.id::text = ANY($3::text[]))
         ) t
        WHERE t.uid IS NOT NULL`,
      [clientId, scope, ids],
    );
    return r.rows.map((x: { uid: string }) => x.uid);
  }

  /** Campus display name for the notification title (`<school> · Voice call`). */
  private async schoolName(clientId: string): Promise<string> {
    try {
      const r = await this.pool.query(`SELECT name FROM clients WHERE id = $1`, [clientId]);
      return (r.rows[0]?.name as string) ?? 'EdumID';
    } catch {
      return 'EdumID';
    }
  }

  /** Fan out to every ACTIVE subscription of the given users. Best-effort. */
  private async sendToUsers(
    userIds: string[],
    webPayload: Record<string, string>,
    fcmData: Record<string, string>,
  ): Promise<PushSendResult> {
    if (!userIds.length) return { sent: 0, failed: 0, skipped: 0, reason: 'no_recipients' };
    const r = await this.pool.query(
      `SELECT ps.id, ps.user_id, ps.kind, ps.endpoint, ps.p256dh, ps.auth, ps.fcm_token
         FROM push_subscriptions ps
         JOIN users u ON u.id = ps.user_id
        WHERE ps.user_id = ANY($1::uuid[])
          AND ps.active IS TRUE
          AND u.status = 'active'
          AND u.deleted_at IS NULL`,
      [userIds],
    );
    const subs = r.rows as SubscriptionRow[];
    let sent = 0;
    let failed = 0;
    let skipped = 0;
    for (const sub of subs) {
      if (sub.kind === 'web') {
        if (!this.webReady || !sub.endpoint || !sub.p256dh || !sub.auth) {
          skipped++;
          continue;
        }
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify(webPayload),
            { TTL: WEB_PUSH_TTL_SECONDS },
          );
          sent++;
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            // Subscription is gone — never send to it again.
            await this.deactivate(sub.id);
            skipped++;
          } else {
            failed++;
            // eslint-disable-next-line no-console
            console.warn(`push: web send failed (sub ${sub.id}): ${msgOf(e)}`);
          }
        }
        continue;
      }
      // android / ios → FCM
      if (!this.fcm || !sub.fcm_token) {
        skipped++;
        continue;
      }
      try {
        const out = await this.fcm.send(sub.fcm_token, fcmData);
        if (out.ok) {
          sent++;
        } else if (out.dead) {
          await this.deactivate(sub.id);
          skipped++;
        } else {
          failed++;
          // eslint-disable-next-line no-console
          console.warn(`push: fcm send failed (sub ${sub.id}): ${out.error}`);
        }
      } catch (e) {
        failed++;
        // eslint-disable-next-line no-console
        console.warn(`push: fcm send failed (sub ${sub.id}): ${msgOf(e)}`);
      }
    }
    return { sent, failed, skipped };
  }

  private async deactivate(id: string): Promise<void> {
    try {
      await this.pool.query(
        `UPDATE push_subscriptions SET active = FALSE, updated_at = now() WHERE id = $1`,
        [id],
      );
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn(`push: could not deactivate subscription ${id}: ${msgOf(e)}`);
    }
  }
}

function msgOf(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}
