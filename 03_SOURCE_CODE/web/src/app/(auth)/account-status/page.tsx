'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import AuthShell from '@/components/auth/AuthShell';

/**
 * Account status screen (spec §3.1). Renders the right state UI for a
 * non-active account state that blocks login. Status may arrive via:
 *  - URL query (?status=locked&lockedUntil=<ms>), or
 *  - sessionStorage 'edumid.accountStatus' set by the login flow when the
 *    server returns a blocking state.
 * The login screen surfaces the §4.3 messages directly; this screen is the
 * deeper explanation + the action that unblocks each state.
 */
export type AccountStatus =
  | 'draft'
  | 'otp_pending'
  | 'invited'
  | 'locked'
  | 'suspended'
  | 'disabled'
  | 'deleted'
  | 'active';

const STATE_META: Record<
  AccountStatus,
  { title: string; body: string; action: { label: string; href: string } | null }
> = {
  draft: {
    title: 'Registration in progress',
    body: 'Your registration was started but not completed. Resume it to continue.',
    action: { label: 'Resume Registration', href: '/signup' },
  },
  otp_pending: {
    title: 'Verify your mobile number',
    body: 'We sent a verification code to your mobile. Verify it before you can sign in.',
    action: { label: 'Verify Mobile', href: '/verify' },
  },
  invited: {
    title: 'Activate your account',
    body: 'Your account was created by an administrator. Use the activation code you received to set your password.',
    action: { label: 'Activate Account', href: '/signup' },
  },
  locked: {
    title: 'Account temporarily locked',
    body: 'Too many failed attempts. Your account unlocks automatically after the timer.',
    action: null,
  },
  suspended: {
    title: 'Account suspended',
    body: 'Your account is currently suspended. Contact support to restore access.',
    action: null,
  },
  disabled: {
    title: 'Account disabled',
    body: 'Your account has been deactivated. It can be reactivated by an administrator.',
    action: null,
  },
  deleted: {
    title: 'Account deleted',
    body: 'This account no longer exists. If you believe this is a mistake, contact support.',
    action: null,
  },
  active: {
    title: 'Account active',
    body: 'Your account is active and you can sign in normally.',
    action: { label: 'Go to Login', href: '/login' },
  },
};

/** Remaining lock timer (spec §4.4), ticked every second from lockedUntil. */
function LockTimer({ lockedUntil }: { lockedUntil: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const remaining = Math.max(0, Math.ceil((lockedUntil - now) / 1000));
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  return (
    <p className="mt-1 font-semibold text-[var(--warn)]">
      Try again in {mm}:{ss}
    </p>
  );
}

function AccountStatusInner() {
  const params = useSearchParams();
  const [status, setStatus] = useState<AccountStatus>('locked');
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);

  useEffect(() => {
    const q = params.get('status') as AccountStatus | null;
    const stored = window.sessionStorage.getItem('edumid.accountStatus') as AccountStatus | null;
    const next = q ?? stored ?? 'locked';
    if (q || stored) setStatus(next);
    const lu = params.get('lockedUntil') ?? window.sessionStorage.getItem('edumid.lockedUntil');
    if (lu) setLockedUntil(Number(lu));
  }, [params]);

  const meta = STATE_META[status] ?? STATE_META.locked;
  const tone = status === 'suspended' || status === 'disabled' || status === 'deleted' ? 'error' : 'warn';

  return (
    <AuthShell title={meta.title} subtitle="Your EdumID account status">
      <div className={`auth-alert ${tone === 'error' ? 'auth-alert-error' : 'auth-alert-warn'}`}>
        {meta.body}
      </div>
      {status === 'locked' && lockedUntil ? (
        <LockTimer lockedUntil={lockedUntil} />
      ) : status === 'locked' ? (
        <p className="mt-1 text-sm text-[var(--on-surface-variant)]">
          Your account unlocks automatically after the lock period ends.
        </p>
      ) : null}
      <div className="mt-5 flex flex-col gap-3">
        {meta.action ? (
          <Link href={meta.action.href} className="auth-btn auth-btn-primary">
            {meta.action.label}
          </Link>
        ) : (
          <Link href="/forgot-password" className="auth-btn auth-btn-tonal">
            Forgot Password?
          </Link>
        )}
        <Link href="/login" className="auth-btn auth-btn-text">
          Back to Login
        </Link>
      </div>
    </AuthShell>
  );
}

export default function AccountStatusPage() {
  return (
    <Suspense fallback={null}>
      <AccountStatusInner />
    </Suspense>
  );
}
