'use client';

/**
 * Vendor — Photo Studio (models Vendor-PhotoStudio).
 *
 * Wired to the REAL photos module (backend/src/modules/photos):
 *   GET  /clients/:clientId/photos                 → listPhotos (ai_status + review_status per row)
 *   POST /clients/:clientId/photos/bulk            → bulkPhotos  { items: RegisterPhotoDto[], batchId? }
 *   POST /clients/:clientId/photos/bulk-match      → bulkMatchPhotos (no body)
 *
 * ai_status state machine (photos.service): queued → processing → success | failed | needs_review.
 * review_status: pending → (approved | rejected). No photo rows are ever faked (AGENTS.md).
 *
 * NOTE: the per-batch progress endpoint GET /clients/:clientId/photos/bulk/:batchId/status
 * exists on the backend but is NOT exposed as a method on vendorApi, so batch progress is
 * surfaced by re-listing the client's photos (which returns each photo's live ai_status).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/** Row shape mirrors the photos.service list() SELECT. Tolerant of extra fields. */
interface PhotoRow {
  id: string;
  source?: string | null;
  original_url?: string | null;
  processed_url?: string | null;
  match_key?: string | null;
  version?: number | null;
  ai_status?: string | null;
  review_status?: string | null;
  ai_error?: string | null;
}

const AI_CHIP: Record<string, string> = {
  queued: 'bg-slate-100 text-slate-700',
  processing: 'bg-blue-50 text-blue-700',
  processed: 'bg-blue-50 text-blue-700',
  success: 'bg-green-50 text-green-700',
  failed: 'bg-red-50 text-red-700',
  needs_review: 'bg-amber-50 text-amber-700',
};

const REVIEW_CHIP: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700',
  approved: 'bg-green-50 text-green-700',
  rejected: 'bg-red-50 text-red-700',
};

function Chip({ label, tone }: { label: string; tone: Record<string, string> }) {
  const cls = tone[label] ?? 'bg-slate-100 text-slate-600';
  return (
    <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>
      {label.replace(/_/g, ' ')}
    </span>
  );
}

export default function VendorPhotoStudioPage() {
  const [clients, setClients] = useState<{ id: string; school_code: string; name: string }[]>([]);
  const [clientId, setClientId] = useState('');
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [matching, setMatching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [customBatchId, setCustomBatchId] = useState('');
  const [matchKey, setMatchKey] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Load the caller's scoped clients (server-side scope — never a client-side filter).
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoadingClients(false);
      return;
    }
    vendorApi
      .listClients(token)
      .then((res) => setClients(res.data ?? []))
      .catch((e) => setError(e.message || 'Could not load clients'))
      .finally(() => setLoadingClients(false));
  }, []);

  const loadPhotos = useCallback(
    (id: string) => {
      const token = getToken();
      if (!token || !id) return;
      setLoadingPhotos(true);
      setError(null);
      vendorApi
        .listPhotos(token, id)
        .then((res) => setPhotos(((res.data ?? []) as PhotoRow[]) ?? []))
        .catch((e) => setError(e.message || 'Could not load photos'))
        .finally(() => setLoadingPhotos(false));
    },
    [],
  );

  useEffect(() => {
    if (clientId) loadPhotos(clientId);
    else setPhotos([]);
  }, [clientId, loadPhotos]);

  /** Base64-encode picked files into RegisterPhotoDto items and bulk-register them. */
  async function bulkUpload(files: FileList) {
    const token = getToken();
    if (!token || !clientId) return;
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const items: Record<string, unknown>[] = [];
      for (const file of Array.from(files)) {
        const dataUrl = await readFileAsDataUrl(file);
        const comma = dataUrl.indexOf(',');
        items.push({
          filename: file.name,
          data_base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
          mime: file.type || 'image/jpeg',
          ...(matchKey.trim() ? { match_key: matchKey.trim() } : {}),
        });
      }
      if (!items.length) {
        setError('No files selected.');
        return;
      }
      const body: Record<string, unknown> = { items };
      if (customBatchId.trim()) body.batchId = customBatchId.trim();
      const res = await vendorApi.bulkPhotos(token, clientId, body);
      const bid = res.batchId ?? null;
      setBatchId(bid);
      setNotice(
        `Bulk upload queued${res.queued ? ` (${res.queued} photo${res.queued === 1 ? '' : 's'})` : ''}${
          bid ? ` — batch ${bid}` : ''
        }.`,
      );
      if (fileRef.current) fileRef.current.value = '';
      loadPhotos(clientId); // refresh ai_status for the new batch
    } catch (e: any) {
      setError(e.message || 'Bulk upload failed');
    } finally {
      setUploading(false);
    }
  }

  /** Bulk-match approved photos to students on match_key == admission_no (M4). */
  async function bulkMatch() {
    const token = getToken();
    if (!token || !clientId) return;
    setMatching(true);
    setError(null);
    setNotice(null);
    try {
      const res = await vendorApi.bulkMatchPhotos(token, clientId, {});
      setNotice(`Bulk match complete${res.status ? ` — ${res.status}` : ''}.`);
      loadPhotos(clientId);
    } catch (e: any) {
      setError(e.message || 'Bulk match failed');
    } finally {
      setMatching(false);
    }
  }

  const aiCounts = photos.reduce<Record<string, number>>((acc, p) => {
    const k = p.ai_status || 'unknown';
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <main className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold">Photo Studio</h1>
      <p className="mt-1 text-sm text-slate-600">
        Upload, AI-process and match student photos for a school.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">{notice}</p>
      )}

      {/* Client selector */}
      <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4">
        <label htmlFor="client" className="block text-sm font-medium text-slate-700">
          School / Client
        </label>
        {loadingClients ? (
          <p className="mt-2 text-sm text-slate-500">Loading clients…</p>
        ) : clients.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No clients are assigned to your vendor account.</p>
        ) : (
          <select
            id="client"
            value={clientId}
            onChange={(e) => {
              setBatchId(null);
              setClientId(e.target.value);
            }}
            className="mt-2 block w-full max-w-md rounded border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Select a client…</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.school_code})
              </option>
            ))}
          </select>
        )}
      </div>

      {clientId && (
        <>
          {/* Actions */}
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold">Bulk upload</h2>
              <p className="mt-1 text-sm text-slate-600">
                Photos are base64-uploaded and queued for AI processing (ai_status → queued).
              </p>
              <div className="mt-3 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    match_key (optional — admission no. to pre-link)
                  </label>
                  <input
                    value={matchKey}
                    onChange={(e) => setMatchKey(e.target.value)}
                    placeholder="e.g. ADM2024001"
                    className="mt-1 block w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    batchId (optional — group this upload)
                  </label>
                  <input
                    value={customBatchId}
                    onChange={(e) => setCustomBatchId(e.target.value)}
                    placeholder="leave blank to let the backend create one"
                    className="mt-1 block w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <label className="inline-block cursor-pointer rounded bg-[var(--primary)] px-3 py-2 text-sm text-[var(--on-primary)] disabled:opacity-50">
                  {uploading ? 'Uploading…' : 'Choose photos & upload'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    ref={fileRef}
                    disabled={uploading}
                    onChange={(e) => {
                      if (e.target.files?.length) void bulkUpload(e.target.files);
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold">Bulk match</h2>
              <p className="mt-1 text-sm text-slate-600">
                Matches <span className="font-mono">approved</span> photos to students where
                match_key equals the admission number.
              </p>
              <button
                onClick={bulkMatch}
                disabled={matching}
                className="mt-3 rounded bg-[var(--primary)] px-3 py-2 text-sm text-[var(--on-primary)] disabled:opacity-50"
              >
                {matching ? 'Matching…' : 'Run bulk match'}
              </button>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-xs font-medium text-slate-500">Batch progress</p>
                {batchId ? (
                  <p className="mt-1 font-mono text-xs text-slate-700">
                    batch {batchId} — statuses below refresh on upload/match; per-batch polling is not
                    exposed by the vendor API yet, re-list to see live ai_status.
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">No batch started in this session.</p>
                )}
                <button
                  onClick={() => loadPhotos(clientId)}
                  className="mt-2 rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:border-[var(--primary)] hover:text-[var(--primary)]"
                >
                  Check status (re-list photos)
                </button>
              </div>
            </div>
          </div>

          {/* Photo list */}
          <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Photos</h2>
              {photos.length > 0 && (
                <p className="text-xs text-slate-500">
                  {Object.entries(aiCounts)
                    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
                    .join(' · ')}
                </p>
              )}
            </div>

            {loadingPhotos ? (
              <p className="mt-3 text-sm text-slate-500">Loading photos…</p>
            ) : photos.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">
                No photos for this client yet — start with a bulk upload.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Photo</th>
                      <th className="py-2 pr-3">Match key</th>
                      <th className="py-2 pr-3">AI status</th>
                      <th className="py-2 pr-3">Review</th>
                      <th className="py-2 pr-3">Ver</th>
                      <th className="py-2">AI error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {photos.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 pr-3">
                          <span className="font-mono text-xs text-slate-700">{p.id}</span>
                          {p.processed_url ? (
                            <a
                              href={p.processed_url}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-2 text-xs text-[var(--primary)] hover:underline"
                            >
                              view
                            </a>
                          ) : null}
                        </td>
                        <td className="py-2 pr-3 font-mono text-xs text-slate-600">
                          {p.match_key ?? '—'}
                        </td>
                        <td className="py-2 pr-3">
                          <Chip label={p.ai_status || 'unknown'} tone={AI_CHIP} />
                        </td>
                        <td className="py-2 pr-3">
                          <Chip label={p.review_status || 'unknown'} tone={REVIEW_CHIP} />
                        </td>
                        <td className="py-2 pr-3 text-xs text-slate-600">{p.version ?? '—'}</td>
                        <td className="py-2 text-xs text-red-600">{p.ai_error ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}
