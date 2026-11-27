'use client';

import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/auth/AuthShell';
import OtpInput from '@/components/auth/OtpInput';
import { normalizeMobile } from '@/lib/login';
import { PASSWORD_RULES, passwordScore, STRENGTH_LABEL, STRENGTH_COLOUR } from '@/lib/password';
import { useOtpTimer, OTP_MSG, fmtCountdown } from '@/lib/otp';

/**
 * Forgot Password (spec §10.2). Steps: identifier → OTP (purpose=recovery) →
 * new password with the §10.1 rules shown live → success. The request screen
 * always shows the same neutral message ("If an account exists, a code has
 * been sent") so existence is never revealed (§10.2, §14.1 rate limits).
 * Change Mobile is NOT offered during recovery (§6.2).
 *
 * Backend: the reset DTOs exist but there is no /auth/password/forgot or
 * /auth/password/reset route yet. This screen runs a DEMO path (any 6-digit
 * OTP + policy-passing password succeeds), marked with TODO.
 */
export default function ForgotPasswordPage() {
  const [step, setStep] = useState<'request' | 'otp' | 'newpass' | 'done'>('request');
  const [identifier, setIdentifier] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [showSchool, setShowSchool] = useState(false);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [neutralMsg, setNeutralMsg] = useState<string | null>(null);
  const timer = useOtpTimer();
  const { cooldown, expiryLeft } = timer;

  const score = passwordScore(password);
  const allMet = PASSWORD_RULES.every((r) => r.test(password));
  const masked = normalizeMobile(identifier);

  async function request(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) {
      setError('Please enter Mobile Number or User ID.');
      return;
    }
    setBusy(true);
    // TODO(m1-web): POST /auth/password/forgot { identifier, schoolCode? }.
    // No such endpoint yet — demo branch below. The message stays neutral
    // regardless of whether an account exists (spec §10.2).
    await new Promise((r) => setTimeout(r, 600));
    setBusy(false);
    // §10.2: always the same neutral confirmation — never reveal existence.
    setNeutralMsg('If an account exists for the details you entered, a password reset code has been sent to your mobile.');
    setStep('otp');
    timer.start();
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (otp.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    if (expiryLeft <= 0) {
      setError(OTP_MSG.expired);
      return;
    }
    setBusy(true);
    // TODO(m1-web): POST /auth/otp/verify { purpose:'recovery', ... } →
    // resetToken. Demo: any code passes. §10.2 — Change Mobile is not offered.
    await new Promise((r) => setTimeout(r, 600));
    setBusy(false);
    setStep('newpass');
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!allMet) {
      setError('Choose a stronger password.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    // TODO(m1-web): POST /auth/password/reset { resetToken, newPassword } —
    // token is single-use, valid 10 min after OTP success (§10.2). Demo.
    await new Promise((r) => setTimeout(r, 700));
    setBusy(false);
    setStep('done');
  }

  if (step === 'done') {
    return (
      <AuthShell title="Password Reset Successfully" subtitle="You can now log in with your new password.">
        <div className="auth-alert auth-alert-success">
          Your password was changed. Other active sessions have been signed out (§10.2).
        </div>
        <Link href="/login" className="auth-btn auth-btn-primary mt-4 w-full">
          Go to Login
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Forgot Password?" subtitle="Recover access to your EdumID account">
      {step === 'request' && (
        <form className="flex flex-col gap-4" onSubmit={request} noValidate>
          {showSchool && (
            <div>
              <label className="auth-label" htmlFor="fpSchool">
                School Code
              </label>
              <input
                id="fpSchool"
                className="auth-input uppercase"
                placeholder="Enter School Code"
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                maxLength={10}
              />
            </div>
          )}
          <div>
            <label className="auth-label" htmlFor="fpId">
              Mobile Number / User ID
            </label>
            <input
              id="fpId"
              className="auth-input"
              placeholder="Enter Mobile Number or User ID"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              maxLength={32}
            />
          </div>
          <button type="button" className="auth-btn-text text-sm self-start" onClick={() => setShowSchool((v) => !v)}>
            {showSchool ? 'Hide School Code' : 'School login?'}
          </button>
          {error && (
            <div className="auth-alert auth-alert-error" role="alert">
              {error}
            </div>
          )}
          <div className="auth-alert" role="status" style={{ background: 'var(--info-container)', color: 'var(--info)' }}>
            {neutralMsg ?? 'For your security, we always show the same confirmation whether or not an account exists.'}
          </div>
          <button className="auth-btn auth-btn-primary" disabled={busy} type="submit">
            {busy ? 'Sending code…' : 'Continue'}
          </button>
          <Link href="/login" className="auth-btn auth-btn-text">
            Back to Login
          </Link>
        </form>
      )}

      {step === 'otp' && (
        <form className="flex flex-col gap-4" onSubmit={verifyOtp} noValidate>
          <div className="text-center">
            <p className="auth-hint">Code sent to</p>
            <p className="font-semibold">{masked ? `+91 ${masked.slice(0, 2)}XXXXXX${masked.slice(-2)}` : 'your mobile'}</p>
          </div>
          <OtpInput value={otp} onChange={setOtp} disabled={busy} invalid={!!error} label="Recovery code" />
          <div className="flex items-center justify-between">
            <button
              type="button"
              className="auth-btn-text text-sm"
              disabled={cooldown > 0}
              onClick={() => {
                setOtp('');
                timer.resend();
              }}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
            </button>
            <span className="auth-hint text-sm">
              {expiryLeft > 0 ? `Code expires in ${fmtCountdown(expiryLeft)}` : OTP_MSG.expired}
            </span>
          </div>
          {error && (
            <div className="auth-alert auth-alert-error" role="alert">
              {error}
            </div>
          )}
          <button className="auth-btn auth-btn-primary" disabled={busy || otp.length !== 6} type="submit">
            {busy ? 'Verifying…' : 'Verify'}
          </button>
        </form>
      )}

      {step === 'newpass' && (
        <form className="flex flex-col gap-4" onSubmit={reset} noValidate>
          <div>
            <label className="auth-label" htmlFor="np">
              New Password
            </label>
            <div className="relative">
              <input
                id="np"
                className="auth-input pr-12"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={128}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--primary)]"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? 'HIDE' : 'SHOW'}
              </button>
            </div>
            <div className="meter mt-2">
              <span style={{ width: `${(score / 4) * 100}%`, background: STRENGTH_COLOUR[score] }} />
            </div>
            <p className="auth-hint mt-1">
              Strength: {STRENGTH_LABEL[score]}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PASSWORD_RULES.map((r) => (
              <div key={r.key} className="rule" data-met={r.test(password)}>
                <span>{r.test(password) ? '✓' : '○'}</span> {r.label}
              </div>
            ))}
          </div>
          <div>
            <label className="auth-label" htmlFor="cf">
              Confirm Password
            </label>
            <input
              id="cf"
              className="auth-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              maxLength={128}
              aria-invalid={confirm.length > 0 && confirm !== password ? 'true' : 'false'}
            />
          </div>
          {error && (
            <div className="auth-alert auth-alert-error" role="alert">
              {error}
            </div>
          )}
          <button className="auth-btn auth-btn-primary" disabled={busy || !allMet} type="submit">
            {busy ? 'Resetting…' : 'Reset Password'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
