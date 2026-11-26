'use client';

import { useState } from 'react';

/**
 * Login. The backend resolves the role — this form never sends one.
 * A successful login returns access + refresh; the refresh token is kept in an
 * httpOnly cookie by the API in production. Authorization is enforced server-side.
 */
export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setRole(null);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }), // no role sent — backend resolves it
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login failed');
      setRole(data.role);
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-xl font-semibold">Log in</h1>
      {role ? (
        <div className="mt-4 rounded border bg-white p-4">
          <p className="font-medium">Logged in. Role: {role}</p>
          <p className="mt-1 text-sm text-slate-600">Role resolved by the backend from the verified token.</p>
        </div>
      ) : (
        <form className="mt-4 flex flex-col gap-3" onSubmit={submit}>
          <label className="block">
            <span className="text-sm text-slate-700">Email</span>
            <input type="email" className="mt-1 w-full rounded border px-3 py-2" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="block">
            <span className="text-sm text-slate-700">Password</span>
            <input type="password" className="mt-1 w-full rounded border px-3 py-2" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      )}
    </main>
  );
}
