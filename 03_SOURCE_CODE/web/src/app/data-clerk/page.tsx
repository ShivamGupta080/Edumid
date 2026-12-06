'use client';

/**
 * Staff Data Clerk — Photo matching (real, vendor-scoped).
 * GET  /clients/:clientId/photos            listPhotos
 * POST /clients/:clientId/photos/bulk-match bulkMatchPhotos
 * POST /clients/:clientId/photos/bulk       bulkPhotos
 * All @RequireScope('vendor') — the clerk works only within the vendor's own
 * clients (C70). Photo delete/permanent-correction that rests with the Vendor
 * or Super Admin is honest-blocked, never faked (AGENTS.md).
 */

import { useCallback, useEffect, useState } from 'react';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

export default function DataClerkPhotosPage() {
  const [clients, setClients] = useState<{ id: string; school_code: string; name: string }[]>([]);
  const [clientId, setClientId] = useState('');
  const [photos, setPhotos] = useState<Record<string, unknown>[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadPhotos = useCallback((cid: string) => {
    const token = getToken();
    if (!token || !cid) {
      setPhotos([]);
      setLoadingPhotos(false);
      return;
    }
    setLoadingPhotos(true);
    vendorApi
      .listPhotos(token, cid)
      .then((res) => setPhotos((res.data ?? []) as Record<string, unknown>[]))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load photos'))
      .finally(() => setLoadingPhotos(false));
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
          loadPhotos(rows[0].id);
        } else {
          setLoadingPhotos(false);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load clients'))
      .finally(() => setLoadingClients(false));
  }, [loadPhotos]);

  function bulkMatch() {
    const token = getToken();
    if (!token || !clientId) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    vendorApi
      .bulkMatchPhotos(token, clientId, {})
      .then((res) => setNotice(`Bulk match queued (status: ${res.status ?? 'started'}).`))
      .catch((e) => setError(e instanceof Error ? e.message : 'Bulk match failed'))
      .finally(() => setBusy(false));
  }

  const selected = clients.find((c) => c.id === clientId);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Photo matching</h1>
      <p className="mt-1 text-sm text-slate-600">
        Client photos (19.5) — vendor-scoped. Delete / permanent corrections rest
        with the Vendor or Super Admin.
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

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {loadingClients ? (
          <p className="text-sm text-slate-500">Loading clients…</p>
        ) : (
          <select
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              loadPhotos(e.target.value);
            }}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.school_code}
              </option>
            ))}
          </select>
        )}
        <button
          onClick={bulkMatch}
          disabled={busy || !clientId}
          className="rounded bg-[#4F46E5] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? 'Queuing…' : 'Bulk match'}
        </button>
      </div>

      <section className="mt-4 rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3">
          <h2 className="font-semibold">
            {selected ? `${selected.name} — photos` : 'Photos'}
          </h2>
        </div>
        {loadingPhotos ? (
          <p className="p-4 text-sm text-slate-500">Loading photos…</p>
        ) : photos.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">
            {clientId ? 'No photos for this client.' : 'Select a client.'}
          </p>
        ) : (
          <ul className="divide-y">
            {photos.map((p, i) => (
              <li key={String(p.id ?? i)} className="p-4 text-sm text-slate-700">
                {String(p.student ?? p.student_name ?? '—')} ·{' '}
                {String(p.status ?? p.ai_status ?? '—')}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
