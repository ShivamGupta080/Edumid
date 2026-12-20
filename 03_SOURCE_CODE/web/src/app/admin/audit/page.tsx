'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

/**
 * Super-admin audit trail (Wave 3). GET /audit returns the most recent
 * append-only events (platform/super_admin only). Append-only by construction
 * — this screen is read-only by design.
 */
interface AuditRow {
  id: number;
  actor_id: string | null;
  action: string;
  target: string | null;
  tenant: string | null;
  meta: Record<string, unknown> | null;
  created_at: string;
}

export default function AdminAuditPage() {
  const [role, setRole] = useState<string | null>(null);
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isSuperAdmin = role === 'super_admin';

  const load = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    setLoading(true);
    adminApi
      .listAudit(token, 50)
      .then((res) => setRows(res.data ?? []))
      .catch((e) => setError(e.message || 'Could not load audit trail'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setRole(getRole());
    load();
  }, [load]);

  if (!isSuperAdmin && role !== null) {
    return (
      <div className="rounded border border-[var(--outline-variant)] bg-[var(--surface-container)] p-6 text-center text-[var(--on-surface-variant)]">
        Super admin only.
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Audit Trail</h1>
      <p className="mt-1 text-sm text-slate-600">
        Append-only event log (most recent 50).
      </p>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">Loading audit events…</p>
      ) : rows.length === 0 ? (
        <div className="mt-6 rounded border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          No audit events yet.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">#</th>
                <th className="px-4 py-2">Time</th>
                <th className="px-4 py-2">Action</th>
                <th className="px-4 py-2">Actor</th>
                <th className="px-4 py-2">Target</th>
                <th className="px-4 py-2">Tenant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2 font-mono text-xs text-slate-400">{r.id}</td>
                  <td className="px-4 py-2 whitespace-nowrap text-xs text-slate-500">
                    {new Date(r.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-900">{r.action}</td>
                  <td className="px-4 py-2 text-slate-600">{r.actor_id ?? '—'}</td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-500">
                    {r.target ?? '—'}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-500">
                    {r.tenant ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}