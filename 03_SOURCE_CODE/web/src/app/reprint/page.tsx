'use client';

/**
 * Reprint & Correction Management — Requests list (real GET /reprint).
 *
 * Scope is caller-based (server-enforced): school → own; vendor → own; SA → all.
 * Per-request actions are gated by the resolved role and ALWAYS re-checked by
 * the backend (reprint.school_approve permission / approver checks). A rejected
 * action surfaces the real 403 message — never a fake success (AGENTS.md).
 */

import { useCallback, useEffect, useState } from 'react';
import { reprintApi } from '@/lib/api';
import { getToken, getRole } from '@/lib/session';

interface ReprintRow {
  id?: string;
  student?: string;
  school?: string;
  reason?: string;
  status?: string;
  liability?: string;
  billable?: boolean;
  charge?: string;
  by?: string;
  when?: string;
}

const SCHOOL_ROLES = ['school_admin', 'teacher', 'staff', 'principal', 'vice_principal', 'coordinator'];
const VENDOR_ADMIN_ROLES = ['main_vendor', 'sub_vendor', 'vendor_admin', 'production_manager'];

const STATUS_CHIP: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700',
  approved: 'bg-blue-50 text-blue-700',
  in_production: 'bg-indigo-50 text-indigo-700',
  rejected: 'bg-red-50 text-red-700',
  billed: 'bg-green-50 text-green-700',
};

export default function ReprintRequestsPage() {
  const [rows, setRows] = useState<ReprintRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [role, setRole] = useState<string>('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const isSchool = SCHOOL_ROLES.includes(role);
  const isVendorAdmin = VENDOR_ADMIN_ROLES.includes(role);
  const isSuper = role === 'super_admin';

  const load = useCallback(() => {
    const token = getToken();
    const r = getRole();
    if (r) setRole(r);
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    setLoading(true);
    reprintApi
      .listReprints(token)
      .then((res) => setRows((res.data ?? []) as ReprintRow[]))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load reprint requests'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function act(id: string, action: 'schoolApprove' | 'resolve' | 'bill' | 'cancel' | 'releaseProduction') {
    const token = getToken();
    if (!token) return;
    setBusyId(id);
    setNotice(null);
    setError(null);
    const call =
      action === 'resolve'
        ? reprintApi.resolve(token, id, {})
        : reprintApi[action](token, id);
    call
      .then((res) => {
        setNotice(`Reprint ${id}: ${action} → ${res.status ?? 'done'}.`);
        load();
      })
      .catch((e) =>
        setError(
          e instanceof Error
            ? e.message
            : 'Action rejected — this role cannot perform it.',
        ),
      )
      .finally(() => setBusyId(null));
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Reprint requests</h1>
      <p className="mt-1 text-sm text-slate-600">
        Scope follows your role (school → own; vendor → own; Super Admin → all).
        Actions are gated server-side.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {notice}
        </p>
      )}

      <section className="mt-6 rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <p className="p-4 text-sm text-slate-500">Loading reprint requests…</p>
        ) : rows.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">No reprint requests in your scope.</p>
        ) : (
          <ul className="divide-y">
            {rows.map((r) => {
              const id = r.id ?? '';
              return (
                <li key={id} className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">
                      {id} · {r.student ?? '—'}
                    </p>
                    <p className="text-sm text-slate-600">
                      {r.school ?? '—'} · {r.reason ?? '—'} · {r.charge ?? '—'}
                      {r.billable ? ' (billable)' : ' (free replacement)'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_CHIP[r.status ?? ''] ?? 'bg-slate-100 text-slate-700'}`}>
                      {(r.status ?? 'pending').replace(/_/g, ' ')}
                    </span>
                    {(isSchool || isSuper) && (
                      <button
                        onClick={() => act(id, 'schoolApprove')}
                        disabled={busyId === id}
                        className="rounded bg-[#4F46E5] px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50"
                      >
                        School approve
                      </button>
                    )}
                    {(isVendorAdmin || isSuper) && (
                      <>
                        <button
                          onClick={() => act(id, 'resolve')}
                          disabled={busyId === id}
                          className="rounded bg-[#4F46E5] px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50"
                        >
                          Resolve
                        </button>
                        <button
                          onClick={() => act(id, 'bill')}
                          disabled={busyId === id}
                          className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600"
                        >
                          Bill
                        </button>
                        <button
                          onClick={() => act(id, 'releaseProduction')}
                          disabled={busyId === id}
                          className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600"
                        >
                          Release
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => act(id, 'cancel')}
                      disabled={busyId === id}
                      className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
