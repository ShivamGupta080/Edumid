'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/auth/AuthShell';
import OtpInput from '@/components/auth/OtpInput';
import { api } from '@/lib/api';

/**
 * MFA step (spec §11 + C60). Shown after a successful password login when the
 * account has mandatory MFA. 6-digit TOTP (authenticator app); verify via
 * POST /auth/mfa/verify with the pending-login `challenge` id.
 *
 * The backend's /auth/mfa/verify needs an authenticated (non-restricted) token,
 * which does not exist at sign-in challenge time. So TODAY this screen runs a
 * DEMO path: any 6-digit code passes. Wire the real challenge handshake
 * (login returns mfaChallenge → POST /auth/mfa/verify { code, challenge })
 * once the backend exposes a challenge-aware verify.
 */
export default function MfaPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    // login stored the pending MFA challenge (if the server returned one).
    setChallenge(window.sessionStorage.getItem('edumid.mfaChallenge'));
  }, []);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (code.length !== 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    try {
      // TODO(m1-web): the real sign-in challenge handshake is not built yet.
      // When the backend issues a challenge, call api.mfaVerify(token, code,
      // challenge) here. Demo branch: any 6-digit code succeeds.
      const token = window.sessionStorage.getItem('edumid.token') ?? '';
      if (token && challenge) {
        await api.mfaVerify(token, code, challenge);
      } else {
        await new Promise((r) => setTimeout(r, 700));
      }
      setBusy(false);
      router.push('/dashboard');
    } catch (err: any) {
      setBusy(false);
      setError(err?.message || 'Invalid or expired code. Try again.');
    }
  }

  async function enrol() {
    setEnrolling(true);
    // TODO(m1-web): POST /auth/mfa/enroll (returns base32 secret) →
    // confirm with a code. The backend has these endpoints but they require an
    // authenticated token; the sign-in-time enrolment handshake is not wired.
    await new Promise((r) => setTimeout(r, 600));
    setEnrolling(false);
    setError('MFA enrolment is not available at sign-in yet. Complete it from your profile after logging in.');
  }

  return (
    <AuthShell title="Two-factor authentication" subtitle="Enter the 6-digit code from your authenticator app">
      <form className="flex flex-col gap-4" onSubmit={verify} noValidate>
        <OtpInput value={code} onChange={setCode} disabled={busy} invalid={!!error} label="Authenticator code" />
        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            {error}
          </div>
        )}
        <button className="auth-btn auth-btn-primary" disabled={busy || code.length !== 6} type="submit">
          {busy ? 'Verifying…' : 'Verify & Continue'}
        </button>
        <button type="button" className="auth-btn auth-btn-text" onClick={enrol} disabled={enrolling}>
          {enrolling ? 'Opening enrolment…' : 'Set up MFA (enrol)'}
        </button>
        <Link href="/login" className="auth-btn auth-btn-text">
          Back to Login
        </Link>
      </form>
    </AuthShell>
  );
}
