'use client';

/**
 * Vendor Staff (Data Clerk) — Bulk Import, upgraded to the SHARED wizard.
 *
 * The 4-step Upload → Match → Review → Done flow is the ONE `BulkUploadWizard`
 * component (no per-role copy). Vendor scope + Student-only section, matching
 * the backend: a vendor caller gets `VENDOR_NO_TEACHER_STAFF` for teacher/staff
 * and must pass a `clientId` its vendor owns.
 *
 * Below the wizard the real batch history (`GET /bulk-import/batches`) is listed
 * for the selected school — the same vendor-scoped data this console showed
 * before, now fed by the bulk-import batch table.
 */

import { useCallback, useEffect, useState } from 'react';
import BulkUploadWizard from '@/components/BulkUploadWizard';
import { bulkImportApi, vendorApi, type BulkBatch } from '@/lib/api';
import { getToken } from '@/lib/session';

export default function DataClerkImportsPage() {
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [clientId, setClientId] = useState('');
  const [batches, setBatches] = useState<BulkBatch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadBatches = useCallback((cid: string) => {
    const token = getToken();
    if (!token || !cid) { setBatches([]); return; }
    bulkImportApi
      .batches(token, cid)
      .then((res) => setBatches(res.data ?? []))
      .catch(() => setBatches([]));
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) { setError('Not signed in.'); setLoading(false); return; }
    vendorApi
      .listClients(token)
      .then((res) => {
        const list = (res.data ?? []).map((c) => ({ id: c.id, name: c.name }));
        setClients(list);
        if (list.length) { setClientId(list[0].id); loadBatches(list[0].id); }
      })
      .catch((e) => setError(e?.message || 'Could not load schools'))
      .finally(() => setLoading(false));
  }, [loadBatches]);

  return (
    <div>
      {error ? (
        <p className="mb-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-on-surface-variant">
          School
          <select
            value={clientId}
            onChange={(e) => { setClientId(e.target.value); loadBatches(e.target.value); }}
            className="rounded-lg border border-outline-variant bg-surface px-3 py-1.5 text-sm text-on-surface"
          >
            {clients.length ? (
              clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)
            ) : (
              <option value="">{loading ? 'Loading…' : 'No schools assigned'}</option>
            )}
          </select>
        </label>
      </div>

      <BulkUploadWizard
        key={clientId}
        section="student"
        sections={['student']}
        scope="vendor"
        clientId={clientId || undefined}
        lockedLabel="Own scope"
      />

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-on-surface">Import batches</h2>
        <p className="mt-1 text-sm text-on-surface-variant">
          Previous bulk imports for the selected school (last 50).
        </p>
        <div className="mt-3 overflow-x-auto rounded-xl border border-outline-variant">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-container text-left">
                <th className="px-3 py-2 font-semibold">Section</th>
                <th className="px-3 py-2 font-semibold">Total</th>
                <th className="px-3 py-2 font-semibold">Imported</th>
                <th className="px-3 py-2 font-semibold">Skipped</th>
                <th className="px-3 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id} className="border-t border-outline-variant">
                  <td className="px-3 py-2 capitalize">{b.section ?? '—'}</td>
                  <td className="px-3 py-2 tabular-nums">{b.total_rows ?? '—'}</td>
                  <td className="px-3 py-2 tabular-nums">{b.imported_rows ?? '—'}</td>
                  <td className="px-3 py-2 tabular-nums">{b.skipped_rows ?? '—'}</td>
                  <td className="px-3 py-2">{b.status ?? '—'}</td>
                </tr>
              ))}
              {!batches.length ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-on-surface-variant">
                    {clientId ? 'No import batches yet.' : 'Select a school.'}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
