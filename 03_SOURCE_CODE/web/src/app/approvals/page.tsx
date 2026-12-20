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
 *
 * M3 fidelity (F-05a): Material You presentation matching the approved
 * super_admin_console.html prototype (.btn-primary filled brand, .btn-outline,
 * C2/C41 vendor-application review). Brand colour comes from --primary /
 * --on-primary in src/app/globals.css (Hermes palette) — never a hex here.
 * API logic unchanged — only the presentation.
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
    <main className="mx-auto max-w-4xl p-6" style={{ background: 'var(--surface, #FBF8FF)' }}>
      <h1 className="text-2xl font-semibold" style={{ color: 'var(--on-surface, #1A1B21)' }}>
        Vendor Applications
      </h1>
      <p className="mt-1 text-sm" style={{ color: 'var(--on-surface-variant, #44464F)' }}>
        Approve or reject pending vendor applications. Only a super admin can act.
      </p>

      {!isSuperAdmin && role !== null && (
        <div
          className="mt-6 rounded-xl border p-6 text-center"
          style={{
            background: 'var(--surface, #FBF8FF)',
            borderColor: 'var(--outline-variant, #C4C5CF)',
            color: 'var(--on-surface-variant, #44464F)',
          }}
        >
          Super admin only.
        </div>
      )}

      {isSuperAdmin && (
        <>
          {error && (
            <p className="mt-4 text-sm" style={{ color: 'var(--error, #B3261E)' }}>
              {error}
            </p>
          )}
          {loading ? (
            <p className="mt-6 text-sm" style={{ color: 'var(--on-surface-variant, #44464F)' }}>
              Loading applications…
            </p>
          ) : apps.length === 0 ? (
            <div
              className="mt-6 rounded-xl border p-6 text-center text-sm"
              style={{
                background: 'var(--surface, #FBF8FF)',
                borderColor: 'var(--outline-variant, #C4C5CF)',
                color: 'var(--on-surface-variant, #44464F)',
              }}
            >
              No pending applications.
            </div>
          ) : (
            <ul
              className="mt-6 divide-y overflow-hidden rounded-2xl border"
              style={{
                background: 'var(--surface, #FBF8FF)',
                borderColor: 'var(--outline-variant, #C4C5CF)',
                boxShadow: 'var(--elev-1, 0 1px 2px rgba(0,0,0,.08))',
              }}
            >
              {apps.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <p className="font-medium" style={{ color: 'var(--on-surface, #1A1B21)' }}>
                      {a.applicant_name || a.email}
                    </p>
                    <p className="text-sm" style={{ color: 'var(--on-surface-variant, #44464F)' }}>
                      {a.email}
                    </p>
                    {a.phone && (
                      <p className="text-sm" style={{ color: 'var(--on-surface-variant, #44464F)' }}>
                        {a.phone}
                      </p>
                    )}
                    {a.created_at && (
                      <p className="text-xs" style={{ color: 'var(--outline, #90909A)' }}>
                        Applied {new Date(a.created_at).toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => void decide(a.id, 'approve')}
                      disabled={busyId === a.id}
                      className="rounded-lg px-4 py-2 text-sm font-medium text-white transition disabled:opacity-50"
                      style={{ background: 'var(--primary)' }}
                    >
                      {busyId === a.id ? '…' : 'Approve'}
                    </button>
                    <button
                      onClick={() => void decide(a.id, 'reject')}
                      disabled={busyId === a.id}
                      className="rounded-lg border px-4 py-2 text-sm font-medium transition hover:bg-red-50 disabled:opacity-50"
                      style={{ borderColor: 'var(--error, #B3261E)', color: 'var(--error, #B3261E)' }}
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
