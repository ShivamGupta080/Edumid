/**
 * Password policy helpers (spec §10.1) used by the recovery / activation
 * screens. Server enforces the real rules — these drive the live checklist
 * and the advisory strength meter only, and never gate authorization.
 */

import { passwordChecks, PASSWORD_MIN, PASSWORD_MAX } from './signup-spec';

export interface PasswordRule {
  key: string;
  label: string;
  test: (pw: string) => boolean;
}

/**
 * The §10.1 rules surfaced live on the new-password step: length ≥ 10,
 * length ≤ 128, and "not a common / blocked password". The blocklist test
 * runs against the empty context (it still rejects "edumid", common
 * passwords and repeats); the signup wizard adds the mobile/name context.
 */
export const PASSWORD_RULES: PasswordRule[] = [
  {
    key: 'len',
    label: `At least ${PASSWORD_MIN} characters`,
    test: (pw) => pw.length >= PASSWORD_MIN,
  },
  {
    key: 'max',
    label: `At most ${PASSWORD_MAX} characters`,
    test: (pw) => pw.length <= PASSWORD_MAX,
  },
  {
    key: 'weak',
    label: 'Not a common / blocked password (e.g. “edumid”, the user’s mobile or name)',
    test: (pw) => pw.length > 0 && passwordChecks(pw)[2].ok,
  },
];

/** 0–4 advisory score (spec: strength meter is advisory only). */
export function passwordScore(pw: string): number {
  const met = PASSWORD_RULES.filter((r) => r.test(pw)).length;
  if (pw.length === 0) return 0;
  if (met <= 1) return 1;
  if (met === 2) return 3;
  return 4;
}

export const STRENGTH_LABEL = ['', 'Weak', 'Fair', 'Good', 'Strong'];
export const STRENGTH_COLOUR = [
  'var(--outline-variant)',
  'var(--danger)',
  'var(--warn)',
  'var(--info)',
  'var(--success)',
];

/** Spec §10.1 messages, keyed by failure. */
export function passwordProblem(pw: string, confirm: string): string | null {
  if (!pw) return 'Please enter a password.';
  if (pw.length < PASSWORD_MIN) return 'Choose a stronger password.';
  if (!passwordChecks(pw)[2].ok) return 'This password is not allowed.';
  if (pw !== confirm) return 'Passwords do not match.';
  return null;
}
