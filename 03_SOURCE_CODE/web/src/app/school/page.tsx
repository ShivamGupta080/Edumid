'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { schoolApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

/**
 * School overview (Wave 4). Reads the caller's own school summary from
 * GET /school/overview. No cross-campus access (PRS C22) — the backend scopes
 * everything to the authenticated caller's campus.
 */
export default function SchoolOverviewPage() {
  const [role, setRole] = useState<string | null>(null);
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    setLoading(true);
    schoolApi
      .overview(token)
      .then((res) => setOverview(res.data ?? null))
      .catch((e) => setError(e.message || 'Could not load overview'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setRole(getRole());
    load();
  }, [load]);

  const schoolName = overview?.school_name ?? overview?.name ?? null;

  return (
    <div>
      <h1 className="text-2xl font-semibold">{schoolName ? String(schoolName) : 'Overview'}</h1>
      <p className="mt-1 text-sm text-on-surface-variant">
        {schoolName ? 'Your campus at a glance.' : 'Your campus at a glance.'}
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-on-surface-variant">Loading…</p>
      ) : overview ? (
        <section className="mt-6 grid gap-4 sm:grid-cols-3">
          {Object.entries(overview)
            .filter(([k]) => !['school_name', 'name'].includes(k))
            .map(([k, v]) => (
              <div key={k} className="rounded-lg border border-outline-variant bg-surface p-4">
                <p className="text-sm capitalize text-on-surface-variant">{k.replace(/_/g, ' ')}</p>
                <p className="mt-1 text-2xl font-semibold text-on-surface">
                  {typeof v === 'number' ? v.toLocaleString() : String(v ?? '—')}
                </p>
              </div>
            ))}
        </section>
      ) : (
        <div className="mt-6 rounded border border-outline-variant bg-surface p-6 text-center text-sm text-on-surface-variant">
          No overview data yet.
        </div>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Quick links</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            { href: '/school/students', label: 'Students', desc: 'Roster, classes, corrections' },
            { href: '/school/proofs', label: 'Proof approval', desc: 'Review & sign off card proofs' },
            { href: '/school/payments', label: 'Payments', desc: 'Invoices & payment intents' },
            { href: '/school/complaints', label: 'Complaints', desc: 'Raised issues & status' },
            { href: '/school/team', label: 'Team', desc: 'Teachers & staff' },
          ].map((q) => (
            <Link
              key={q.href}
              href={q.href}
              className="rounded-lg border border-outline-variant bg-surface p-4 hover:border-primary"
            >
              <p className="font-medium text-on-surface">{q.label}</p>
              <p className="mt-0.5 text-sm text-on-surface-variant">{q.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}