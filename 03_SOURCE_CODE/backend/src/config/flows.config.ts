import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * OTP + abuse-throttle policy (§6.1, §14.1). Env-driven like Session/Mfa/Payments
 * config — nothing hard-coded at call sites; the constants below are only the
 * PRS defaults applied when the env var is absent.
 */
export const FLOWS_KEYS = {
  OTP_EXPIRY_MINUTES: 'flows.otpExpiryMinutes',
  OTP_MAX_ATTEMPTS: 'flows.otpMaxAttempts',
  OTP_COOLDOWN_LADDER: 'flows.otpCooldownLadder',
  OTP_SEND_PER_HOUR: 'flows.otpSendPerHour',
  OTP_SEND_PER_DAY: 'flows.otpSendPerDay',
  OTP_SEND_PER_IP_HOUR: 'flows.otpSendPerIpHour',
  LOGIN_FAILS_WINDOW: 'flows.loginFailsPerWindow',
  LOGIN_WINDOW_MINUTES: 'flows.loginWindowMinutes',
  LOGIN_SOFT_LOCK_MINUTES: 'flows.loginSoftLockMinutes',
  VENDOR_CODE_PER_IP_HOUR: 'flows.vendorCodePerIpHour',
  TRACKING_PER_APP_HOUR: 'flows.trackingPerAppHour',
} as const;

@Injectable()
export class FlowsConfig {
  constructor(private readonly config: ConfigService) {}

  private num(key: string, def: number): number {
    const v = this.config.get<string | number>(key);
    const n = v === undefined || v === null || v === '' ? NaN : Number(v);
    return Number.isFinite(n) ? n : def;
  }

  otpExpiryMinutes(): number {
    return this.num(FLOWS_KEYS.OTP_EXPIRY_MINUTES, 5);
  }
  otpMaxAttempts(): number {
    return this.num(FLOWS_KEYS.OTP_MAX_ATTEMPTS, 5);
  }
  /** Resend cooldown ladder in seconds: 30 / 60 / 120 / 300 (§6.1). */
  otpCooldownLadder(): number[] {
    const raw = this.config.get<string>(FLOWS_KEYS.OTP_COOLDOWN_LADDER);
    if (raw && raw.trim() !== '') {
      const parsed = raw.split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
      if (parsed.length) return parsed;
    }
    return [30, 60, 120, 300];
  }
  otpSendPerHour(): number {
    return this.num(FLOWS_KEYS.OTP_SEND_PER_HOUR, 5);
  }
  otpSendPerDay(): number {
    return this.num(FLOWS_KEYS.OTP_SEND_PER_DAY, 10);
  }
  otpSendPerIpHour(): number {
    return this.num(FLOWS_KEYS.OTP_SEND_PER_IP_HOUR, 20);
  }
  loginFailsPerWindow(): number {
    return this.num(FLOWS_KEYS.LOGIN_FAILS_WINDOW, 5);
  }
  loginWindowMinutes(): number {
    return this.num(FLOWS_KEYS.LOGIN_WINDOW_MINUTES, 15);
  }
  loginSoftLockMinutes(): number {
    return this.num(FLOWS_KEYS.LOGIN_SOFT_LOCK_MINUTES, 15);
  }
  vendorCodePerIpHour(): number {
    return this.num(FLOWS_KEYS.VENDOR_CODE_PER_IP_HOUR, 10);
  }
  trackingPerAppHour(): number {
    return this.num(FLOWS_KEYS.TRACKING_PER_APP_HOUR, 5);
  }
}
