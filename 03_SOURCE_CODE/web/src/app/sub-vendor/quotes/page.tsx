'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { subVendorApi, vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  SvBack,
  SvDetailHead,
  SvKv,
  SvStepper,
  SvConfirmBar,
} from '@/components/sub-vendor/SvShared';

/**
 * Quotes — port of sub_vendor_console.html SV_screenQuotes, wired to REAL
 * vendor-scoped endpoints:
 *   GET  /vendor/quotes                    (quote → project → client, C53)
 *   POST /projects/:projectId/quotes       (orders.controller — New quote)
 *   POST /projects/:projectId/print-orders (orders.controller — Convert an
 *                                           accepted quote into a print order)
 *
 * The role boundary is kept: acceptance belongs to the school (PRS §15.3 /
 * §10.6) — a Sub Vendor builds, sends and converts, it never accepts.
 * "Send to school" has no vendor endpoint yet, so it renders as a blocked
 * capability with the reason, never a dead button.
 */

interface Quote {
  id: string;
  project_id: string | null;
  project_name: string | null;
  client_name: string | null;
  version: number;
  status: string | null;
  total_amount: number | null;
  currency: string;
  accepted_at: string | null;
  created_at: string | null;
}
interface Project {
  id: string;
  client_name: string | null;
  name: string | null;
  status: string | null;
}

const TONE: Record<string, string> = {
  draft: '',
  sent: 'info',
  accepted: 'success',
  rejected: 'danger',
  expired: 'warn',
};
const LABEL: Record<string, string> = {
  draft: 'Draft',
  sent: 'Sent',
  accepted: 'Accepted',
  rejected: 'Rejected',
  expired: 'Expired',
};
const STATE_STAGES = ['Draft', 'Sent', 'Viewed', 'Accepted', 'Converted'] as const;

const inr = (n: number | null, c = '₹') =>
  n == null ? '—' : `${c} ${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

function fmt(ts: string | null) {
  if (!ts) return '—';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}

export default function SVQuotesPage() {
  const [rows, setRows] = useState<Quote[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'info' | 'warn'; text: string } | null>(null);
  const [filter, setFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [converting, setConverting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // New-quote modal state
  const [modal, setModal] = useState(false);
  const [fProject, setFProject] = useState('');
  const [fAmount, setFAmount] = useState('');
  const [fDesc, setFDesc] = useState('ID cards');
  const [fQty, setFQty] = useState('1');
  const [fRate, setFRate] = useState('0');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    try {
      const [q, p] = await Promise.all([
        subVendorApi.quotes(token),
        subVendorApi.projects(token).catch(() => ({ data: [] as Project[] })),
      ]);
      setRows(q.data ?? []);
      setProjects(p.data ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load quotes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = useMemo(() => {
    if (filter === 'open') return rows.filter((q) => q.status === 'draft' || q.status === 'sent');
    if (filter === 'closed') return rows.filter((q) => q.status === 'accepted' || q.status === 'rejected' || q.status === 'expired');
    return rows;
  }, [rows, filter]);

  const acceptedAmount = rows.filter((q) => q.status === 'accepted').reduce((a, q) => a + (q.total_amount ?? 0), 0);

  async function createQuote() {
    const token = getToken();
    if (!token) return;
    if (!fProject) {
      setMsg({ tone: 'warn', text: 'Choose the project this quote belongs to.' });
      return;
    }
    setSaving(true);
    try {
      const amount = Number(fAmount) || Number(fQty) * Number(fRate) || 0;
      const res = await vendorApi.createQuote(token, fProject, {
        total_amount: amount,
        items: [{ description: fDesc, qty: Number(fQty) || 1, unit_price: Number(fRate) || 0 }],
      });
      setMsg({ tone: 'info', text: `Quote created (${res.data?.status ?? 'draft'}). Send + acceptance stay with the school.` });
      setModal(false);
      setFAmount('');
      await load();
    } catch (e) {
      const err = e as Error & { code?: string };
      setMsg({ tone: 'warn', text: `Could not create quote${err.code ? ` (${err.code})` : ''}: ${err.message}` });
    } finally {
      setSaving(false);
    }
  }

  async function convert(q: Quote) {
    const token = getToken();
    if (!token || !q.project_id) return;
    setBusy(true);
    try {
      const res = await vendorApi.createPrintOrder(token, q.project_id, { quote_id: q.id });
      setMsg({ tone: 'info', text: `Print order ${res.data?.order_no ?? res.data?.id ?? ''} created from quote ${q.id} (status ${res.data?.status ?? 'confirmed'}).` });
      setConverting(null);
      await load();
    } catch (e) {
      const err = e as Error & { code?: string };
      setMsg({ tone: 'warn', text: `Convert refused${err.code ? ` (${err.code})` : ''}: ${err.message}` });
    } finally {
      setBusy(false);
    }
  }

  const detail = open ? rows.find((q) => q.id === open) ?? null : null;

  if (detail) {
    const stage = detail.status === 'accepted' ? 3 : detail.status === 'sent' ? 1 : 0;
    return (
      <div>
        <SvBack label="Back to Quotes" onBack={() => setOpen(null)} />
        <SvDetailHead
          icon="receipt"
          name={`Quote ${detail.id}`}
          code={`${detail.client_name ?? '—'} · ${detail.project_name ?? '—'} · v${detail.version}`}
          status={LABEL[detail.status ?? ''] ?? detail.status ?? '—'}
          statusTone={TONE[detail.status ?? '']}
        />
        <div className="sv-stack" style={{ marginTop: 20 }}>
          <SvStepper stages={STATE_STAGES} current={stage} />
          <div className="card">
            <div className="card-head"><div className="card-title">Quote facts</div></div>
            <SvKv
              rows={[
                ['Quote', <span className="num" key="id">{detail.id}</span>],
                ['Client', detail.client_name ?? '—'],
                ['Project', detail.project_name ?? '—'],
                ['Version', <span className="num" key="v">v{detail.version}</span>],
                ['Amount', <span className="num" key="a">{inr(detail.total_amount, detail.currency)}</span>],
                ['Status', <SvChip key="s" tone={TONE[detail.status ?? '']}>{LABEL[detail.status ?? ''] ?? detail.status ?? '—'}</SvChip>],
                ['Created', <span className="num" key="c">{fmt(detail.created_at)}</span>],
                ['Accepted', <span className="num" key="ac">{fmt(detail.accepted_at)}</span>],
                ['Cards', '— (quote line quantities are not returned by GET /vendor/quotes)'],
              ]}
            />
            <div className="filter-row" style={{ marginTop: 14 }}>
              {detail.status === 'accepted' && detail.project_id ? (
                converting === detail.id ? (
                  <SvConfirmBar
                    message={`Convert quote ${detail.id} into a print order? This creates a real print order (status confirmed).`}
                    confirmLabel="Convert"
                    busy={busy}
                    onCancel={() => setConverting(null)}
                    onConfirm={() => convert(detail)}
                  />
                ) : (
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => setConverting(detail.id)}>
                    Convert to print order
                  </button>
                )
              ) : (
                <span className="cell-sub">
                  Conversion needs an accepted quote (current: {LABEL[detail.status ?? ''] ?? detail.status ?? '—'}).
                </span>
              )}
            </div>
          </div>
          <SvLocked title="Accept / reject a quote" reason="Acceptance is the school's decision (PRS §15.3 / §10.6) — the Sub Vendor builds, sends and converts." who="Principal / Main Vendor" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <SvPageHead
        title="Quotes"
        sub="Build and send quotes · Draft → Sent → Viewed → Accepted / Rejected / Expired → Revised → Converted."
        action={
          <button type="button" className="btn btn-primary" onClick={() => { setModal(true); if (!fProject && projects[0]) setFProject(projects[0].id); }}>
            <Icon name="plus" size={16} /> New quote
          </button>
        }
      />

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}
      {msg && (
        <div className={`banner ${msg.tone}`} style={{ marginTop: 16 }}>
          <Icon name={msg.tone === 'warn' ? 'alert' : 'info'} size={18} />
          <div className="grow">{msg.text}</div>
          <button type="button" className="btn btn-sm btn-text" onClick={() => setMsg(null)}>Dismiss</button>
        </div>
      )}

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <div className="sv-table-head">
          <h2>My quotes</h2>
          <span className="chip primary">{rows.length} total</span>
          <span className="cell-sub" style={{ marginLeft: 8 }}>Accepted value {inr(acceptedAmount)}</span>
          <span className="spacer" />
          <div className="filter-row">
            {([['all', 'All'], ['open', 'Open'], ['closed', 'Closed']] as const).map(([k, l]) => (
              <button
                type="button"
                key={k}
                className={`chip clickable${filter === k ? ' primary' : ''}`}
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="empty"><Icon name="receipt" size={40} /><div className="empty-title">Loading…</div></div>
        ) : list.length === 0 ? (
          <div className="card">
            <div className="empty">
              <Icon name="receipt" size={40} />
              <div className="empty-title">No quotes in this filter</div>
              <div>GET /vendor/quotes returned no rows (quote → project → client, C53) for this filter.</div>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Cards</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Sent</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((q) => (
                  <tr key={q.id}>
                    <td>
                      <div className="cell-main">{q.client_name ?? '—'}</div>
                      <div className="cell-sub num">{q.id} · {q.project_name ?? '—'}</div>
                    </td>
                    <td className="cell-sub num">—</td>
                    <td className="num">{inr(q.total_amount, q.currency)}</td>
                    <td><SvChip tone={TONE[q.status ?? '']}>{LABEL[q.status ?? ''] ?? q.status ?? '—'}</SvChip></td>
                    <td className="cell-sub num">{fmt(q.created_at)}</td>
                    <td>
                      <div className="row-actions">
                        {q.status === 'accepted' && q.project_id && (
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => { setOpen(q.id); setConverting(q.id); }}>
                            Convert
                          </button>
                        )}
                        {(q.status === 'draft' || q.status === 'sent') && (
                          <button
                            type="button"
                            className="btn btn-sm btn-tonal"
                            disabled
                            title="No vendor-scoped 'send quote' endpoint exists yet (POST /projects/:id/quotes only creates a draft)."
                          >
                            Build &amp; send
                          </button>
                        )}
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => setOpen(q.id)}>
                          <Icon name="eye" size={14} /> View
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="card">
          <div className="card-head"><div className="card-title">State machine</div></div>
          <SvStepper stages={STATE_STAGES} current={3} />
          <div className="hint" style={{ marginTop: 10 }}>
            A rejected or expired quote is revised (not deleted) so the trail is kept. Conversion creates a print order.
          </div>
        </div>

        <SvLocked title="Accept a quote on the school's behalf" reason="Acceptance is the school's (Principal set, PRS §15.3). The Sub Vendor builds, sends and converts only." who="Principal / Main Vendor" />
      </div>

      {modal && (
        <div className="modal-scrim" onClick={() => !saving && setModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div className="modal-title">New quote</div>
              <button type="button" className="icon-btn" aria-label="Close" onClick={() => setModal(false)} disabled={saving}>
                <Icon name="x" size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="sv-stack" style={{ gap: 14 }}>
                <div className="field">
                  <label htmlFor="svQProject">Project</label>
                  <select id="svQProject" value={fProject} onChange={(e) => setFProject(e.target.value)}>
                    <option value="">Select a project…</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.client_name ?? p.name ?? p.id} · {p.id}</option>
                    ))}
                  </select>
                  <div className="hint">Only projects under clients I own or service are offered (server re-checks).</div>
                </div>
                <div className="form-row">
                  <div className="field"><label htmlFor="svQDesc">Line description</label><input id="svQDesc" value={fDesc} onChange={(e) => setFDesc(e.target.value)} /></div>
                  <div className="field"><label htmlFor="svQQty">Qty</label><input id="svQQty" type="number" min={1} value={fQty} onChange={(e) => setFQty(e.target.value)} /></div>
                  <div className="field"><label htmlFor="svQRate">Unit rate (₹)</label><input id="svQRate" type="number" min={0} value={fRate} onChange={(e) => setFRate(e.target.value)} /></div>
                </div>
                <div className="field">
                  <label htmlFor="svQAmt">Total amount (₹) — blank = qty × rate</label>
                  <input id="svQAmt" type="number" min={0} value={fAmount} onChange={(e) => setFAmount(e.target.value)} />
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn btn-text" onClick={() => setModal(false)} disabled={saving}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={createQuote} disabled={saving || !fProject}>
                {saving ? 'Creating…' : 'Create quote'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <SvBanner
          tone="info"
          title="Send + acceptance are not mine"
          body="A quote is created and converted by me; sending it to the school and its acceptance belong to the Principal / Main Vendor (PRS §15.3)."
        />
      </div>
    </div>
  );
}
