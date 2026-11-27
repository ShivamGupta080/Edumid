import * as crypto from 'crypto';
import {
  PASSWORD_MESSAGES,
  PASSWORD_RULES,
  APPLICATION_ID,
} from './spec.constants';

/**
 * §2.2 / §4.2 identifier handling.
 *  - Mobile: strip spaces/dashes, leading 0 and +91, store as E.164 (+91XXXXXXXXXX).
 *    Indian numbers are 10 digits starting 6-9.
 *  - Email: lowercased.
 *  - User ID: uppercase (prefix + 8 Crockford Base32).
 */

export type IdentifierKind = 'mobile' | 'email' | 'userid';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Detect which identifier kind an untrusted login input is (§4.1 auto-detect). */
export function detectIdentifier(raw: string): IdentifierKind {
  const value = (raw ?? '').trim();
  if (!value) return 'userid';
  if (value.includes('@')) return 'email';
  const digits = value.replace(/[^0-9]/g, '');
  // all digits, 10-13 → mobile (§4.1); otherwise treat as User ID
  if (/^[0-9\s\-()+]+$/.test(value) && digits.length >= 10 && digits.length <= 13) {
    return 'mobile';
  }
  if (EMAIL_RE.test(value)) return 'email';
  return 'userid';
}

/** Normalise a mobile to E.164 (+91XXXXXXXXXX). Returns null when not a valid Indian mobile. */
export function normalizeMobile(raw: string): string | null {
  let digits = (raw ?? '').replace(/[^0-9]/g, '');
  if (digits.startsWith('0091')) digits = digits.slice(4);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  if (digits.length !== 10) return null;
  if (!/^[6-9]/.test(digits)) return null;
  return `+91${digits}`;
}

/** Normalise an identifier to its canonical stored form (§4.2 step 1). */
export function normalizeIdentifier(raw: string): { kind: IdentifierKind; value: string } {
  const value = (raw ?? '').trim();
  const kind = detectIdentifier(value);
  if (kind === 'email') return { kind, value: value.toLowerCase() };
  if (kind === 'mobile') return { kind, value: normalizeMobile(value) ?? `+91${value.replace(/[^0-9]/g, '').slice(-10)}` };
  return { kind, value: value.toUpperCase() };
}

/** §5.4 vendor code normalisation: uppercase, strip spacing. */
export function normalizeVendorCode(raw: string): string {
  return (raw ?? '').trim().replace(/\s+/g, '').toUpperCase();
}

const VENDOR_CODE_RE = /^[A-Z2-9]{6,8}$/; // excludes look-alikes 0, 1 (§5.4)

/** §5.4 format check: 6-8 uppercase alphanumeric excluding look-alikes (0/O, 1/I). */
export function isValidVendorCodeFormat(code: string): boolean {
  return VENDOR_CODE_RE.test(normalizeVendorCode(code));
}

/** Generate a User ID (§2.2): prefix + 8 Crockford Base32 chars. */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function generateUserId(prefix: string): string {
  let body = '';
  for (let i = 0; i < 8; i++) {
    body += CROCKFORD[crypto.randomInt(0, CROCKFORD.length)];
  }
  return `${(prefix || 'AD').toUpperCase()}${body}`;
}

/** Generate an Application ID (§7.1): VA-YYMM-XXXXXX (random Base32, not sequential). */
export function generateApplicationId(now = new Date()): string {
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  let rand = '';
  for (let i = 0; i < APPLICATION_ID.RANDOM_LEN; i++) {
    rand += APPLICATION_ID.BASE32[crypto.randomInt(0, APPLICATION_ID.BASE32.length)];
  }
  return `${APPLICATION_ID.PREFIX}-${yy}${mm}-${rand}`;
}

export type PasswordCheck =
  | { ok: true }
  | { ok: false; code: 'REQUIRED' | 'WEAK' | 'NOT_ALLOWED' };

/**
 * §10.1 password policy — length 10..128 + blocklist ONLY.
 * Deliberately NO forced symbol / upper / lower / digit / no-repeat rules:
 * the spec says "No forced symbol rules; length and uniqueness matter more."
 */
export function validatePassword(
  password: string | undefined | null,
  context: { mobile?: string | null; name?: string | null; userId?: string | null; schoolCode?: string | null } = {},
): PasswordCheck {
  if (!password || password.length === 0) {
    return { ok: false, code: 'REQUIRED' };
  }
  if (password.length < PASSWORD_RULES.MIN_LENGTH || password.length > PASSWORD_RULES.MAX_LENGTH) {
    return { ok: false, code: 'WEAK' };
  }
  const lower = password.toLowerCase();
  if (PASSWORD_RULES.COMMON_BLOCKLIST.some((b) => lower === b || lower.includes(b))) {
    return { ok: false, code: 'NOT_ALLOWED' };
  }
  // blocklist: user's mobile, name, User ID, School Code (§10.1)
  const personal = [context.mobile, context.userId, context.schoolCode]
    .filter((v): v is string => typeof v === 'string' && v.length >= 4);
  for (const p of personal) {
    const digits = p.replace(/[^0-9A-Za-z]/g, '');
    if (digits.length >= 4 && (lower.includes(digits.toLowerCase()) || password.includes(p))) {
      return { ok: false, code: 'NOT_ALLOWED' };
    }
  }
  if (context.name && context.name.trim().length >= 4) {
    const nameToken = context.name.trim().split(/\s+/)[0].toLowerCase();
    if (nameToken.length >= 4 && lower.includes(nameToken)) {
      return { ok: false, code: 'NOT_ALLOWED' };
    }
  }
  return { ok: true };
}

export function passwordMessage(code: 'REQUIRED' | 'WEAK' | 'NOT_ALLOWED'): string {
  if (code === 'REQUIRED') return PASSWORD_MESSAGES.REQUIRED;
  if (code === 'WEAK') return PASSWORD_MESSAGES.WEAK;
  return PASSWORD_MESSAGES.NOT_ALLOWED;
}
