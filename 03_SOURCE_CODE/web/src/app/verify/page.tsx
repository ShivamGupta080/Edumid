'use client';

import { useState } from 'react';

/**
 * Account verification screen. Sign-up yields a PENDING account + restricted
 * token (MR-3). The user must confirm the 6-digit OTP (BR-021/030) and verify
 * email (BR-030) before any data access. No role data is touched here.
 */
export default function VerifyPage() {
  const [userId, setUserId] = useState('');
  const [otp, setOtp] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  // TODO(m1-web): send access token from sign-up; here we pass userId for the
  // demo flow. The API verifies using the restricted token's subject in prod.

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    try {
      const res = await fetch('/api/v1/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Verification failed');
      setDone(true);
      setMessage('Verified. Pending vendor_admin approval (C52).');
    } catch (err: any) {
      setMessage(err.message || 'Verification failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-xl font-semibold">Verify your account</h1>
      {done ? (
        <div className="mt-4 rounded border bg-white p-4">
          <p className="font-medium text-green-700">{message}</p>
        </div>
      ) : (
        <form className="mt-4 flex flex-col gap-3" onSubmit={submit}>
          <label className="block">
            <span className="text-sm text-slate-700">User ID (from sign-up)</span>
            <input className="mt-1 w-full rounded border px-3 py-2" value={userId} onChange={(e) => setUserId(e.target.value)} required />
          </label>
          <label className="block">
            <span className="text-sm text-slate-700">6-digit OTP (sent over SMS/email)</span>
            <input className="mt-1 w-full rounded border px-3 py-2" value={otp} onChange={(e) => setOtp(e.target.value)} maxLength={6} required />
          </label>
          {message && <p className="text-sm text-red-600">{message}</p>}
          <button className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50" disabled={busy}>
            {busy ? 'Verifying…' : 'Verify'}
          </button>
        </form>
      )}
    </main>
  );
}
