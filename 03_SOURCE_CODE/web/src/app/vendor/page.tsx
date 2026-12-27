'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { subVendorApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';
import Icon from '@/components/Icon';

/** Main Vendor console page — dashboard with real backend counts and quick links. */
export default function VendorPage() {
  const [role, setRole] = useState<string | null>(null);
  const [totalClients, setTotalClients] = useState<number | null>(null);
  const [totalProjects, setTotalProjects] = useState<number | null>(null);
  const [openOrders, setOpenOrders] = useState<number | null>(null);
  const [inProduction, setInProduction] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isVendor = role === 'vendor' || role === 'vendor_admin' || role === 'vendor_staff';

  useEffect(() => {
    setRole(getRole());
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const overview = await subVendorApi.overview(token);
        setTotalClients(overview.data?.clients ?? 0);
        setTotalProjects(overview.data?.projects ?? 0);
        setOpenOrders(overview.data?.open_orders ?? 0);
        setInProduction(overview.data?.in_production ?? 0);
      } catch (e: any) {
        setError(e.message || 'Could not load vendor overview');
      }
      setLoading(false);
    })().catch((e) => {
      setError(e.message || 'Could not load vendor overview');
      setLoading(false);
    });
  }, []);

  if (!isVendor && role !== null) {
    return (
      <div className="rounded border border-[var(--outline-variant)] bg-[var(--surface-container)] p-6 text-center text-[var(--on-surface-variant)]">
        Vendor console only for vendor roles.
      </div>
    );
  }

  return (
    <main className="vendor-page">
      <div className="vn-view-head">
        <h1 className="vn-view-title">Main Vendor Console</h1>
        <p className="vn-view-sub">
          Vendor-wide summary from the real backend. Aggregated counts shown honestly as “—” when data is unavailable.
        </p>
      </div>

      {error && <div className="vn-alert danger">{error}</div>}

      <div className="sa-kpis" style={{ margin: '16px 0' }}>
        <a href="/vendor/schools" className="kpi kpi-click">
          <div className="kpi-top">
            <span className="kpi-icon">
              <Icon name="school" size={18} />
            </span>
            <span>My Schools</span>
          </div>
          <div className="kpi-value num">{loading ? '…' : String(totalClients ?? '—')}</div>
        </a>
        <a href="/vendor/pipeline" className="kpi kpi-click">
          <div className="kpi-top">
            <span className="kpi-icon">
              <Icon name="layers" size={18} />
            </span>
            <span>Projects</span>
          </div>
          <div className="kpi-value num">{loading ? '…' : String(totalProjects ?? '—')}</div>
        </a>
        <a href="/vendor/quotes" className="kpi kpi-click">
          <div className="kpi-top">
            <span className="kpi-icon">
              <Icon name="receipt" size={18} />
            </span>
            <span>Open Orders</span>
          </div>
          <div className="kpi-value num">{loading ? '…' : String(openOrders ?? '—')}</div>
        </a>
        <a href="/vendor/proofs" className="kpi kpi-click">
          <div className="kpi-top">
            <span className="kpi-icon">
              <Icon name="image" size={18} />
            </span>
            <span>In Production</span>
          </div>
          <div className="kpi-value num">{loading ? '…' : String(inProduction ?? '—')}</div>
        </a>
      </div>

      <section className="mt-8">
        <h2 className="vn-section-title">Quick links</h2>
        <div className="vn-list">
          {[

            { href: '/vendor/schools', label: 'Schools', desc: 'Manage schools and locations' },

            { href: '/vendor/pipeline', label: 'Project workspace', desc: 'Projects and print orders' },

            { href: '/vendor/finance', label: 'Finance', desc: 'Expenses, commissions, rates' },

            { href: '/vendor/photo-studio', label: 'Photo Studio', desc: 'Student photo workflows' },

            { href: '/vendor/bulk-upload', label: 'Bulk Upload', desc: 'Batch import school data' },

          ].map((q) => (
            <a key={q.href} href={q.href} className="vn-list-row vn-link">
              <span className="vn-link">{q.label}</span>
              <span className="cell-sub">{q.desc}</span>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
