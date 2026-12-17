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
 * change-requests + batches are 403 for vendor_admin: the routes exist but the
 * permission seed is missing design.change.list / design.batch.list. Both are
 * rendered as an honest locked panel naming the missing permission — never a
 * dead tab and never an empty "0 rows" lie.
 */

export default function SVDesignStudioPage() {
  const [designs, setDesigns] = useState<SvDesign[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [crErr, setCrErr] = useState<{ status?: number; message: string } | null>(null);
  const [batchErr, setBatchErr] = useState<{ status?: number; message: string } | null>(null);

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

    svFinanceApi.designChangeRequests(token).catch((e) => setCrErr(reasonOf(e)));
    svFinanceApi.designBatches(token).catch((e) => setBatchErr(reasonOf(e)));
  }, []);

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

        <SvTableHead title="Change requests" chip="locked" tone="warn" />
        <SvLocked
          title={
            crErr?.status === 403
              ? `GET /api/change-requests → 403 · ${crErr.message}`
              : crErr
                ? `GET /api/change-requests failed · ${crErr.message}`
                : 'Loading change requests…'
          }
          reason="The endpoint exists, but this role (vendor_admin) is missing the permission design.change.list. This is a permission-seed gap on the backend, not a missing route — the list cannot be read or shown, so nothing is faked."
          who="Needs design.change.list"
        />

        <SvTableHead title="Production batches" chip="locked" tone="warn" />
        <SvLocked
          title={
            batchErr?.status === 403
              ? `GET /api/batches → 403 · ${batchErr.message}`
              : batchErr
                ? `GET /api/batches failed · ${batchErr.message}`
                : 'Loading batches…'
          }
          reason="The endpoint exists, but this role is missing design.batch.list — the batch list stays locked until the permission is granted in the backend seed."
          who="Needs design.batch.list"
        />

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
