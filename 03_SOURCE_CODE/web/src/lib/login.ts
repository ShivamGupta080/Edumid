/**
 * Login helpers (spec §4) shared by the login, login/otp and forgot-password
 * screens. Centralized here so no route page needs to export non-page values
 * (Next.js App Router only allows `default` + a few reserved exports on a
 * route segment, so helpers must live outside the page module).
 */

import type { LoginResult } from './api';

/** §4.1: identifier auto-detect. All digits (10–13) = mobile, else User ID. */
export function detectIdentifier(raw: string): { kind: 'mobile' | 'userId'; value: string } {
  const v = raw.trim();
  if (/^\d{10,13}$/.test(v)) return { kind: 'mobile', value: v };
  return { kind: 'userId', value: v };
}

/** §4.1 normalisation: strip spaces, dashes, leading 0 and +91 for mobiles. */
export function normalizeMobile(raw: string): string {
  return raw.replace(/[\s-]/g, '').replace(/^\+91/, '').replace(/^0/, '');
}

const ROLE_DASHBOARD: Record<string, string> = {
  super_admin: '/admin',
  admin: '/internal-admin',
  main_vendor: '/vendor',
  vendor_admin: '/vendor',
  sub_vendor: '/sub-vendor',
  production_manager: '/production-manager',
  school_admin: '/principal',
  teacher: '/teacher',
  student: '/dashboard',
  parent: '/dashboard',
  staff: '/staff',
  accountant: '/accountant',
  billing_clerk: '/accountant',
  dataclerk: '/data-clerk',
  data_clerk: '/data-clerk',
  operator: '/operator',
  designer: '/designer',
};

/** §4.2 route: single Membership → its dashboard; several → §13 selector. */
export function routeAfterLogin(result: LoginResult): string {
  // §D-021: a vendor account is routed by its vendor KIND before the role map —
  // the backend resolves main_vendor vs sub_vendor for the verified account, so
  // vendor_admin / vendor_staff seats land on the right console.
  if (result.vendorKind === 'sub_vendor') return '/sub-vendor';
  if (result.vendorKind === 'main_vendor') return '/vendor';
  const active = result.memberships.filter((m) => (m.status ?? 'active') !== 'pending');
  if (result.contextRequired || active.length > 1) return '/select-context';
  const role = result.role || active[0]?.role || 'dashboard';
  return ROLE_DASHBOARD[role] ?? '/dashboard';
}

/** §4.3 error matrix: every blocking state as a distinct, labelled UI state. */
export type LoginBlockState =
  | 'invalid'
  | 'locked'
  | 'suspended'
  | 'pending'
  | 'otp_pending'
  | 'not_verified'
  | 'platform'
  | 'password_change'
  | 'network';

export function loginErrorState(err: any): LoginBlockState {
  const code: string = err?.code || '';
  const status = err?.status || 0;
  const msg = (err?.message || '').toLowerCase();
  // §D-021 vendor authenticator: a wrong vendor code, or a code supplied for a
  // non-vendor account, is a normal credential rejection — never a crash.
  if (code === 'VENDOR_CODE_MISMATCH' || code === 'NOT_A_VENDOR') return 'invalid';
  if (code === 'AUTH_LOCKED' || /lock/i.test(msg)) return 'locked';
  if (code === 'AUTH_SUSPENDED' || /suspend/i.test(msg)) return 'suspended';
  if (code === 'AUTH_PENDING' || /pending/i.test(msg) || /awaiting approval/i.test(msg)) return 'pending';
  if (code === 'AUTH_OTP_PENDING' || /verify your mobile/i.test(msg)) return 'otp_pending';
  if (code === 'AUTH_NOT_VERIFIED' || /not verified/i.test(msg)) return 'not_verified';
  if (code === 'AUTH_PLATFORM_DENIED' || /mobile app/i.test(msg)) return 'platform';
  if (code === 'AUTH_PASSWORD_CHANGE_REQUIRED' || /must change/i.test(msg)) return 'password_change';
  // §4.3: only a server error (5xx) or a network failure (fetch TypeError) is
  // a network problem; every other invalid/unknown/empty code is generic
  // "invalid credentials" — it must never leak whether the account exists.
  if (status >= 500 || err instanceof TypeError) return 'network';
  return 'invalid';
}

export const LOGIN_ERROR_TEXT: Record<LoginBlockState, { title: string; hint: string }> = {
  invalid: { title: 'Invalid login credentials. Please try again.', hint: 'Check your details and retry.' },
  locked: { title: 'Your account is temporarily locked.', hint: 'Try again in a few minutes.' },
  suspended: { title: 'Your account is currently suspended. Contact support.', hint: 'Write to support@edumid.app' },
  pending: { title: 'Your vendor application is awaiting approval.', hint: 'You will be able to sign in once it is approved.' },
  otp_pending: { title: 'Please verify your mobile number.', hint: 'Verify the code sent to your mobile before signing in.' },
  not_verified: { title: 'This account is not verified yet.', hint: 'Complete verification to activate your account.' },
  platform: { title: 'This role signs in through the EdumID mobile app.', hint: 'Web login is not enabled for this role.' },
  password_change: { title: 'Your password must be changed before signing in.', hint: 'Set a new password to continue.' },
  network: { title: 'Unable to process login. Please try again.', hint: 'Check your connection and retry.' },
};

/**
 * §4.3 blocked-state title, with the lockout minutes interpolated from the
 * server response when the account is locked ("Try again in N minutes").
 */
export function loginErrorText(state: LoginBlockState, err?: any): string {
  if (state === 'locked') return lockedMessage(err);
  // §D-021: name the vendor-code problem instead of the generic invalid line.
  if (err?.code === 'VENDOR_CODE_MISMATCH') {
    return 'Vendor Code does not match this account. Check the code and try again.';
  }
  if (err?.code === 'NOT_A_VENDOR') {
    return 'This account is not a vendor account. Clear the Vendor Code to sign in normally.';
  }
  return LOGIN_ERROR_TEXT[state].title;
}

/** Extract the server-reported lockout minutes (fallback: soft-lock 15 min). */
function lockedMessage(err?: any): string {
  const minutes =
    err?.remainingMinutes ??
    err?.lockedMinutes ??
    err?.data?.remainingMinutes ??
    err?.data?.lockedMinutes ??
    15;
  const n = Math.max(1, Math.round(Number(minutes) || 15));
  return `Your account is temporarily locked. Try again in ${n} minutes.`;
}
