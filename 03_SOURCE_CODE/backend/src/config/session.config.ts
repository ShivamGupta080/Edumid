import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Session policy configuration — ADR-003 / D-014 (UNDER REVIEW).
 *
 * NOTHING here may be hard-coded at call sites. Every session lifetime, idle
 * timeout and persistent-login window is read from environment via ConfigService
 * so the policy can be finalized without a code change (D-014 / R-3).
 */
export const SESSION_KEYS = {
  ACCESS_TTL: 'session.accessTtlSeconds',
  REFRESH_TTL: 'session.refreshTtlSeconds',
  PERSISTENT_LOGIN_DAYS_SCHOOL: 'session.persistentLoginDaysSchool',
  IDLE_TIMEOUT_SCHOOL: 'session.idleTimeoutSecondsSchool',
} as const;

@Injectable()
export class SessionConfig {
  constructor(private readonly config: ConfigService) {}

  get(key: (typeof SESSION_KEYS)[keyof typeof SESSION_KEYS]): number {
    const value = this.config.get<number>(key);
    if (value === undefined || value === null) {
      throw new Error(`SessionConfig: missing configuration for "${key}"`);
    }
    return Number(value);
  }

  accessTtlSeconds(): number {
    return this.get(SESSION_KEYS.ACCESS_TTL);
  }

  refreshTtlSeconds(): number {
    return this.get(SESSION_KEYS.REFRESH_TTL);
  }

  // C62 / C-3: inactivity alone never logs out school-side roles → idle timeout 0 (none).
  schoolIdleTimeoutSeconds(): number {
    return this.get(SESSION_KEYS.IDLE_TIMEOUT_SCHOOL);
  }

  // C61: persistent login for Principal/Teacher/School Staff only.
  schoolPersistentLoginDays(): number {
    return this.get(SESSION_KEYS.PERSISTENT_LOGIN_DAYS_SCHOOL);
  }
}
