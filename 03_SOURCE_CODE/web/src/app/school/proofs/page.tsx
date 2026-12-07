'use client';

/**
 * School — Proof Approval (Wave 4).
 *
 * Wired to the REAL school module (backend/src/modules/school):
 *   GET  /school/proofs                    → school-data.service.proofs()
 *        rows: { id, status, version, createdAt }   (camelCase `createdAt` —
 *        the service maps p.created_at → createdAt; do NOT expect created_at here)
 *   POST /school/proofs/:proofId/sign-off  → school-proof.controller sign-off
 *        returns { data: { proof_id, status: 'approved', signed_by } }
 *
 * No student/photo fields are invented — the proofs list returns only
 * id/status/version/createdAt. Sign-off authorization (RBAC `proof.approve`
 * + ABAC Principal/delegation) is enforced server-side (C36/C88/C89); the
 * browser only renders the outcome. No fake proofs are shown.
 */

import { useCallback, useEffect, useState } from 'react';
import { schoolApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

/** Row mirrors school-data.service.proofs() SELECT mapping. */
interface ProofRow {
  id: string;
  status: string | null;
  version: number | null;
  createdAt: string | null;
}

const STATUS_CHIP: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700',
  in_review: 'bg-blue-50 text-blue-700',
  approved: 'bg-green-50 text-success',
  rejected: 'bg-red-50 text-danger',
};

export default function SchoolProofsPage() {
  const [role, setRole] = useState<string | null>(null);
  const [proofs, setProofs] = useState<ProofRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    setLoading(true);
    schoolApi
      .proofs(token)
      .then((res) => setProofs(((res.data ?? []) as unknown as ProofRow[]) ?? []))
      .catch((e) => setError(e.message || 'Could not load proofs'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setRole(getRole());
    load();
  }, [load]);

  /**
   * Sign off one proof. The backend stamps it 'approved' and appends an
   * audited review row; only roles holding `proof.approve` (Principal /
   * Super Principal / an ACTIVE delegation) reach this — a non-delegated VP
   * gets 403 NOT_DELEGATED, surfaced below. We refresh the list on success.
   */
  async function signOff(proof: ProofRow) {
    const token = getToken();
    if (!token) return;
    setBusyId(proof.id);
    setError(null);
    setNotice(null);
    try {
      const res = await schoolApi.signOffProof(token, proof.id);
      const st = res.data?.status ?? 'approved';
      setNotice(`Proof ${proof.id} signed off — status “${st}”.`);
      load();
    } catch (e: any) {
      setError(e.message || 'Could not sign off proof');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Proof Approval</h1>
      <p className="mt-1 text-sm text-on-surface-variant">
        Review and sign off your campus card proofs.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-success">{notice}</p>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-on-surface-variant">Loading proofs…</p>
      ) : proofs.length === 0 ? (
        <div className="mt-6 rounded border border-outline-variant bg-surface p-6 text-center text-sm text-on-surface-variant">
          No proofs are awaiting review for your campus.
        </div>
      ) : (
        <div className="mt-6 rounded-lg border border-outline-variant bg-surface p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-on-surface-variant">
                <tr>
                  <th className="py-2 pr-3">Proof</th>
                  <th className="py-2 pr-3">Version</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Created</th>
                  <th className="py-2">Sign-off</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {proofs.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-mono text-xs text-on-surface">{p.id}</td>
                    <td className="py-2 pr-3 text-on-surface-variant">v{p.version ?? '—'}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${
                          STATUS_CHIP[p.status || ''] ?? 'bg-surface-container text-on-surface-variant'
                        }`}
                      >
                        {(p.status || 'unknown').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-xs text-on-surface-variant">
                      {p.createdAt ? new Date(p.createdAt).toLocaleString() : '—'}
                    </td>
                    <td className="py-2">
                      <button
                        onClick={() => void signOff(p)}
                        disabled={busyId === p.id || p.status === 'approved'}
                        className="rounded bg-primary px-3 py-1.5 text-xs text-on-primary disabled:opacity-40"
                      >
                        {busyId === p.id ? 'Signing…' : p.status === 'approved' ? 'Signed off' : 'Sign off'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="mt-3 text-xs text-on-surface-variant">
        {role === 'school_admin'
          ? 'As Principal you hold final proof sign-off authority (RBAC + ABAC).'
          : 'Proof sign-off requires Principal authority or an active delegation (C36/C88/C89).'}
      </p>
    </div>
  );
}
