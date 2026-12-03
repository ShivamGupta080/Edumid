/**
 * Application secrets — single source of truth for secret resolution.
 *
 * M9 security audit finding (High, fail-open): auth.module.ts and
 * guards.module.ts fell back to a hardcoded 'dev-only-access-secret-change-me'
 * and card-token.ts to 'dev-only-card-secret' when the env vars were unset,
 * so a misconfigured deployment would START with a known, publicly-documented
 * secret (JWT forgery / card-verify token forgery). These helpers FAIL FAST in
 * production when the secret is unset, and only allow the clearly-marked
 * dev-only fallback outside production (dev/test). Production must set
 * JWT_ACCESS_SECRET and CARD_VERIFY_SECRET (CARD_VERIFY_SECRET may fall back
 * to JWT_ACCESS_SECRET, matching the prior precedence).
 */

export function jwtAccessSecret(): string {
  const s = process.env.JWT_ACCESS_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_ACCESS_SECRET is required in production (fail-fast; no hardcoded fallback — M9 fix)',
    );
  }
  return 'dev-only-access-secret-change-me';
}

export function cardVerifySecret(): string {
  const s = process.env.CARD_VERIFY_SECRET || process.env.JWT_ACCESS_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'CARD_VERIFY_SECRET (or JWT_ACCESS_SECRET) is required in production (fail-fast; no hardcoded fallback — M9 fix)',
    );
  }
  return 'dev-only-card-secret';
}
