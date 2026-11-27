/**
 * Authoritative strings + rules from the Login & Signup spec v2
 * (07_AI_AGENTS/specs/login_signup_spec_v2.txt). Kept in ONE place so the
 * backend emits the EXACT spec wording and enforces the EXACT spec limits.
 * No message here is paraphrased.
 */

/** §6.3 OTP messages — verbatim. */
export const OTP_MESSAGES = {
  WRONG: (n: number) => `Incorrect code. ${n} attempts left.`,
  EXPIRED: 'This code has expired. Request a new one.',
  LOCKED: 'Too many attempts. Request a new code.',
  RESEND_BLOCKED: (mmss: string) => `You can request a new code in ${mmss}.`,
  SEND_LIMIT: 'Too many requests. Try again later.',
  SEND_FAILED: 'We could not send the code. Check the number and try again.',
} as const;

/** §6.1 OTP parameters. */
export const OTP_PARAMS = {
  LENGTH: 6,
  EXPIRY_MINUTES: 5,
  MAX_ATTEMPTS: 5,
  /** Resend cooldown ladder (seconds) — 30, then 60, then 120, then 300 (cap). */
  COOLDOWN_LADDER: [30, 60, 120, 300] as number[],
  SEND_LIMIT_PER_HOUR: 5,
  SEND_LIMIT_PER_DAY: 10,
  SEND_LIMIT_PER_IP_HOUR: 20,
} as const;

/** §5.4 Vendor Code validation — the applicant-facing messages, verbatim. */
export const VENDOR_CODE_MESSAGES = {
  VALID:
    'Vendor Code verified. Your application will be routed to the linked vendor for review.',
  UNUSABLE: 'This code cannot be used. You can continue without a code.',
  INVALID: 'Invalid Vendor Code. Check it or continue without one.',
  NONE: 'Your application will be assigned for review.',
  THROTTLED: 'Please try again later.',
} as const;

/** §10.1 password policy messages — verbatim. */
export const PASSWORD_MESSAGES = {
  REQUIRED: 'Please enter a password.',
  WEAK: 'Choose a stronger password.',
  MISMATCH: 'Passwords do not match.',
  NOT_ALLOWED: 'This password is not allowed.',
  REUSED: 'You used this password recently. Choose a new one.',
} as const;

/** §10.2 forgot-password — the ALWAYS-neutral confirmation (never reveals existence). */
export const FORGOT_PASSWORD_NEUTRAL =
  'If an account exists, a verification code has been sent to the registered mobile.';

/** §4.2 lookup — the generic login failure (reveals nothing). */
export const LOGIN_GENERIC_INVALID = 'Invalid login credentials. Please try again.';

/** §4.4 lockout policy. */
export const LOCKOUT = {
  FAILS_PER_WINDOW: 5,
  WINDOW_MINUTES: 15,
  SOFT_LOCK_MINUTES: 15,
  SOFT_LOCKS_FOR_HARD: 3,
  HARD_LOCK_HOURS: 24,
} as const;

/** §7.1 Application ID format: VA-YYMM-XXXXXX, XXXXXX random Base32 (not sequential). */
export const APPLICATION_ID = {
  PREFIX: 'VA',
  RANDOM_LEN: 6,
  /** Crockford Base32 (excludes I, L, O, U to avoid look-alikes). */
  BASE32: '0123456789ABCDEFGHJKMNPQRSTVWXYZ',
} as const;

/** §2.2 User ID prefixes. */
export const USER_ID_PREFIXES: Record<string, string> = {
  main_vendor: 'MV',
  sub_vendor: 'SV',
  vendor_admin: 'VS',
  vendor_staff: 'VS',
  super_admin: 'AD',
  school_admin: 'PR',
  principal: 'PR',
  teacher: 'TC',
  staff: 'SS',
  student: 'ST',
  parent: 'PA',
};

/** §5.3 KYC upload rules. */
export const KYC_RULES = {
  ALLOWED_MIME: ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'] as readonly string[],
  MAX_BYTES: 5 * 1024 * 1024,
  MAX_FILES_PER_TYPE: 5,
  TYPES: [
    'pan_card',
    'gst_certificate',
    'business_proof',
    'owner_photo_id',
    'shop_photo',
  ] as readonly string[],
};

/** §10.1 password rules — length 10..128 + blocklist ONLY (no composition rules). */
export const PASSWORD_RULES = {
  MIN_LENGTH: 10,
  MAX_LENGTH: 128,
  /** §10.1: reject common passwords and the literal "edumid". */
  COMMON_BLOCKLIST: [
    'edumid',
    'password',
    'password1',
    'password123',
    'passw0rd',
    '1234567890',
    '123456789',
    'qwertyuiop',
    'qwerty123',
    'letmein',
    'welcome1',
    'admin123',
    'iloveyou',
    'abcd1234',
    '0000000000',
    '1111111111',
  ],
} as const;
