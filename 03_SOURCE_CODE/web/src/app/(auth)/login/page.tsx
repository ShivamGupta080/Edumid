'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/auth/AuthShell';
import { api, normalizeLogin } from '@/lib/api';
import {
  detectIdentifier,
  normalizeMobile,
  routeAfterLogin,
  loginErrorState,
  loginErrorText,
  type LoginBlockState,
} from '@/lib/login';

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [showSchool, setShowSchool] = useState(false);
  const [vendorCode, setVendorCode] = useState('');
  const [showVendor, setShowVendor] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [block, setBlock] = useState<LoginBlockState | null>(null);
  const [busy, setBusy] = useState(false);

  const detected = detectIdentifier(identifier);
  const isMobile = detected.kind === 'mobile';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBlock(null);

    const idVal = isMobile ? normalizeMobile(detected.value) : detected.value;
    if (!idVal) {
      setError('Please enter Mobile Number or User ID.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    if (showSchool && !schoolCode.trim()) {
      setError('Please enter your School Code.');
      return;
    }
    if (showVendor && !vendorCode.trim()) {
      setError('Please enter your Vendor Code.');
      return;
    }

    setBusy(true);
    try {
      // §4.2 — the backend resolves role/context; never a role from this form.
      // Today's /auth/login contract accepts an email identifier only. A mobile
      // or User-ID identifier has no server lookup yet (§4.2) — surface the demo
      // limitation honestly instead of sending a payload the backend rejects.
      if (!/@/.test(idVal)) {
        setBlock('invalid');
        setError(
          'Mobile / User-ID sign-in is being wired to the backend (demo). ' +
            'Enter your registered email to sign in now.',
        );
        setBusy(false);
        return;
      }
      const res = await api.login({
        identifier: idVal,
        password,
        ...(showSchool && schoolCode.trim() ? { schoolCode: schoolCode.trim().toUpperCase() } : {}),
        ...(showVendor && vendorCode.trim() ? { vendorCode: vendorCode.trim().toUpperCase() } : {}),
        ...(remember ? { persistentLogin: true } : {}),
      });
      const result = normalizeLogin(res);
      window.sessionStorage.setItem('edumid.token', result.accessToken);
      window.sessionStorage.setItem('edumid.role', result.role);
      if (result.userId) window.sessionStorage.setItem('edumid.userId', result.userId);
      if (result.memberships.length) {
        window.sessionStorage.setItem('edumid.memberships', JSON.stringify(result.memberships));
      }
      // §11/C60: mandatory MFA → challenge screen before any dashboard.
      if (result.mfaRequired || result.mfaChallenge) {
        if (result.mfaChallenge) {
          window.sessionStorage.setItem('edumid.mfaChallenge', result.mfaChallenge);
        }
        router.push('/login/mfa');
        return;
      }
      router.push(routeAfterLogin(result));
    } catch (err: any) {
      // A real email login that failed — surface the §4.3 error matrix state.
      const state = loginErrorState(err);
      setBlock(state);
      setError(loginErrorText(state, err));
      // Persist so the /account-status screen can render the right state
      // (spec §3.1) when a non-active state blocks login.
      const statusMap: Partial<Record<LoginBlockState, string>> = {
        locked: 'locked',
        suspended: 'suspended',
        pending: 'otp_pending',
        otp_pending: 'otp_pending',
        not_verified: 'invited',
      };
      const st = statusMap[state];
      if (st) window.sessionStorage.setItem('edumid.accountStatus', st);
      if (state === 'locked') {
        // §4.4 soft lock 15 minutes; extend once the server returns lockedUntil.
        window.sessionStorage.setItem('edumid.lockedUntil', String(Date.now() + 15 * 60 * 1000));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Secure Login" subtitle="Sign in to continue to your EdumID account">
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        {/* School Code — §4.1: conditional. Shown for school-scoped routes;
            not required for Primary Owner / Super Admin / vendors. */}
        {showSchool && (
          <div>
            <label className="auth-label" htmlFor="schoolCode">
              School Code
            </label>
            <input
              id="schoolCode"
              className="auth-input uppercase"
              placeholder="Enter School Code"
              autoComplete="off"
              value={schoolCode}
              onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
              maxLength={10}
              aria-invalid={error?.includes('School Code') ? 'true' : 'false'}
            />
            <p className="auth-hint mt-1">
              4–10 alphanumeric characters. Required for school-linked roles on a school-scoped route.
            </p>
          </div>
        )}

        {/* Vendor Code — §D-021: the vendor-scope authenticator for a Main
            Vendor or Sub-Vendor account. Shown only when the user asks for it. */}
        {showVendor && (
          <div>
            <label className="auth-label" htmlFor="vendorCode">
              Vendor Code
            </label>
            <input
              id="vendorCode"
              className="auth-input uppercase"
              placeholder="SV1001"
              autoComplete="off"
              value={vendorCode}
              onChange={(e) => setVendorCode(e.target.value.toUpperCase())}
              maxLength={40}
              aria-invalid={error?.includes('Vendor Code') ? 'true' : 'false'}
            />
            <p className="auth-hint mt-1">
              Main Vendor or Sub-Vendor code. Required for vendor accounts only.
            </p>
          </div>
        )}

        {/* Mobile / User ID — §4.1 auto-detect */}
        <div>
          <label className="auth-label" htmlFor="identifier">
            Mobile Number / User ID
          </label>
          <input
            id="identifier"
            className="auth-input"
            placeholder="Enter Mobile Number or User ID"
            autoComplete="username"
            inputMode={isMobile ? 'numeric' : 'text'}
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            maxLength={32}
            aria-invalid={error?.includes('Mobile') || error?.includes('User ID') ? 'true' : 'false'}
          />
          {identifier && (
            <p className="auth-hint mt-1">
              Detected: <span className="font-medium">{isMobile ? 'Mobile number' : 'User ID'}</span>
            </p>
          )}
        </div>

        {/* Password — §4.1 show/hide (type=button) + caps-lock warning */}
        <div>
          <label className="auth-label" htmlFor="password">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              className="auth-input pr-12"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter Password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
              onKeyDown={(e) => setCapsLock(e.getModifierState('CapsLock'))}
              onBlur={() => setCapsLock(false)}
              maxLength={128}
              aria-invalid={error?.includes('password') ? 'true' : 'false'}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--primary)]"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'HIDE' : 'SHOW'}
            </button>
          </div>
          {capsLock && (
            <p className="auth-error-text mt-1" role="status">
              Caps Lock is on.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--on-surface-variant)]">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            Remember this device
          </label>
          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              className="auth-btn-text text-sm"
              onClick={() => setShowSchool((v) => !v)}
            >
              {showSchool ? 'Hide School Code' : 'School login?'}
            </button>
            <button
              type="button"
              className="auth-btn-text text-sm"
              onClick={() => setShowVendor((v) => !v)}
            >
              {showVendor ? 'Hide Vendor Code' : 'Vendor login?'}
            </button>
          </div>
        </div>

        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <button className="auth-btn auth-btn-primary" disabled={busy} type="submit">
          {busy ? 'Authenticating your account…' : 'Login'}
        </button>

        <div className="divider">or</div>

        <Link href="/login/otp" className="auth-btn auth-btn-tonal">
          Login with OTP
        </Link>

        <div className="flex items-center justify-between text-sm">
          <Link href="/forgot-password" className="text-[var(--primary)]">
            Forgot Password?
          </Link>
          <Link href="/account-status?status=locked" className="text-[var(--on-surface-variant)]">
            Account status
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}
