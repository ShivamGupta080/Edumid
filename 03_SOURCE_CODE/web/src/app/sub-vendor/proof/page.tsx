'use client';

import { useCallback, useEffect, useState } from 'react';
import { subVendorApi, svFinanceApi, type SvDesign } from '@/lib/api';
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
  reasonOf,
} from '@/components/sub-vendor/SvShared';

/**
 * Design & Proof — port of sub_vendor_console.html SV_screenProof, wired to the
 * REAL vendor-scoped reads of the contract row 7:
 *   GET /vendor/proofs                 proof → project → client (C53)
 *   GET /clients/:clientId/templates   templates + latest version for my client
 *   GET /api/designs                   design documents (real path /api/v1/api/designs)
 * Each panel states its own source and shows an honest empty state when the
 * endpoint answers with 0 rows — no sample template or design is invented.
 *
 * Role boundary is kept and real: a Sub Vendor views proof status and relays a
 * correction request, but never approves or rejects (§10.6). Approval belongs
 * to the Principal / Main Vendor. Every write affordance the prototype shows
 * (generate sample, send to Principal, relay correction) has NO vendor endpoint
 * yet, so each is rendered as a blocked capability naming the reason — never a
 * dead button and never a fake success.
 */

interface Proof {
  id: string;
  project_id: string | null;
  project_name: string | null;
  client_name: string | null;
  version: number;
  status: string | null;
  watermarked_pdf_url: string | null;
  created_at: string | null;
  updated_at: string | null;
}

interface Template {
  id: string;
  name: string;
  product_kind: string | null;
  latest_version: number | string | null;
}

const TONE: Record<string, string> = {
  draft: '',
  review: 'info',
  approved: 'success',
  changes_requested: 'warn',
};
const LABEL: Record<string, string> = {
  draft: 'Draft',
  review: 'In review',
  approved: 'Approved',
  changes_requested: 'Changes requested',
};

function fmt(ts: string | null) {
  if (!ts) return '—';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}

export default function SVProofPage() {
  const [rows, setRows] = useState<Proof[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  /* ---- template + design context (contract row 7) ---- */
  const [clients, setClients] = useState<{ id: string; school_code: string; name: string }[]>([]);
  const [clientId, setClientId] = useState<string>('');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [tmplLoading, setTmplLoading] = useState(false);
  const [tmplErr, setTmplErr] = useState<string | null>(null);
  const [designs, setDesigns] = useState<SvDesign[]>([]);
  const [designsErr, setDesignsErr] = useState<string | null>(null);
  const [designsLoading, setDesignsLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    subVendorApi
      .proofs(token)
      .then((r) => setRows(r.data ?? []))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load proofs'))
      .finally(() => setLoading(false));
  }, []);

  /* ---- my clients (so a template read has a real clientId) ---- */
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    subVendorApi
      .listClients(token)
      .then((r) => {
        const list = r.data ?? [];
        setClients(list);
        if (list.length) setClientId((cur) => cur || list[0].id);
      })
      .catch(() => setClients([]));
  }, []);

  /* ---- GET /clients/:clientId/templates ---- */
  const loadTemplates = useCallback((id: string) => {
    const token = getToken();
    if (!token || !id) return;
    setTmplLoading(true);
    setTmplErr(null);
    subVendorApi
      .clientTemplates(token, id)
      .then((r) => setTemplates(r.data ?? []))
      .catch((e) => {
        setTemplates([]);
        setTmplErr(reasonOf(e).message);
      })
      .finally(() => setTmplLoading(false));
  }, []);

  useEffect(() => {
    if (clientId) loadTemplates(clientId);
  }, [clientId, loadTemplates]);

  /* ---- GET /api/designs ---- */
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setDesignsLoading(false);
      return;
    }
    svFinanceApi
      .designs(token)
      .then((r) => setDesigns(r.data ?? []))
      .catch((e) => setDesignsErr(reasonOf(e).message))
      .finally(() => setDesignsLoading(false));
  }, []);

  const latest = rows[0] ?? null;
  const awaiting = rows.filter((p) => p.status === 'review' || p.status === 'draft').length;
  const approved = rows.filter((p) => p.status === 'approved').length;

  const detail = open ? rows.find((p) => p.id === open) ?? null : null;

  if (detail) {
    return (
      <div>
        <SvBack label="Back to Design & proof" onBack={() => setOpen(null)} />
        <SvDetailHead
          icon="image"
          name={`Proof ${detail.id}`}
          code={`${detail.client_name ?? '—'} · ${detail.project_name ?? '—'} · v${detail.version}`}
          status={LABEL[detail.status ?? ''] ?? detail.status ?? '—'}
          statusTone={TONE[detail.status ?? '']}
        />
        <div className="sv-stack" style={{ marginTop: 20 }}>
          <div className="card">
            <div className="card-head"><div className="card-title">Proof facts</div></div>
            <SvKv
              rows={[
                ['Proof', <span className="num" key="id">{detail.id}</span>],
                ['Client', detail.client_name ?? '—'],
                ['Project', detail.project_name ?? '—'],
                ['Version', <span className="num" key="v">v{detail.version}</span>],
                ['Status', <SvChip key="s" tone={TONE[detail.status ?? '']}>{LABEL[detail.status ?? ''] ?? detail.status ?? '—'}</SvChip>],
                ['Created', <span className="num" key="c">{fmt(detail.created_at)}</span>],
                ['Updated', <span className="num" key="u">{fmt(detail.updated_at)}</span>],
                [
                  'Sample PDF',
                  detail.watermarked_pdf_url ? (
                    <a key="pdf" href={detail.watermarked_pdf_url} target="_blank" rel="noreferrer">
                      <Icon name="fileText" size={14} /> Open
                    </a>
                  ) : (
                    '—'
                  ),
                ],
              ]}
            />
          </div>
          <div className="card">
            <div className="card-head">
              <div className="card-title">Proof response</div>
              <SvChip tone={TONE[detail.status ?? '']}>{LABEL[detail.status ?? ''] ?? detail.status ?? '—'}</SvChip>
            </div>
            <div className="timeline">
              <div className="tl-item">
                <span className="tl-dot success" />
                <div className="tl-title">Proof record created</div>
                <div className="tl-meta num">v{detail.version} · {fmt(detail.created_at)}</div>
              </div>
              <div className="tl-item">
                <span className={`tl-dot ${detail.status === 'approved' ? 'success' : detail.status === 'changes_requested' ? 'warn' : 'info'}`} />
                <div className="tl-title">Current state · {LABEL[detail.status ?? ''] ?? detail.status ?? '—'}</div>
                <div className="tl-meta num">last updated {fmt(detail.updated_at)}</div>
              </div>
            </div>
            <div className="hint" style={{ marginTop: 8 }}>
              Timeline is drawn only from the proof row’s own timestamps — no invented events.
            </div>
          </div>
          <div className="card">
            <div className="card-head"><div className="card-title">Actions</div><span className="chip warn"><Icon name="eye" size={14} /> Read-only authorised view</span></div>
            <div className="sv-stack" style={{ gap: 12, padding: '0 16px 16px' }}>
              <SvLocked title="Request correction (relay)" reason="No vendor-scoped correction-raise endpoint exists for this role (POST /corrections is school-side). Flagged for the backend." who="Backend gap" />
              <SvLocked title="Approve proof" reason="Read-only — approval is the school's / Main Vendor's (§10.6)." who="Principal / Main Vendor" />
              <SvLocked title="Edit an immutable template version" reason="Versions are immutable (BR-073) — editing creates a NEW version." who="Immutable" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <SvPageHead
        title="Design & proof"
        sub="Bind fields to a template, set bleed + DPI, generate a sample proof and send it to the Principal for approval."
      />

      <SvBanner tone="warn" title="Proof is a read-only authorised view" body="I can view proof status and relay a correction request, but I never approve or reject proof (§10.6). Approval belongs to the Principal / Main Vendor." />

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <div className="grid-12">
          <div className="card span-6">
            <div className="card-head">
              <div className="card-title">Proof response</div>
              {latest ? (
                <SvChip tone={TONE[latest.status ?? '']}>{LABEL[latest.status ?? ''] ?? latest.status ?? '—'}</SvChip>
              ) : (
                <span className="card-action chip">—</span>
              )}
            </div>
            {latest ? (
              <div className="timeline">
                <div className="tl-item">
                  <span className="tl-dot success" />
                  <div className="tl-title">Latest proof · {latest.id}</div>
                  <div className="tl-meta">{latest.client_name ?? '—'} · v{latest.version} · {fmt(latest.created_at)}</div>
                </div>
                <div className="tl-item">
                  <span className={`tl-dot ${latest.status === 'approved' ? 'success' : latest.status === 'changes_requested' ? 'warn' : 'info'}`} />
                  <div className="tl-title">{LABEL[latest.status ?? ''] ?? latest.status ?? '—'}</div>
                  <div className="tl-meta num">last updated {fmt(latest.updated_at)}</div>
                </div>
              </div>
            ) : (
              <div className="empty">
                <Icon name="image" size={36} />
                <div className="empty-title">{loading ? 'Loading…' : 'No proofs in my scope'}</div>
                <div>GET /vendor/proofs returned an empty list for my vendor (owner OR servicing, C53).</div>
              </div>
            )}
            <div className="filter-row" style={{ marginTop: 10 }}>
              <span className="chip">{rows.length} proofs</span>
              <span className="chip warn">{awaiting} awaiting response</span>
              <span className="chip success">{approved} approved</span>
            </div>
          </div>

          <div className="card span-6">
            <div className="card-head">
              <div className="card-title">Template &amp; fields</div>
              <span className="card-action chip">{tmplLoading ? '…' : `${templates.length} templates`}</span>
            </div>
            {clients.length > 1 && (
              <div className="sv-field" style={{ paddingTop: 12 }}>
                <label htmlFor="sv-tmpl-client">Client</label>
                <select id="sv-tmpl-client" value={clientId} onChange={(e) => setClientId(e.target.value)}>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} · {c.school_code}</option>
                  ))}
                </select>
              </div>
            )}
            {tmplErr ? (
              <div className="empty">
                <Icon name="alert" size={36} />
                <div className="empty-title">Template read failed</div>
                <div>GET /clients/:clientId/templates — {tmplErr}</div>
              </div>
            ) : tmplLoading ? (
              <div className="empty"><div className="empty-title">Loading…</div></div>
            ) : templates.length === 0 ? (
              <div className="empty">
                <Icon name="layers" size={36} />
                <div className="empty-title">
                  {clientId ? 'No templates for this client yet' : 'No client in my scope'}
                </div>
                <div>
                  {clientId
                    ? 'GET /clients/:clientId/templates answered with 0 rows — a template is created by the Main Vendor, never invented here.'
                    : 'GET /clients returned no school assigned to my vendor.'}
                </div>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Template</th>
                      <th>Product</th>
                      <th>Latest version</th>
                    </tr>
                  </thead>
                  <tbody>
                    {templates.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <div className="cell-main">{t.name}</div>
                          <div className="cell-sub num">{t.id}</div>
                        </td>
                        <td className="cell-sub">{t.product_kind ?? '—'}</td>
                        <td className="num">{t.latest_version != null ? `v${t.latest_version}` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="sv-stack" style={{ gap: 12, padding: '0 16px 16px' }}>
              <SvLocked title="Generate sample proof" reason="No vendor-scoped proof-generation endpoint (design.proof.generate is not granted to this role)." who="Backend gap" />
              <SvLocked title="Send to Principal" reason="No vendor-scoped proof-send endpoint exists yet." who="Backend gap" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div className="card-title">
              <Icon name="layers" size={16} /> Designs · GET /api/designs
            </div>
            <span className="card-action chip">{designsLoading ? '…' : `${designs.length} designs`}</span>
          </div>
          {designsErr ? (
            <div className="empty">
              <Icon name="alert" size={36} />
              <div className="empty-title">Design read failed</div>
              <div>GET /api/designs — {designsErr}</div>
            </div>
          ) : designsLoading ? (
            <div className="empty"><div className="empty-title">Loading…</div></div>
          ) : designs.length === 0 ? (
            <div className="empty">
              <Icon name="layers" size={36} />
              <div className="empty-title">No designs yet</div>
              <div>GET /api/designs answered with 0 rows for this vendor — the design documents are created in Design Studio.</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Design</th>
                    <th>Product</th>
                    <th>Version</th>
                  </tr>
                </thead>
                <tbody>
                  {designs.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <div className="cell-main">{d.name}</div>
                        <div className="cell-sub num">{d.id}</div>
                      </td>
                      <td className="cell-sub">{d.product_kind ?? '—'}</td>
                      <td className="num">v{d.version}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="sv-table-head">
          <h2>Proofs</h2>
          <span className="spacer" />
          <span className="chip">{rows.length} in my scope</span>
        </div>

        {loading ? (
          <div className="empty"><Icon name="image" size={40} /><div className="empty-title">Loading…</div></div>
        ) : rows.length === 0 ? (
          <div className="card">
            <div className="empty">
              <Icon name="image" size={40} />
              <div className="empty-title">No proofs yet</div>
              <div>GET /vendor/proofs returned an empty list for my vendor (owner OR servicing, C53).</div>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Project</th>
                  <th>Version</th>
                  <th>Status</th>
                  <th>Sample</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="cell-main">{p.client_name ?? '—'}</div>
                      <div className="cell-sub num">{p.id}</div>
                    </td>
                    <td className="cell-sub">{p.project_name ?? '—'}</td>
                    <td className="num">v{p.version}</td>
                    <td><SvChip tone={TONE[p.status ?? '']}>{LABEL[p.status ?? ''] ?? p.status ?? '—'}</SvChip></td>
                    <td>
                      {p.watermarked_pdf_url ? (
                        <a className="btn btn-sm btn-outline" href={p.watermarked_pdf_url} target="_blank" rel="noreferrer">
                          <Icon name="fileText" size={14} /> Open
                        </a>
                      ) : (
                        <span className="cell-sub">—</span>
                      )}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => setOpen(p.id)}>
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
          <div className="card-head">
            <div className="card-title">Proof authority</div>
            <span className="card-action chip warn"><Icon name="eye" size={14} /> Read-only authorised view</span>
          </div>
          <div className="sv-stack" style={{ gap: 12, padding: '0 16px 16px' }}>
            <SvLocked title="Approve proof" reason="Read-only — approval is the school's / Main Vendor's." who="Principal / Main Vendor" />
            <SvLocked title="Edit an immutable template version" reason="Versions are immutable (BR-073) — editing creates a NEW version; existing proofs keep the version they were made from." who="Immutable" />
          </div>
        </div>
      </div>
    </div>
  );
}
