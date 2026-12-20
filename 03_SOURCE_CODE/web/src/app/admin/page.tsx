'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, adminApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';
import Icon from '@/components/Icon';

/**
 * Super-admin overview (Wave 3). Aggregates only what the backend actually
 * exposes: pending vendor applications, recent audit events, platform settings
 * count. No fabricated platform metrics — the vendor/PM/finance aggregate
 * endpoints do not exist yet and are listed as planned in the shell.
 */
export default function AdminOverviewPage() {
  const [role, setRole] = useState<string | null>(null);
  const [pendingApps, setPendingApps] = useState<number | null>(null);
  const [auditCount, setAuditCount] = useState<number | null>(null);
  const [settingsCount, setSettingsCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isSuperAdmin = role === 'super_admin';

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
        const apps = await api.listApplications(token);
        setPendingApps((apps.data ?? []).length);
      } catch {
        setPendingApps(null);
      }
      try {
        const audit = await adminApi.listAudit(token, 50);
        setAuditCount((audit.data ?? []).length);
      } catch {
        setAuditCount(null);
      }
      try {
        const s = await adminApi.listSettings(token, 'platform');
        setSettingsCount((s.data ?? []).length);
      } catch {
        setSettingsCount(null);
      }
      setLoading(false);
    })().catch((e) => {
      setError(e.message || 'Could not load overview');
      setLoading(false);
    });
  }, []);

  if (!isSuperAdmin && role !== null) {
    return (
      <div className="rounded border border-[var(--outline-variant)] bg-[var(--surface-container)] p-6 text-center text-[var(--on-surface-variant)]">
        Super admin only.
      </div>
    );
  }

  return (
    <div>
      <div className="vn-view-head">
        <h1 className="vn-view-title">Platform overview</h1>
        <p className="vn-view-sub">
          Platform-wide summary from the real backend. Vendor/PM/finance aggregate
          endpoints are still pending — shown honestly as “—”.
        </p>
      </div>

      {error && (
        <div className="vn-alert danger">{error}</div>
      )}

      {/* M3 KPI grid — markup from super_admin_console prototype (.sa-kpis/.kpi). */}
      <div className="sa-kpis">
        <a href="/admin/applications" className="kpi kpi-click">
          <div className="kpi-top">
            <span className="kpi-icon"><Icon name="clipboard" size={18} /></span>
            Pending applications
          </div>
          <div className="kpi-value num">{loading ? '…' : String(pendingApps ?? '—')}</div>
        </a>
        <a href="/admin/audit" className="kpi kpi-click">
          <div className="kpi-top">
            <span className="kpi-icon"><Icon name="history" size={18} /></span>
            Recent audit events
          </div>
          <div className="kpi-value num">{loading ? '…' : String(auditCount ?? '—')}</div>
        </a>
        <a href="/admin/settings" className="kpi kpi-click">
          <div className="kpi-top">
            <span className="kpi-icon"><Icon name="settings" size={18} /></span>
            Platform settings
          </div>
          <div className="kpi-value num">{loading ? '…' : String(settingsCount ?? '—')}</div>
        </a>
      </div>

      <section className="mt-8">
        <h2 className="vn-section-title">Quick links</h2>
        <div className="vn-list">
          {[
            { href: '/admin/applications', label: 'Approve vendors', desc: 'Print-partner applications' },
            { href: '/admin/audit', label: 'Audit trail', desc: 'Append-only event log' },
            { href: '/admin/settings', label: 'Platform settings', desc: 'Scoped key/value settings' },
          ].map((q) => (
            <a key={q.href} href={q.href} className="vn-list-row vn-link">
              <span className="vn-link">{q.label}</span>
              <span className="cell-sub">{q.desc}</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}