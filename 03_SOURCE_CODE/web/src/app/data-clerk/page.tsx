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
      <div className="page-head">
        <div>
          <h1>Bulk Photo Match</h1>
          <p>Client photos (19.5) — vendor-scoped. Delete / permanent corrections rest with the Vendor or Super Admin.</p>
        </div>
      </div>

      {error && <div className="banner danger">{error}</div>}
      {notice && <div className="banner success">{notice}</div>}

      <div className="filter-row" style={{ marginTop: 16 }}>
        {loadingClients ? (
          <span className="cell-sub">Loading clients…</span>
        ) : (
          <select
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              loadPhotos(e.target.value);
            }}
            className=""
            style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid var(--outline-variant)', background: 'var(--surface-container-lowest)', fontSize: 14, color: 'var(--on-surface)' }}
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
          className="btn btn-primary"
        >
          {busy ? 'Queuing…' : 'Bulk match'}
        </button>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <div className="card-head">
          <div className="card-title">{selected ? `${selected.name} — photos` : 'Photos'}</div>
        </div>
        {loadingPhotos ? (
          <div className="cell-sub" style={{ padding: 16 }}>Loading photos…</div>
        ) : photos.length === 0 ? (
          <div className="cell-sub" style={{ padding: 16 }}>
            {clientId ? 'No photos for this client.' : 'Select a client.'}
          </div>
        ) : (
          <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {photos.map((p, i) => (
              <li key={String(p.id ?? i)} style={{ padding: '12px 16px', borderTop: '1px solid var(--outline-variant)', fontSize: 14 }}>
                <span>{String(p.student ?? p.student_name ?? '—')}</span>
                <span className="cell-sub"> · {String(p.status ?? p.ai_status ?? '—')}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
