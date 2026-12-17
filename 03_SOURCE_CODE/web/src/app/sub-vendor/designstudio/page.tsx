'use client';

import { useEffect, useState } from 'react';
import { svFinanceApi, type SvDesign } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  SvTableHead,
  reasonOf,
  svDate,
} from '@/components/sub-vendor/SvShared';

/**
 * Design Studio — port of sub_vendor_console.html SV_screenDesignStudio.
 *
 * The prototype mounts the EdumDS canvas editor; this console has no such
 * component, so the screen is the REAL design inventory instead of a fake
 * editor: GET /api/designs — note the double prefix, the real path is
 * /api/v1/api/designs (design.controller.ts is @Controller() + 'api/designs').
 *
 * change-requests + batches are permission-gated by the backend
 * (design.change.list / design.batch.list, scope vendor|campus). The state
 * starts as null = "not answered yet"; the panel is only locked when the call
 * actually failed (403/404), with the reason taken from the response. A 200
 * with zero rows renders an honest empty table — never a fake "locked" chip
 * and never an invented row.
 */

type Row = Record<string, unknown>;

export default function SVDesignStudioPage() {
  const [designs, setDesigns] = useState<SvDesign[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [cr, setCr] = useState<Row[] | null>(null);
  const [bat, setBat] = useState<Row[] | null>(null);
  const [crErr, setCrErr] = useState<{ status?: number; code?: string; message: string } | null>(null);
  const [batchErr, setBatchErr] = useState<{ status?: number; code?: string; message: string } | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setErr('Not signed in.');
      setLoading(false);
      return;
    }
    svFinanceApi
      .designs(token)
      .then((r) => setDesigns(r.data ?? []))
      .catch((e) => setErr(reasonOf(e).message))
      .finally(() => setLoading(false));

    svFinanceApi
      .designChangeRequests(token)
      .then((r) => setCr(r.data ?? []))
      .catch((e) => setCrErr(reasonOf(e)));
    svFinanceApi
      .designBatches(token)
      .then((r) => setBat(r.data ?? []))
      .catch((e) => setBatchErr(reasonOf(e)));
  }, []);

  /* chip: open (real count) when the read answered, locked when it failed. */
  const chipOf = (rows: Row[] | null, failed: boolean, label: string) =>
    failed ? 'locked' : rows === null ? '…' : `${rows.length} ${label}`;

  return (
    <div>
      <SvPageHead
        title="Design Studio"
        sub="Design inventory for my scope · the canvas editor is not part of this console build, so this screen is a real read of my designs."
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <SvBanner
          tone="info"
          title="GET /api/designs · real path /api/v1/api/designs"
          body="design.controller.ts is declared with an empty @Controller() and the routes carry the 'api/' prefix themselves, so the effective path has the double prefix. Only designs my vendor scope can see are returned."
        />

        {err && (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>GET /api/designs failed</strong>
              <div className="cell-sub">{err}</div>
            </div>
          </div>
        )}

        <SvTableHead title="My designs" chip={loading ? '…' : `${designs.length} designs`} />
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Design</th>
                <th>Product</th>
                <th>Version</th>
                <th>Canvas</th>
                <th>Fields</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="cell-sub">
                    Loading…
                  </td>
                </tr>
              ) : designs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="cell-sub">
                    No design in my scope — GET /api/designs returned 0 rows.
                  </td>
                </tr>
              ) : (
                designs.map((d) => {
                  const width = Number((d.design as { width?: number })?.width);
                  const fields = Object.keys((d.design as { fields?: Record<string, unknown> })?.fields ?? {});
                  return (
                    <tr key={d.id}>
                      <td>
                        <div className="cell-main">{d.name}</div>
                        <div className="cell-sub num">{d.id.slice(0, 8)}</div>
                      </td>
                      <td className="cell-sub">{d.product_kind}</td>
                      <td className="num">v{d.version}</td>
                      <td className="cell-sub num">{Number.isFinite(width) ? `${width}px wide` : '—'}</td>
                      <td className="cell-sub">{fields.length ? fields.join(', ') : '—'}</td>
                      <td className="cell-sub num">
                        {svDate((d.design as { created_at?: string })?.created_at ?? null)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <SvTableHead
          title="Change requests"
          chip={chipOf(cr, !!crErr, 'requests')}
          tone={crErr ? 'warn' : undefined}
        />
        {crErr ? (
          <SvLocked
            title={
              crErr.status
                ? `GET /api/change-requests → ${crErr.status}${crErr.code ? ` ${crErr.code}` : ''} · ${crErr.message}`
                : `GET /api/change-requests failed · ${crErr.message}`
            }
            reason={`The backend refused the read: ${crErr.message}. No change-request row can be shown, so none is invented.`}
            who={crErr.status === 403 ? 'Needs design.change.list' : 'Read failed'}
          />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Proof</th>
                  <th>Scope</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {cr === null ? (
                  <tr>
                    <td colSpan={6} className="cell-sub">
                      Loading…
                    </td>
                  </tr>
                ) : cr.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="cell-sub">
                      No change request in my scope — GET /api/change-requests returned 0 rows.
                    </td>
                  </tr>
                ) : (
                  cr.map((c) => (
                    <tr key={String(c.id)}>
                      <td className="cell-sub num">{String(c.id).slice(0, 8)}</td>
                      <td className="cell-sub num">{String(c.proof_id ?? '—').slice(0, 8)}</td>
                      <td className="cell-sub">{String(c.scope ?? '—')}</td>
                      <td>
                        <div className="cell-main">{String(c.reason ?? '—')}</div>
                      </td>
                      <td>
                        <SvChip tone={String(c.status) === 'pending' ? 'warn' : ''}>
                          {String(c.status ?? '—')}
                        </SvChip>
                      </td>
                      <td className="cell-sub num">
                        {c.decision_at ? svDate(String(c.decision_at)) : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <SvTableHead
          title="Production batches"
          chip={chipOf(bat, !!batchErr, 'batches')}
          tone={batchErr ? 'warn' : undefined}
        />
        {batchErr ? (
          <SvLocked
            title={
              batchErr.status
                ? `GET /api/batches → ${batchErr.status}${batchErr.code ? ` ${batchErr.code}` : ''} · ${batchErr.message}`
                : `GET /api/batches failed · ${batchErr.message}`
            }
            reason={`The backend refused the read: ${batchErr.message}. No batch row can be shown, so none is invented.`}
            who={batchErr.status === 403 ? 'Needs design.batch.list' : 'Read failed'}
          />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Proof</th>
                  <th>Sheets</th>
                  <th>Cards</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Released</th>
                </tr>
              </thead>
              <tbody>
                {bat === null ? (
                  <tr>
                    <td colSpan={7} className="cell-sub">
                      Loading…
                    </td>
                  </tr>
                ) : bat.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="cell-sub">
                      No production batch in my scope — GET /api/batches returned 0 rows.
                    </td>
                  </tr>
                ) : (
                  bat.map((b) => (
                    <tr key={String(b.id)}>
                      <td>
                        <div className="cell-main num">{String(b.batch_no ?? '—')}</div>
                        <div className="cell-sub num">{String(b.id).slice(0, 8)}</div>
                      </td>
                      <td className="cell-sub num">{String(b.proof_id ?? '—').slice(0, 8)}</td>
                      <td className="cell-sub num">{String(b.sheet_count ?? '—')}</td>
                      <td className="cell-sub num">{String(b.card_count ?? '—')}</td>
                      <td>
                        <SvChip tone={String(b.status) === 'released' ? 'primary' : 'warn'}>
                          {String(b.status ?? '—')}
                        </SvChip>
                      </td>
                      <td className="cell-sub num">{svDate(b.created_at as string | null)}</td>
                      <td className="cell-sub num">{b.released_at ? svDate(String(b.released_at)) : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="card">
          <div className="empty">
            <Icon name="layers" size={40} />
            <div className="empty-title">Canvas editor is not ported</div>
            <div>
              The prototype mounts the EdumDS Fabric editor (window.EdumDS.mount). No equivalent component exists in
              this console, so no editing surface is shown — the design data above is the real, read-only inventory.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
