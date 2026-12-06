'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';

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
      <div className="vn-view-head">
        <h1 className="vn-view-title">Business overview</h1>
        <p className="vn-view-sub">
          Your clients and their current roster. Metrics whose backend endpoints
          are still pending are shown honestly as “—”.
        </p>
      </div>

      {error && (
        <div className="vn-alert danger">{error}</div>
      )}

      {/* M3 KPI grid — markup ported from vendor_console prototype (.vn-kpis/.kpi). */}
      <div className="vn-kpis">
        <Kpi label="My Clients" icon="school" value={loading ? '…' : String(schools.length)} />
        <Kpi
          label="Students on roster"
          icon="users"
          value={loading ? '…' : totalStudents.toLocaleString()}
        />
        <Kpi label="My Staff" icon="users" value="—" pending />
        <Kpi label="Orders in flight" icon="printer" value="—" pending />
      </div>

      <section className="mt-8">
        <h2 className="vn-section-title">Clients</h2>
        {loading ? (
          <p className="vn-empty">Loading…</p>
        ) : schools.length === 0 ? (
          <p className="vn-empty">No schools assigned yet.</p>
        ) : (
          <ul className="vn-list">
            {schools.map((s) => (
              <li key={s.id} className="vn-list-row">
                <div>
                  <a href={`/vendor/schools/${s.id}`} className="vn-link">
                    {s.name}
                  </a>
                  <span className="cell-sub mono">{s.school_code}</span>
                </div>
                <span className="cell-sub">{counts[s.id] ?? 0} students</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** M3 KPI tile — structure from vendor_console prototype (.kpi). */
function Kpi({
  label,
  icon,
  value,
  pending,
}: {
  label: string;
  icon: string;
  value: string;
  pending?: boolean;
}) {
  return (
    <div className="kpi">
      <div className="kpi-top">
        <span className="kpi-icon"><Icon name={icon} size={18} /></span>
        {label}
      </div>
      <div className="kpi-value num" style={pending ? { color: 'var(--outline)' } : undefined}>
        {value}
      </div>
    </div>
  );
}