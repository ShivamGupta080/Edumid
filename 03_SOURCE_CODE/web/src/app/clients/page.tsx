'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

type Client = { id: string; school_code: string; name: string };

/**
 * Clients / schools workspace selector. GET /clients (scoped to the caller's
 * role/tenant) lists schools; selecting one opens its operations workspace.
 *
 * M3 fidelity (F-05b): Material You presentation matching the approved
 * vendor_console.html client cards. Brand colour comes from --primary /
 * --on-surface / --outline in src/app/globals.css (Hermes palette), C72
 * linked-vendor scope. API logic unchanged — only the presentation.
 */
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
    <main className="mx-auto max-w-6xl p-6" style={{ background: 'var(--surface, #FBF8FF)' }}>
      <h1 className="text-2xl font-semibold" style={{ color: 'var(--on-surface, #1A1B21)' }}>
        Clients
      </h1>
      <p className="mt-1 text-sm" style={{ color: 'var(--on-surface-variant, #44464F)' }}>
        {isVendor
          ? 'Schools / clients scoped to your account. Select one to open its operations workspace.'
          : 'Client access is scoped by the backend to your role.'}
      </p>

      {error && (
        <p className="mt-4 text-sm" style={{ color: 'var(--error, #B3261E)' }}>
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-sm" style={{ color: 'var(--on-surface-variant, #44464F)' }}>
          Loading clients…
        </p>
      ) : clients.length === 0 ? (
        <p className="mt-6 text-sm" style={{ color: 'var(--on-surface-variant, #44464F)' }}>
          No clients yet.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((c) => (
            <Link
              key={c.id}
              href={`/clients/${c.id}`}
              className="rounded-2xl border p-5 transition hover:shadow-md"
              style={{
                background: 'var(--surface, #FBF8FF)',
                borderColor: 'var(--outline-variant, #C4C5CF)',
                boxShadow: 'var(--elev-1, 0 1px 2px rgba(0,0,0,.08))',
              }}
            >
              <p className="font-medium" style={{ color: 'var(--primary)' }}>
                {c.name}
              </p>
              <p className="mt-1 text-sm" style={{ color: 'var(--on-surface-variant, #44464F)' }}>
                {c.school_code}
              </p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
