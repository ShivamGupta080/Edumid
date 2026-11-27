'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

/**
 * Login. The backend resolves the role — this form never sends one.
 * On success we stash the access token for the page session and go to the
 * dashboard, which renders the UI for whatever role the server returned.
 */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await api.login({ email, password });
      // Access token in sessionStorage (page session). Refresh stays in the
      // httpOnly cookie. Role is resolved server-side — never trusted here.
      window.sessionStorage.setItem('edumid.token', res.accessToken);
      window.sessionStorage.setItem('edumid.role', res.role);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-xl font-semibold">Log in</h1>
      <p className="mt-1 text-sm text-slate-600">
        Your role is resolved by the server from the verified token.
      </p>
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
    </main>
  );
}
