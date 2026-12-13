'use client';

import { useCallback, useEffect, useState } from 'react';
import { schoolApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

/**
 * School portal — Complaints (Wave 4).
 * GET /school/complaints lists the caller's OWN school complaints (complaints()
 * projection: id, subject, detail, status, createdAt). PATCH
 * /school/complaints/:id sets the status — UpdateComplaintDto is { status } and
 * the backend only accepts the lifecycle 'open' | 'resolved' | 'closed'
 * (COMPLAINT_STATUSES in school-data.service.ts).
 *
 * No invented fields, no fake complaints (AGENTS.md). Authorization is enforced
 * server-side (schoolApi sends the in-memory token; the backend re-checks
 * `client` scope + role, and a foreign complaint id -> 404) — this UI is
 * presentation only.
 */

// complaints() projection.
interface ComplaintRow {
  id: string;
  subject: string | null;
  detail: string | null;
  status: string | null;
  createdAt: string | null;
}

// Contract §6 lifecycle — must match COMPLAINT_STATUSES on the backend.
const COMPLAINT_STATUSES = ['open', 'resolved', 'closed'] as const;

/** Chip colour per status. */
function statusChipClass(status: string | null): string {
  switch (status) {
    case 'open':
      return 'border-amber-200 bg-amber-50 text-warning';
    case 'resolved':
      return 'border-green-200 bg-green-50 text-success';
    case 'closed':
      return 'border-outline-variant bg-surface-container text-on-surface-variant';
    default:
      return 'border-outline-variant bg-surface text-on-surface-variant';
  }
}

/** The schoolApi returns loosely-typed rows; narrow them to the shape the
 *  backend actually projects (school-data.service.ts). */
function asRows<T>(rows: unknown): T[] {
  return (rows as unknown as T[]) ?? [];
}

const SCHOOL_ROLES = ['school_admin', 'principal', 'teacher', 'staff'];

export default function SchoolComplaintsPage() {
  const [role, setRole] = useState<string | null>(null);
  const [rows, setRows] = useState<ComplaintRow[]>([]);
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
    setError(null);
    schoolApi
      .complaints(token)
      .then((res) => setRows(asRows<ComplaintRow>(res.data)))
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'Could not load complaints'),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setRole(getRole());
    load();
  }, [load]);

  // PATCH /school/complaints/:id with { status } (UpdateComplaintDto).
  async function updateStatus(id: string, status: string) {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      return;
    }
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await schoolApi.updateComplaint(token, id, { status });
      // Refresh so the list reflects the server's stored status.
      load();
      setNotice(`Complaint marked ${status}.`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Status update failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Complaints</h1>
      <p className="mt-1 text-sm text-on-surface-variant">
        Issues raised for your campus. Update a status to move it through the
        open → resolved → closed lifecycle.
      </p>

      {role !== null && !SCHOOL_ROLES.includes(role) && (
        <p className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-warning">
          You are signed in as “{role}”. This screen is for school roles
          (principal / teacher / staff); the backend still decides what you may read or change.
        </p>
      )}

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-success">
          {notice}
        </p>
      )}

      <div className="mt-6 space-y-3">
        {loading ? (
          <p className="text-sm text-on-surface-variant">Loading complaints…</p>
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-outline-variant bg-surface p-6 text-center text-sm text-on-surface-variant">
            No complaints yet.
          </div>
        ) : (
          rows.map((c) => (
            <article
              key={c.id}
              className="rounded-lg border border-outline-variant bg-surface p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-on-surface">{c.subject ?? '—'}</p>
                  {c.detail && (
                    <p className="mt-1 text-sm text-on-surface-variant">{c.detail}</p>
                  )}
                  <p className="mt-1 text-xs text-outline">
                    {c.createdAt ? new Date(c.createdAt).toLocaleString() : '—'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusChipClass(
                      c.status,
                    )}`}
                  >
                    {c.status ?? '—'}
                  </span>
                  <select
                    value={c.status ?? ''}
                    disabled={busyId === c.id}
                    onChange={(e) => void updateStatus(c.id, e.target.value)}
                    className="rounded border border-outline px-2 py-1 text-xs text-on-surface-variant disabled:opacity-50"
                    aria-label={`Update status for ${c.subject ?? 'complaint'}`}
                  >
                    {COMPLAINT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
