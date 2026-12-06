'use client';

/**
 * Staff Data Clerk — Import batches (real, vendor-scoped).
 * GET  /clients/:clientId/imports           listImports
 * POST /clients/:clientId/imports/students  importStudents
 * GET  /clients/:clientId/students/roster-counts  rosterCounts
 * All @RequireScope('vendor') — imports are limited to the vendor's own clients.
 */

import { useCallback, useEffect, useState } from 'react';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

export default function DataClerkImportsPage() {
  const [clients, setClients] = useState<{ id: string; school_code: string; name: string }[]>([]);
  const [clientId, setClientId] = useState('');
  const [batches, setBatches] = useState<Record<string, unknown>[]>([]);
  const [roster, setRoster] = useState<Record<string, number> | null>(null);
  const [loadingClients, setLoadingClients] = useState(true);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [payload, setPayload] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadBatches = useCallback((cid: string) => {
    const token = getToken();
    if (!token || !cid) {
      setBatches([]);
      setRoster(null);
      setLoadingBatches(false);
      return;
    }
    setLoadingBatches(true);
    Promise.all([
      vendorApi.listImports(token, cid).catch(() => ({ data: [] })),
      vendorApi.rosterCounts(token, cid).catch(() => null),
    ])
      .then(([imports, counts]) => {
        setBatches((imports.data ?? []) as Record<string, unknown>[]);
        setRoster((counts as Record<string, number>) ?? null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load imports'))
      .finally(() => setLoadingBatches(false));
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoadingClients(false);
      return;
    }
    vendorApi
      .listClients(token)
      .then((res) => {
        const rows = (res.data ?? []) as { id: string; school_code: string; name: string }[];
        setClients(rows);
        if (rows.length > 0) {
          setClientId(rows[0].id);
          loadBatches(rows[0].id);
        } else {
          setLoadingBatches(false);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load clients'))
      .finally(() => setLoadingClients(false));
  }, [loadBatches]);

  function importStudents() {
    const token = getToken();
    if (!token || !clientId || !payload) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    let body: unknown = null;
    try {
      body = JSON.parse(payload);
    } catch {
      setError('Payload is not valid JSON.');
      setBusy(false);
      return;
    }
    vendorApi
      .importStudents(token, clientId, body as Record<string, unknown>)
      .then((res) =>
        setNotice(
          `Import done — imported ${res.imported ?? 0}, status ${res.status ?? '—'}.`,
        ),
      )
      .catch((e) => setError(e instanceof Error ? e.message : 'Import failed'))
      .finally(() => setBusy(false));
  }

  const selected = clients.find((c) => c.id === clientId);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Import batches</h1>
      <p className="mt-1 text-sm text-slate-600">
        Student data imports (19.4) — vendor-scoped to the clerk&apos;s own clients.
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

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">Client</h2>
            {loadingClients ? (
              <p className="mt-2 text-sm text-slate-500">Loading clients…</p>
            ) : (
              <select
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  loadBatches(e.target.value);
                }}
                className="mt-2 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.school_code}
                  </option>
                ))}
              </select>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">Import students</h2>
            <textarea
              value={payload}
              onChange={(e) => setPayload(e.target.value)}
              rows={5}
              placeholder='Paste the import JSON payload (e.g. {"rows":[...]})'
              className="mt-3 w-full rounded border border-slate-300 px-3 py-2 font-mono text-xs"
            />
            <button
              onClick={importStudents}
              disabled={busy || !clientId || !payload}
              className="mt-3 w-full rounded bg-[#4F46E5] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy ? 'Importing…' : 'Import'}
            </button>
          </section>

          {roster && (
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="font-semibold">Roster counts</h2>
              <ul className="mt-2 space-y-1 text-sm text-slate-700">
                {Object.entries(roster).map(([k, v]) => (
                  <li key={k} className="flex justify-between">
                    <span>{k}</span>
                    <span className="font-medium">{v}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="lg:col-span-2">
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-4 py-3">
              <h2 className="font-semibold">
                {selected ? `${selected.name} — import batches` : 'Import batches'}
              </h2>
            </div>
            {loadingBatches ? (
              <p className="p-4 text-sm text-slate-500">Loading batches…</p>
            ) : batches.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">
                {clientId ? 'No import batches yet.' : 'Select a client.'}
              </p>
            ) : (
              <ul className="divide-y">
                {batches.map((b, i) => (
                  <li key={String(b.id ?? i)} className="p-4 text-sm text-slate-700">
                    {String(b.batch_id ?? b.id ?? '—')} ·{' '}
                    {String(b.status ?? '—')} ·{' '}
                    {String(b.imported ?? b.count ?? '—')} rows
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
