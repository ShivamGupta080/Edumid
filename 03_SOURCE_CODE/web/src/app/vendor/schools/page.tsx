'use client';

/**
 * Vendor Portal — Schools list (Wave 1).
 * Lists only the schools (clients) scoped to the signed-in vendor. The set is
 * resolved server-side by GET /clients; this screen decides nothing about
 * scope and renders only what the API returns. No fabricated rows (AGENTS.md).
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

interface School {
  id: string;
  school_code: string;
  name: string;
}

export default function VendorSchoolsPage() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    setLoading(true);
    vendorApi
      .listClients(token)
      .then((res) => setSchools(res.data ?? []))
      .catch((e) => setError(e.message || 'Could not load schools'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Schools</h1>
      <p className="mt-1 text-sm text-slate-600">
        Schools assigned to your vendor account. Open a school to work its roster,
        photos, template and card production.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="mt-6">
        <h2 className="text-lg font-semibold">All schools</h2>
        {loading ? (
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        ) : schools.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            No schools assigned yet. Schools appear here once the vendor is linked
            to a client server-side.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {schools.map((s) => (
              <li key={s.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <span className="font-medium text-slate-900">{s.name}</span>
                  <span className="ml-2 font-mono text-xs text-slate-500">
                    {s.school_code}
                  </span>
                </div>
                <Link
                  href={`/vendor/schools/${s.id}`}
                  className="rounded bg-[var(--primary)] px-3 py-1.5 text-sm text-[var(--on-primary)] hover:opacity-90"
                >
                  Open workspace
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
