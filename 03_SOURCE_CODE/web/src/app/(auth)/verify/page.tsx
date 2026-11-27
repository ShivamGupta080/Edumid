'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/auth/AuthShell';
import OtpInput from '@/components/auth/OtpInput';
import { api } from '@/lib/api';
import { useOtpTimer, OTP_MSG, fmtCountdown } from '@/lib/otp';

/**
 * Account verification screen (restored from the original /verify route).
 * Sign-up yields a PENDING account + restricted token (MR-3). The user
 * confirms the 6-digit OTP (BR-021/030) and verifies email before any data
 * access. No role data is touched here.
 *
 * Real contract: POST /auth/verify-otp { code } (api.verifyOtp) authenticated
 * by the restricted token stashed by the signup wizard ('edumid.signup.token').
 * If no token is present (user landed here directly), route back to
 * /signup/vendor — there is no legacy unauthenticated verification endpoint.
 */
export default function VerifyPage() {
  const router = useRouter();
  const [otp, setOtp] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useOtpTimer();
  const { cooldown, expiryLeft } = timer;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const token = window.sessionStorage.getItem('edumid.signup.token') ?? '';
      if (!token) {
        // No pending restricted token → this screen cannot verify anything.
        // Send the applicant back to the signup flow with a clear message.
        setMessage('No pending signup found in this session. Please start a vendor registration first.');
        router.push('/signup/vendor');
        return;
      }
      if (expiryLeft <= 0) {
        setMessage(OTP_MSG.expired);
        return;
      }
      // Real endpoint (MR-3 restricted-token auth). TODO: also call
      // api.verifyEmail with 'edumid.signup.emailToken' once stored.
      await api.verifyOtp(token, otp);
      setDone(true);
      setMessage('Verified. Pending vendor_admin approval (C52).');
    } catch (err: any) {
      setMessage(err.message || 'Verification failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Verify your account" subtitle="Confirm the code sent to your mobile">
      {done ? (
        <div className="auth-alert auth-alert-success">{message}</div>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <div>
            <label className="auth-label">6-digit OTP (sent over SMS/email)</label>
            <OtpInput value={otp} onChange={setOtp} disabled={busy} invalid={!!message} label="Verification code" />
          </div>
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
          {message && (
            <div className="auth-alert auth-alert-error" role="alert">
              {message}
            </div>
          )}
          <button className="auth-btn auth-btn-primary" disabled={busy || otp.length !== 6} type="submit">
            {busy ? 'Verifying…' : 'Verify'}
          </button>
          <Link href="/login" className="auth-btn auth-btn-text">
            Back to Login
          </Link>
        </form>
      )}
    </AuthShell>
  );
}
