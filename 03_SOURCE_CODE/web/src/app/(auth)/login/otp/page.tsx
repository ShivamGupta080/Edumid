'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/auth/AuthShell';
import OtpInput from '@/components/auth/OtpInput';
import { normalizeMobile } from '@/lib/login';
import { useOtpTimer, OTP_MSG } from '@/lib/otp';

/**
 * Login with OTP (spec §6.5). Same backend checks as password login: account,
 * state, Membership, platform, device. Shared-mobile Student Accounts must
 * enter the User ID first (the identifier field here is always required).
 *
 * Backend: there is NO OTP-login endpoint yet (only password /auth/login and
 * /auth/verify-otp for the signup flow). This screen therefore runs a DEMO
 * path that accepts any 6-digit code and signs the user into the demo
 * dashboard. Wire it to POST /auth/otp/login (§18) once the controller exists.
 */
export default function OtpLoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<'identifier' | 'otp'>('identifier');
  const [identifier, setIdentifier] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [showSchool, setShowSchool] = useState(false);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useOtpTimer();
  const { cooldown, expiryLeft } = timer;

  const masked = normalizeMobile(identifier);

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) {
      setError('Please enter Mobile Number or User ID.');
      return;
    }
    setBusy(true);
    // TODO(m1-web): POST /auth/otp/request { identifier, purpose:'login',
    // schoolCode? } — §6.1 send limits + §6.3 cooldown. The endpoint does not
    // exist yet; the demo branch below makes the screen fully presentable.
    await new Promise((r) => setTimeout(r, 600));
    setBusy(false);
    setStep('otp');
    timer.start();
  }

  async function verifyAndLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (otp.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    setBusy(true);
    // TODO(m1-web): POST /auth/otp/login { identifier, otp, schoolCode? } —
    // same response shape as /auth/login (§18). Demo: any 6-digit code succeeds.
    if (expiryLeft <= 0) {
      setBusy(false);
      setError(OTP_MSG.expired);
      return;
    }
    await new Promise((r) => setTimeout(r, 700));
    window.sessionStorage.setItem('edumid.token', 'demo-otp-token');
    window.sessionStorage.setItem('edumid.role', 'pending_applicant');
    setBusy(false);
    router.push('/dashboard');
  }

  function resend() {
    setError(null);
    setOtp('');
    // TODO(m1-web): re-POST /auth/otp/request; §6.3 cooldown 30→60→120→300.
    timer.resend();
  }

  return (
    <AuthShell title="Login with OTP" subtitle="Sign in with a one-time code sent to your mobile">
      {step === 'identifier' ? (
        <form className="flex flex-col gap-4" onSubmit={requestOtp} noValidate>
          {showSchool && (
            <div>
              <label className="auth-label" htmlFor="otpSchool">
                School Code
              </label>
              <input
                id="otpSchool"
                className="auth-input uppercase"
                placeholder="Enter School Code"
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                maxLength={10}
              />
            </div>
          )}
          <div>
            <label className="auth-label" htmlFor="otpId">
              Mobile Number / User ID
            </label>
            <input
              id="otpId"
              className="auth-input"
              placeholder="Enter Mobile Number or User ID"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              maxLength={32}
            />
            <p className="auth-hint mt-1">
              For shared-mobile Student Accounts enter the User ID, not the mobile.
            </p>
          </div>
          <button type="button" className="auth-btn-text text-sm self-start" onClick={() => setShowSchool((v) => !v)}>
            {showSchool ? 'Hide School Code' : 'School login?'}
          </button>
          {error && (
            <div className="auth-alert auth-alert-error" role="alert">
              {error}
            </div>
          )}
          <button className="auth-btn auth-btn-primary" disabled={busy} type="submit">
            {busy ? 'Sending code…' : 'Send OTP'}
          </button>
          <Link href="/login" className="auth-btn auth-btn-text">
            Back to Login
          </Link>
        </form>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={verifyAndLogin} noValidate>
          <div className="text-center">
            <p className="auth-hint">Code sent to</p>
            <p className="font-semibold">{masked ? `+91 ${masked.slice(0, 2)}XXXXXX${masked.slice(-2)}` : 'your mobile'}</p>
          </div>
          <OtpInput value={otp} onChange={setOtp} disabled={busy} invalid={error?.includes('code')} label="Login OTP" />
          <div className="flex items-center justify-between">
            <button
              type="button"
              className="auth-btn-text text-sm"
              disabled={cooldown > 0}
              onClick={resend}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
            </button>
            <span className="auth-hint text-sm">
              {expiryLeft > 0 ? `Code expires in ${Math.floor(expiryLeft / 60)}:${String(expiryLeft % 60).padStart(2, '0')}` : OTP_MSG.expired}
            </span>
          </div>
          {error && (
            <div className="auth-alert auth-alert-error" role="alert">
              {error}
            </div>
          )}
          <button className="auth-btn auth-btn-primary" disabled={busy || otp.length !== 6} type="submit">
            {busy ? 'Signing in…' : 'Verify & Login'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
