'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

/**
 * Vendor sign-up. The backend resolves the role — this form never sends one.
 * On success the account is PENDING and receives a restricted token (MR-3);
 * the user must verify OTP + email before any data access.
 */
export default function SignUpPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [result, setResult] = useState<null | { status: string; nextStep: string; userId: string }>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await api.signUpVendor(form);
      setResult({ status: res.status, nextStep: res.nextStep, userId: res.userId });
    } catch (err: any) {
      setError(err.message || 'Sign-up failed');
    } finally {
      setBusy(false);
    }
  }

  const field = (key: keyof typeof form, label: string, type = 'text') => (
    <label className="block">
      <span className="text-sm text-slate-700">{label}</span>
      <input
        type={type}
        className="mt-1 w-full rounded border px-3 py-2"
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        required
      />
    </label>
  );

  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-xl font-semibold">Vendor sign-up</h1>
      {result ? (
        <div className="mt-4 rounded border bg-white p-4">
          <p className="font-medium">Account created — status: {result.status}</p>
          <p className="mt-1 text-sm text-slate-600">Next step: {result.nextStep}</p>
          <p className="mt-1 text-xs text-slate-500">User ID: {result.userId}</p>
        </div>
      ) : (
        <form className="mt-4 flex flex-col gap-3" onSubmit={submit}>
          {field('name', 'Business name')}
          {field('email', 'Email', 'email')}
          {field('phone', 'Phone')}
          {field('password', 'Password', 'password')}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50" disabled={busy}>
            {busy ? 'Creating…' : 'Create account'}
          </button>
        </form>
      )}
    </main>
  );
}
