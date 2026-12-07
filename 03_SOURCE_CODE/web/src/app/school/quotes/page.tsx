'use client';

/**
 * School — Quote acceptance (Wave 4).
 *
 * Wired to the REAL orders module (backend/src/modules/orders):
 *   POST /client/quotes/:quoteId/accept  → orders.service.acceptQuoteForClient()
 *        returns { data: { quote_id, status: 'accepted' } }
 *        404 QUOTE_NOT_FOUND · 400 BAD_STATE ("Cannot accept a <state> quote")
 *        for quotes not in draft/sent (§3.7 — locks pricing + audited).
 *
 * HONEST LIMITATION: there is NO quote-LIST endpoint exposed to the school side
 * today, so quote ids are typed in by the Principal rather than picked from a
 * list. This screen does not invent or display any quotes of its own — it only
 * reflects the real accept response (or error). When a client-scoped quote list
 * ships, this becomes a picker instead of free text.
 */

import { useEffect, useState } from 'react';
import { schoolApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

/** Tolerant accept response: { data: { quote_id, status } }. */
interface AcceptQuoteResult {
  data?: { quote_id?: string; status?: string };
  quote_id?: string;
  status?: string;
}

export default function SchoolQuotesPage() {
  const [role, setRole] = useState<string | null>(null);
  const [quoteId, setQuoteId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [accepted, setAccepted] = useState<{ quote_id: string; status: string } | null>(null);

  useEffect(() => {
    setRole(getRole());
  }, []);

  async function acceptQuote(e: React.FormEvent) {
    e.preventDefault();
    const token = getToken();
    const id = quoteId.trim();
    if (!token) {
      setError('Not signed in.');
      return;
    }
    if (!id) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = (await schoolApi.acceptQuote(token, id)) as AcceptQuoteResult;
      const resolvedId = res.data?.quote_id ?? res.quote_id ?? id;
      const status = res.data?.status ?? res.status ?? 'accepted';
      setAccepted({ quote_id: resolvedId, status });
      setNotice(`Quote ${resolvedId} is now “${status}”. Pricing is locked.`);
      setQuoteId('');
    } catch (e: any) {
      setError(e.message || 'Could not accept quote');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Quote Acceptance</h1>
      <p className="mt-1 text-sm text-on-surface-variant">
        Accept a vendor quote to lock pricing for your campus.
      </p>

      <p className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-warning">
        Quote ids are typed in for now — no quote-list endpoint is exposed to the school side yet.
        Enter the id from the quote you were sent.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-success">{notice}</p>
      )}

      <div className="mt-6 rounded-lg border border-outline-variant bg-surface p-4">
        <h2 className="text-lg font-semibold">Accept a quote</h2>
        <form onSubmit={acceptQuote} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="quoteId" className="block text-xs font-medium text-on-surface-variant">
              Quote ID
            </label>
            <input
              id="quoteId"
              value={quoteId}
              onChange={(e) => setQuoteId(e.target.value)}
              placeholder="e.g. the quote id you were sent"
              className="mt-1 block w-full rounded border border-outline px-3 py-1.5 font-mono text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || !quoteId.trim()}
            className="rounded bg-primary px-4 py-2 text-sm text-on-primary disabled:opacity-50"
          >
            {submitting ? 'Accepting…' : 'Accept quote'}
          </button>
        </form>

        {accepted && (
          <div className="mt-4 rounded border border-outline-variant bg-surface p-3 text-sm">
            <p className="font-medium text-on-surface">Accepted quote</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-on-surface-variant">
              <dt className="text-on-surface-variant">Quote ID</dt>
              <dd className="font-mono text-xs text-on-surface">{accepted.quote_id}</dd>
              <dt className="text-on-surface-variant">Status</dt>
              <dd>{accepted.status}</dd>
            </dl>
          </div>
        )}

        <p className="mt-3 text-xs text-on-surface-variant">
          Only quotes in <span className="font-mono">draft</span> or <span className="font-mono">sent</span> can be
          accepted; the server rejects others (BAD_STATE) and scopes every accept to your own campus (C22/§3.7).
        </p>
      </div>

      <p className="mt-3 text-xs text-on-surface-variant">
        {role === 'school_admin'
          ? 'As Principal you can accept quotes for your campus.'
          : 'Quote acceptance is scoped to the authenticated caller’s own campus.'}
      </p>
    </div>
  );
}
