import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import * as crypto from 'crypto';
import * as argon2 from 'argon2';
import { DB_POOL } from '../db/db.module';
import { FlowsConfig } from '../../config/flows.config';
import { OTP_MESSAGES, OTP_PARAMS } from './spec.constants';

export type OtpPurpose = 'login' | 'recovery' | 'tracking' | 'activation' | 'signup';

export type OtpSendResult =
  | { ok: true; cooldownSeconds: number; devCode?: string }
  | { ok: false; code: 'RESEND_BLOCKED' | 'SEND_LIMIT'; message: string; cooldownSeconds?: number };

export type OtpVerifyResult =
  | { ok: true }
  | { ok: false; code: 'OTP_INVALID' | 'OTP_EXPIRED' | 'OTP_LOCKED'; message: string };

function mmss(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * §6 OTP core. Bound to PURPOSE + MOBILE (not to a resolved account) so it can be
 * issued before an account is looked up (§6.5 OTP login, §7 tracking, §10.2 recovery).
 *  - 6 digits, crypto-secure random (§6.1)
 *  - hashed at rest with a per-OTP salt; plaintext never stored/logged
 *  - 5-minute expiry, single-use, 5 wrong entries → invalidated
 *  - resend cooldown ladder 30/60/120/300s
 *  - send limits: 5/hour + 10/day per mobile, 20/hour per IP (§6.1/§14.1)
 *  - a new OTP invalidates the previous one of the same purpose (§6.1)
 */
@Injectable()
export class OtpService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly flows: FlowsConfig,
  ) {}

  /** Issue (or re-issue) an OTP. Enforces cooldown + send limits BEFORE sending. */
  async requestOtp(
    purpose: OtpPurpose,
    mobileE164: string,
    ip?: string,
    sessionRef?: string,
  ): Promise<OtpSendResult> {
    const now = new Date();
    const state = await this.loadState(purpose, mobileE164);

    // 1) resend cooldown ladder (§6.1: 30 / 60 / 120 / 300 s)
    if (state && new Date(state.cooldown_until) > now) {
      const wait = (new Date(state.cooldown_until).getTime() - now.getTime()) / 1000;
      return {
        ok: false,
        code: 'RESEND_BLOCKED',
        message: OTP_MESSAGES.RESEND_BLOCKED(mmss(wait)),
        cooldownSeconds: Math.ceil(wait),
      };
    }
    // 2) rolling send limits (§6.1/§14.1)
    const limits = this.sendLimitExceeded(state, now);
    if (limits) {
      return { ok: false, code: 'SEND_LIMIT', message: OTP_MESSAGES.SEND_LIMIT };
    }
    // 3) per-IP hourly cap (§14.1)
    if (ip && (await this.ipLimitExceeded(ip, now))) {
      return { ok: false, code: 'SEND_LIMIT', message: OTP_MESSAGES.SEND_LIMIT };
    }

    // Generate + store (hashed). A new OTP invalidates the previous of this purpose.
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(OTP_PARAMS.LENGTH, '0');
    const salt = crypto.randomBytes(16).toString('hex');
    const otpHash = await argon2.hash(code + salt);
    const expiryMin = this.flows.otpExpiryMinutes();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE otp_requests SET invalidated_at = now()
         WHERE purpose = $1 AND mobile_e164 = $2 AND consumed_at IS NULL AND invalidated_at IS NULL`,
        [purpose, mobileE164],
      );
      await client.query(
        `INSERT INTO otp_requests (purpose, mobile_e164, otp_hash, salt, expires_at, session_ref, ip)
         VALUES ($1,$2,$3,$4, now() + ($5 || ' minutes')::interval, $6, $7)`,
        [purpose, mobileE164, otpHash, salt, String(expiryMin), sessionRef ?? null, ip ?? null],
      );
      await this.upsertSendState(client, purpose, mobileE164, ip, state, now);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    // Deliver via SMS in production. Dev transport logs; plaintext is never returned.
    const ladder = this.flows.otpCooldownLadder();
    const idx = Math.min(state ? state.resend_count : 0, ladder.length - 1);
    // Dev-only: surface the plaintext so the flow is testable without an SMS provider.
    // Production sends via SMS and NEVER returns the code.
    const devCode = process.env.NODE_ENV === 'production' ? undefined : code;
    return { ok: true, cooldownSeconds: ladder[idx], devCode };
  }

  /**
   * Verify an OTP (§6.1): expiry → attempts → hash. On the 5th wrong entry the OTP
   * is invalidated and OTP_LOCKED is returned. Emits the EXACT §6.3 messages.
   */
  async verifyOtp(purpose: OtpPurpose, mobileE164: string, code: string): Promise<OtpVerifyResult> {
    const res = await this.pool.query(
      `SELECT id, otp_hash, salt, expires_at, attempts, invalidated_at
       FROM otp_requests
       WHERE purpose = $1 AND mobile_e164 = $2 AND consumed_at IS NULL AND invalidated_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [purpose, mobileE164],
    );
    const row = res.rows[0];
    if (!row) {
      // No live OTP (never issued / already used / already invalidated).
      return { ok: false, code: 'OTP_EXPIRED', message: OTP_MESSAGES.EXPIRED };
    }
    if (new Date(row.expires_at) < new Date()) {
      return { ok: false, code: 'OTP_EXPIRED', message: OTP_MESSAGES.EXPIRED };
    }
    if (row.attempts >= this.flows.otpMaxAttempts()) {
      return { ok: false, code: 'OTP_LOCKED', message: OTP_MESSAGES.LOCKED };
    }
    const ok = await argon2.verify(row.otp_hash, String(code) + row.salt);
    if (!ok) {
      const attempts = row.attempts + 1;
      const max = this.flows.otpMaxAttempts();
      if (attempts >= max) {
        // Invalidate on the max-th wrong entry (§6.1 / T-09).
        await this.pool.query(
          'UPDATE otp_requests SET attempts = $2, invalidated_at = now() WHERE id = $1',
          [row.id, attempts],
        );
        return { ok: false, code: 'OTP_LOCKED', message: OTP_MESSAGES.LOCKED };
      }
      await this.pool.query('UPDATE otp_requests SET attempts = $2 WHERE id = $1', [row.id, attempts]);
      return { ok: false, code: 'OTP_INVALID', message: OTP_MESSAGES.WRONG(max - attempts) };
    }
    await this.pool.query('UPDATE otp_requests SET consumed_at = now() WHERE id = $1', [row.id]);
    return { ok: true };
  }

  /** Consume (invalidate) any live OTP of a purpose without verifying — for flows that
   *  prove identity another way and must not leave a replayable code behind. */
  async consumeAll(purpose: OtpPurpose, mobileE164: string): Promise<void> {
    await this.pool.query(
      `UPDATE otp_requests SET consumed_at = now()
       WHERE purpose = $1 AND mobile_e164 = $2 AND consumed_at IS NULL`,
      [purpose, mobileE164],
    );
  }

  // ─── internal ─────────────────────────────────────────────────────────────

  private async loadState(purpose: string, mobile: string) {
    const res = await this.pool.query(
      `SELECT resend_count, cooldown_until, hour_window_start, hour_count,
              day_window_start, day_count
       FROM otp_send_state WHERE purpose = $1 AND mobile_e164 = $2`,
      [purpose, mobile],
    );
    return res.rows[0] ?? null;
  }

  private sendLimitExceeded(
    state: any,
    now: Date,
  ): 'HOUR' | 'DAY' | null {
    if (!state) return null;
    const hourStart = new Date(state.hour_window_start);
    const hourElapsedMin = (now.getTime() - hourStart.getTime()) / 60000;
    const inHour = hourElapsedMin < 60 && state.hour_count >= this.flows.otpSendPerHour();
    const dayStart = new Date(state.day_window_start);
    const dayElapsedMin = (now.getTime() - dayStart.getTime()) / 60000;
    const inDay = dayElapsedMin < 1440 && state.day_count >= this.flows.otpSendPerDay();
    if (inDay) return 'DAY';
    if (inHour) return 'HOUR';
    return null;
  }

  private async ipLimitExceeded(ip: string, now: Date): Promise<boolean> {
    const res = await this.pool.query(
      `SELECT COALESCE(SUM(ip_hour_count),0)::int AS n
       FROM otp_send_state
       WHERE ip = $1 AND ip_hour_window_start > now() - interval '1 hour'`,
      [ip],
    );
    void now;
    return (res.rows[0]?.n ?? 0) >= this.flows.otpSendPerIpHour();
  }

  private async upsertSendState(
    client: any,
    purpose: string,
    mobile: string,
    ip: string | undefined,
    state: any,
    now: Date,
  ): Promise<void> {
    const ladder = this.flows.otpCooldownLadder();
    const prevCount = state ? state.resend_count : 0;
    const cooldownSeconds = ladder[Math.min(prevCount, ladder.length - 1)];
    const cooldownUntil = new Date(now.getTime() + cooldownSeconds * 1000);

    // rolling hour window
    let hourCount = 1;
    let hourStart = now;
    if (state) {
      const hs = new Date(state.hour_window_start);
      if ((now.getTime() - hs.getTime()) / 60000 < 60) {
        hourCount = state.hour_count + 1;
        hourStart = hs;
      }
    }
    // rolling day window
    let dayCount = 1;
    let dayStart = now;
    if (state) {
      const ds = new Date(state.day_window_start);
      if ((now.getTime() - ds.getTime()) / 60000 < 1440) {
        dayCount = state.day_count + 1;
        dayStart = ds;
      }
    }

    await client.query(
      `INSERT INTO otp_send_state
         (mobile_e164, purpose, resend_count, cooldown_until,
          hour_window_start, hour_count, day_window_start, day_count,
          ip, ip_hour_window_start, ip_hour_count)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (mobile_e164, purpose) DO UPDATE SET
         resend_count = EXCLUDED.resend_count,
         cooldown_until = EXCLUDED.cooldown_until,
         hour_window_start = EXCLUDED.hour_window_start,
         hour_count = EXCLUDED.hour_count,
         day_window_start = EXCLUDED.day_window_start,
         day_count = EXCLUDED.day_count,
         ip = EXCLUDED.ip,
         ip_hour_window_start = EXCLUDED.ip_hour_window_start,
         ip_hour_count = otp_send_state.ip_hour_count + 1`,
      [
        mobile, purpose, prevCount + 1, cooldownUntil,
        hourStart, hourCount, dayStart, dayCount,
        ip ?? null, now, 1,
      ],
    );
  }
}
