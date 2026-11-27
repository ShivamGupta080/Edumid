'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

type Client = { id: string; school_code: string; name: string };

export default function ClientsPage() {
  const [role, setRole] = useState<string | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    setRole(getRole());
    if (!token) {
      setLoading(false);
      setError('Not signed in.');
      return;
    }
    api
      .listClients(token)
      .then((res) => setClients(res.data ?? []))
      .catch((e) => setError(e.message || 'Could not load clients'))
      .finally(() => setLoading(false));
  }, []);

  const isVendor = role === 'vendor_admin' || role === 'main_vendor' || role === 'school_admin';

  return (
    <main className="mx-auto max-w-6xl p-6">
      <h1 className="text-2xl font-semibold">Clients</h1>
      <p className="mt-1 text-sm text-slate-600">
        {isVendor
          ? 'Schools / clients scoped to your account. Select one to open its operations workspace.'
          : 'Client access is scoped by the backend to your role.'}
      </p>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">Loading clients…</p>
      ) : clients.length === 0 ? (
        <p className="mt-6 text-sm text-slate-600">No clients yet.</p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((c) => (
            <Link
              key={c.id}
              href={`/clients/${c.id}`}
              className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#1A237E] hover:shadow"
            >
              <p className="font-medium text-[#1A237E]">{c.name}</p>
              <p className="mt-1 text-sm text-slate-500">{c.school_code}</p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
