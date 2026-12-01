'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Vendor dashboard (Wave 1). Reads only what the backend actually exposes
 * today: the vendor's schools (clients) and each school's roster counts.
 * No fabricated metrics — numbers are empty until the corresponding backend
 * list endpoints (orders, production, invoices roll-up) exist.
 */

interface School {
  id: string;
  school_code: string;
  name: string;
}

export default function VendorDashboardPage() {
  const [schools, setSchools] = useState<School[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    vendorApi
      .listClients(token)
      .then(async (res) => {
        const list = res.data ?? [];
        setSchools(list);
        // Pull roster counts per school (real endpoint); tolerate failures.
        const entries = await Promise.all(
          list.map(async (s) => {
            try {
              const c = await vendorApi.rosterCounts(token, s.id);
              const vals: number[] = Object.values((c ?? {}) as Record<string, number>);
              const total = vals.reduce((a, b) => a + (b || 0), 0);
              return [s.id, total] as const;
            } catch {
              return [s.id, 0] as const;
            }
          }),
        );
        setCounts(Object.fromEntries(entries));
      })
      .catch((e) => setError(e.message || 'Could not load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  const totalStudents = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="mt-1 text-sm text-slate-600">
        Your schools and their current roster size.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Schools" value={loading ? '…' : String(schools.length)} />
        <StatCard
          label="Students on roster"
          value={loading ? '…' : totalStudents.toLocaleString()}
        />
        <StatCard label="Orders in flight" value="—" hint="Order list endpoint pending" />
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Schools</h2>
        {loading ? (
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        ) : schools.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">No schools assigned yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {schools.map((s) => (
              <li key={s.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <Link
                    href={`/vendor/schools/${s.id}`}
                    className="font-medium text-slate-900 hover:text-[#4F46E5]"
                  >
                    {s.name}
                  </Link>
                  <span className="ml-2 font-mono text-xs text-slate-500">
                    {s.school_code}
                  </span>
                </div>
                <span className="text-sm text-slate-600">
                  {counts[s.id] ?? 0} students
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}