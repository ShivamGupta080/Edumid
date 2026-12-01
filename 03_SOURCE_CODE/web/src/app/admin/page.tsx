'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, adminApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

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
      <div className="rounded border border-slate-200 bg-white p-6 text-center text-slate-600">
        Super admin only.
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Overview</h1>
      <p className="mt-1 text-sm text-slate-600">
        Platform-wide summary from the real backend.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link href="/admin/applications" className="block">
          <StatCard label="Pending applications" value={loading ? '…' : String(pendingApps ?? '—')} />
        </Link>
        <Link href="/admin/audit" className="block">
          <StatCard label="Recent audit events" value={loading ? '…' : String(auditCount ?? '—')} />
        </Link>
        <Link href="/admin/settings" className="block">
          <StatCard label="Platform settings" value={loading ? '…' : String(settingsCount ?? '—')} />
        </Link>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Quick links</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            { href: '/admin/applications', label: 'Approve vendors', desc: 'Print-partner applications' },
            { href: '/admin/audit', label: 'Audit trail', desc: 'Append-only event log' },
            { href: '/admin/settings', label: 'Platform settings', desc: 'Scoped key/value settings' },
          ].map((q) => (
            <Link
              key={q.href}
              href={q.href}
              className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[#4F46E5]"
            >
              <p className="font-medium text-slate-900">{q.label}</p>
              <p className="mt-0.5 text-sm text-slate-600">{q.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}