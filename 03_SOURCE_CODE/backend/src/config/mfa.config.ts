import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * MFA policy configuration — C60 (UNDER REVIEW for config source).
 *
 * NOTHING here may be hard-coded at call sites. The set of roles REQUIRED to
 * enrol MFA is read from environment (comma-separated) so the policy can be
 * changed without a redeploy. Defaults to the PRS §10 mandatory set:
 * super_admin, main_vendor, vendor_admin.
 */
export const MFA_KEYS = {
  MANDATORY_ROLES: 'mfa.mandatoryRoles',
} as const;

@Injectable()
export class MfaConfig {
  constructor(private readonly config: ConfigService) {}

  /** Roles that MUST enrol MFA (C60). Env-driven; PRS defaults. */
  mandatoryRoles(): string[] {
    const raw = this.config.get<string>(MFA_KEYS.MANDATORY_ROLES);
    if (raw === undefined || raw === null || raw.trim() === '') {
      // PRS §10 default — not hard-coded at call sites, only here as fallback.
      return ['super_admin', 'main_vendor', 'vendor_admin'];
    }
    return raw.split(',').map((r) => r.trim()).filter(Boolean);
  }

  isMandatoryRole(roleKey: string): boolean {
    return this.mandatoryRoles().includes(roleKey);
  }
}
