'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { VendorApplication } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

/**
 * Super-admin approvals. GET /vendor/applications lists pending vendor
 * applications; Approve/Reject call the decision endpoints. Role is read from
 * the verified login (server-resolved) — non-super-admins see a notice, never
 * the decision controls.
 */
export default function ApprovalsPage() {
  const [role, setRole] = useState<string | null>(null);
  const [apps, setApps] = useState<VendorApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const isSuperAdmin = role === 'super_admin';

  const load = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    setLoading(true);
    api
      .listApplications(token)
      .then((res) => setApps(res.data ?? []))
      .catch((e) => setError(e.message || 'Could not load applications'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setRole(getRole());
    load();
  }, [load]);

  async function decide(id: string, action: 'approve' | 'reject') {
    const token = getToken();
    if (!token) return;
    setBusyId(id);
    setError(null);
    try {
      if (action === 'approve') await api.approveApplication(token, id);
      else await api.rejectApplication(token, id);
      setApps((prev) => prev.filter((a) => a.id !== id));
    } catch (e: any) {
      setError(e.message || 'Decision failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-4xl p-6">
      <h1 className="text-2xl font-semibold">Vendor Applications</h1>
      <p className="mt-1 text-sm text-slate-600">
        Approve or reject pending vendor applications. Only a super admin can act.
      </p>

      {!isSuperAdmin && role !== null && (
        <div className="mt-6 rounded border border-slate-200 bg-white p-6 text-center text-slate-600">
          Super admin only.
        </div>
      )}

      {isSuperAdmin && (
        <>
          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
          {loading ? (
            <p className="mt-6 text-sm text-slate-500">Loading applications…</p>
          ) : apps.length === 0 ? (
            <div className="mt-6 rounded border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
              No pending applications.
            </div>
          ) : (
            <ul className="mt-6 divide-y rounded border border-slate-200 bg-white">
              {apps.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="font-medium">{a.applicant_name || a.email}</p>
                    <p className="text-sm text-slate-600">{a.email}</p>
                    {a.phone && <p className="text-sm text-slate-500">{a.phone}</p>}
                    {a.created_at && (
                      <p className="text-xs text-slate-400">
                        Applied {new Date(a.created_at).toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => void decide(a.id, 'approve')}
                      disabled={busyId === a.id}
                      className="rounded bg-[#1A237E] px-3 py-1.5 text-sm text-white disabled:opacity-50"
                    >
                      {busyId === a.id ? '…' : 'Approve'}
                    </button>
                    <button
                      onClick={() => void decide(a.id, 'reject')}
                      disabled={busyId === a.id}
                      className="rounded border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      {busyId === a.id ? '…' : 'Reject'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
