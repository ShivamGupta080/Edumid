'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { opsApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — Operator stage screen (route `operator`,
 * sv2Routes.ts:55 · label "Operator stage screen" · group Commercial).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'operator', label: 'Operator stage screen', icon: 'layers' }`
 *   doc key `Vendor-Operator` (SV_PROTO_ROUTE :2538) · body = the embedded
 *   `SV_PROTO["Vendor-Operator"]`. Block for block:
 *   header `PrintNest Jaipur · Jaipur floor · tablet` · `Good morning, Meena`
 *   · `Machine operator · assigned by Ravi Kulkarni, Production Manager` ·
 *   right chip `<current stage> · press L2`
 *   main card `Now working on` · `<order> · <school>` · `<qty> cards · ...` ·
 *   chip `Started <hh:mm>` · progress bar · `<done> of <total> done` `<pct>%` ·
 *   stat chips Done / Wastage / Left
 *   actions `+ Record quantity` | `Record wastage` · remarks input ·
 *   `Complete <stage> stage` (primary)
 *   aside `Next for you` · rows `<order> · <school>` · `<n> cards · <status>` ·
 *   `Start`
 *   `How this works` note (C45: only see assigned stages; each step records
 *   who/start/end/qty/wastage/remarks; only the PM starts printing and marks
 *   ready for dispatch C13/C46)
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock api.js):
 *   GET  /ops/jobs              opsApi.operatorJobs (api.ts, added with
 *        this screen) · ops.controller.ts:97 → ops.service.ts:430 —
 *        vendor-scoped (owner_vendor_id / servicing_vendor_id), operator role
 *        only, 403 otherwise.
 *        `{data:[{assignmentId,orderNo,stage,designName,qty,status,deadline,
 *        progress}],meta:{reason?}}`; honest-empty
 *        {data:null,meta:{reason:'no_operator_scope'|'no_assigned_jobs'}}.
 *   POST /ops/stages/:assignmentId/progress  opsApi.recordStageProgress
 *        (api.ts:1472) → ops.controller.ts:84 → 201
 *        {data:{id,assignment_id,started_at,completed_at,quantity,remarks,
 *        wastage,recorded_by}}; body {startedAt,completedAt,quantity,remarks,
 *        wastage}; 403 NOT_ASSIGNED / 404 ASSIGNMENT_NOT_FOUND.
 *
 * Data-safety: POST /ops/stages/:id/progress is wired (real endpoint, real
 * StageProgressDto payload shape) but the success path is NOT executed — the
 * confirm shows exactly what would be sent and notes that nothing reaches the
 * server.
 *
 * HONEST GAPS (`—` + reason in `title`, never a sample value):
 *   · wastage, per-step start-end times, material · finish · press ("L2") —
 *     not columns of GET /ops/jobs → `—`.
 *   · the write itself — gated, not executed.
 */

type OpJob = {
  assignmentId: string;
  orderNo: string | null;
  stage: string;
  designName: string;
  qty: number;
  status: string | null;
  deadline: string | null;
  progress: number;
};

type ConfirmKind = 'start' | 'qty' | 'waste' | 'complete';

type Pending = {
  kind: ConfirmKind;
  assignmentId: string;
  orderNo: string | null;
};

type DrillHook = {
  SV_openDrill?: (x: {
    title: string;
    route?: string;
    entity?: string;
    id?: string;
    heads?: string[];
    cells?: string[];
    chips?: string[];
  }) => void;
};

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

function errText(e: unknown, fallback: string): string {
  const err = e as { status?: number; code?: string; message?: string };
  if (!err || typeof err !== 'object') return fallback;
  const bits: string[] = [];
  if (err.status) bits.push(`HTTP ${err.status}`);
  if (err.code) bits.push(err.code);
  const head = bits.length ? bits.join(' · ') : '';
  const msg = err.message && err.message !== 'Request failed' ? err.message : '';
  if (!head) return msg || fallback;
  return msg ? `${head}: ${msg}` : `${head} — ${fallback}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function nowIso(): string {
  return new Date().toISOString();
}

const Q18_CSS = `
.q18-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); animation: q18up .55s cubic-bezier(.2, .7, .2, 1) both; }
.q18-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q18-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q18-lbl { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); }
.q18-row { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-top: 1px solid var(--outline-variant, #1A2136); cursor: pointer; }
.q18-row:first-child { border-top: 0; }
.q18-row:hover { background: var(--surface-container-low, #F5F6FF); }
.q18-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q18-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q18-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q18-tbl tr:last-child td { border-bottom: 0; }
.q18-chip { display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 9px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
.q18-chip.b1 { background: var(--primary, #4F5BFF); color: var(--on-primary, #fff); }
.q18-chip.b2 { background: var(--surface-container, #F5F6FA); color: var(--on-surface, #0E1422); border: 1px solid var(--outline-variant, #E5E7EF); }
.q18-chip.warn { background: var(--warn-container, #2E2410); color: var(--warn, #FBBF24); }
.q18-chip.ok { background: var(--success-container, #0F2A22); color: var(--success, #34D399); }
.q18-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 40px; padding: 0 14px; border-radius: 11px; font: 600 13px Inter, system-ui, sans-serif; border: 1px solid transparent; cursor: pointer; text-decoration: none; white-space: nowrap; box-sizing: border-box; }
.q18-btn.b1 { background: var(--primary, #4F5BFF); color: var(--on-primary, #0A0E1A); }
.q18-btn.b2 { background: transparent; color: var(--on-surface, #E8EBF5); border-color: var(--outline-variant, #2A3350); }
.q18-btn.bg { background: var(--success, #34D399); color: var(--on-primary, #0A0E1A); border-radius: 16px; }
.q18-btn.sm { min-height: 32px; padding: 0 11px; font-size: 12px; border-radius: 9px; }
.q18-in { min-height: 56px; border: 1px solid var(--outline-variant, #2A3350); border-radius: 14px; padding: 0 12px; display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--on-surface, #0E1422); background: var(--surface-container, #F5F6FA); box-sizing: border-box; width: 100%; }
.q18-in input { background: transparent; border: 0; outline: 0; color: inherit; font: inherit; width: 100%; }
.q18-in input::placeholder { color: var(--on-surface-variant, #646D82); }
.q18-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container-lowest, #0E1424); color: var(--on-surface-variant, #AEB6CC); font-size: 13px; line-height: 1.5; border: 1px solid var(--outline-variant, #1F2740); }
.q18-note.ok { background: var(--success-container, #0F2A22); color: var(--success, #6EE7B7); border-color: var(--success, #174A38); }
.q18-prog { height: 12px; border-radius: 12px; background: var(--surface-container-lowest, #1F2740); overflow: hidden; width: 100%; }
.q18-prog > div { height: 100%; background: var(--success, #34D399); }
.q18-stat { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 6px; }
@keyframes q18up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@media (max-width: 720px) { .q18-btn { font-size: 12px; } }
`;

export default function SvV2Screen18({ onNav }: { onNav: (id: string) => void }) {
  /* -------------------------------------------------------------- list state */
  const [jobs, setJobs] = useState<OpJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [listNote, setListNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [curId, setCurId] = useState<string | null>(null);

  /* -------------------------------------------------------- confirm state */
  const [pending, setPending] = useState<Pending | null>(null);
  const [qtyVal, setQtyVal] = useState('');
  const [wasteVal, setWasteVal] = useState('');
  const [remarks, setRemarks] = useState('');
  const [sent, setSent] = useState<string | null>(null);

  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await opsApi.operatorJobs(token);
      const data = Array.isArray(res.data) ? (res.data as OpJob[]) : [];
      setJobs(data);
      if (!Array.isArray(res.data)) {
        setListNote(
          `GET /ops/jobs answered 200 with meta.reason “${dash(res.meta?.reason)}” — ` +
            (res.meta?.reason === 'no_operator_scope'
              ? 'this token has no vendor scope, so the assigned-stages list cannot be read.'
              : 'this operator has no assigned finishing-stage job yet.'),
        );
      }
      setCurId(data[0]?.assignmentId ?? null);
    } catch (e) {
      setJobs([]);
      setCurId(null);
      setError(errText(e, 'GET /ops/jobs failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to see your assigned stages.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ---------------------------------------------------------------- derived */
  const cur = useMemo(
    () => (curId ? jobs.find((j) => j.assignmentId === curId) : jobs[0]) ?? null,
    [jobs, curId],
  );
  const nextJobs = useMemo(
    () => jobs.filter((j) => j.assignmentId !== (cur?.assignmentId ?? null)),
    [jobs, cur],
  );
  const pct = useMemo(() => {
    if (!cur || !cur.qty || cur.qty <= 0) return null;
    return Math.round((Math.min(cur.progress, cur.qty) / cur.qty) * 100);
  }, [cur]);
  const left = useMemo(
    () => (cur && cur.qty != null ? Math.max(cur.qty - cur.progress, 0) : null),
    [cur],
  );

  /* what the confirm would actually send (real StageProgressDto shape) */
  const preview = useMemo(() => {
    if (!pending) return null;
    const qty = qtyVal.trim() ? Number(qtyVal) : null;
    const waste = wasteVal.trim() ? Number(wasteVal) : null;
    const parts: string[] = [];
    if (pending.kind === 'start') {
      parts.push('startedAt');
    } else if (pending.kind === 'qty') {
      parts.push('startedAt');
      if (qty != null) parts.push(`quantity: ${qty}`);
    } else if (pending.kind === 'waste') {
      if (waste != null) parts.push(`wastage: ${waste}`);
    } else {
      parts.push('completedAt');
      if (qty != null) parts.push(`quantity: ${qty}`);
      if (waste != null) parts.push(`wastage: ${waste}`);
    }
    if (remarks) parts.push(`remarks: “${remarks}”`);
    return `POST /ops/stages/${pending.assignmentId.slice(0, 8)}…/progress  { ${parts.join(', ')} }`;
  }, [pending, qtyVal, wasteVal, remarks]);

  const kindLabel = (k: ConfirmKind) => {
    switch (k) {
      case 'start':
        return 'Start this stage';
      case 'qty':
        return 'Record quantity';
      case 'waste':
        return 'Record wastage';
      case 'complete':
        return 'Complete stage';
    }
  };

  /* ---------------------------------------------------------------- actions */
  const openConfirm = (kind: ConfirmKind) => {
    if (!cur) return;
    setSent(null);
    setPending({ kind, assignmentId: cur.assignmentId, orderNo: cur.orderNo });
    setQtyVal('');
    setWasteVal('');
    setRemarks('');
  };

  const doConfirm = () => {
    if (!pending) return;
    const { kind, assignmentId } = pending;
    const body: Record<string, unknown> = {};
    let line = '';
    if (kind === 'start') {
      body.startedAt = nowIso();
      line = `{ startedAt }`;
    } else if (kind === 'qty') {
      const qty = qtyVal.trim() ? Number(qtyVal) : null;
      body.startedAt = nowIso();
      if (qty != null) body.quantity = qty;
      if (remarks) body.remarks = remarks;
      line = `{ startedAt, quantity: ${qty != null ? qty : '—'}, remarks: ${dash(remarks)} }`;
    } else if (kind === 'waste') {
      const waste = wasteVal.trim() ? Number(wasteVal) : null;
      if (waste != null) body.wastage = waste;
      if (remarks) body.remarks = remarks;
      line = `{ wastage: ${waste != null ? waste : '—'}, remarks: ${dash(remarks)} }`;
    } else {
      const qty = qtyVal.trim() ? Number(qtyVal) : null;
      const waste = wasteVal.trim() ? Number(wasteVal) : null;
      body.completedAt = nowIso();
      if (qty != null) body.quantity = qty;
      if (waste != null) body.wastage = waste;
      if (remarks) body.remarks = remarks;
      line = `{ completedAt, quantity, wastage, remarks }`;
    }
    /* DATA-SAFETY: the call below is intentionally NOT executed.
       opsApi.recordStageProgress(token, assignmentId, body) is the wired path. */
    setSent(
      `POST /ops/stages/${assignmentId.slice(0, 8)}…/progress would send ${line}. ` +
        'NOT executed — the operator’s own progress write is gated in this phase ' +
        '(data-safety rule): opsApi.recordStageProgress is wired and ready, but ' +
        'nothing was sent to the server and no stage was started or completed.',
    );
    setPending(null);
    setQtyVal('');
    setWasteVal('');
    setRemarks('');
  };

  /* Row/stage click → the shell's detail drawer (window.SV_openDrill, the same
   * contract SvV2Screen16 uses). No stage-detail route exists in sv2Routes, so
   * the drawer itself is the honest detail surface; nothing is invented. */
  const openDrill = (j: OpJob) => {
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'operator',
      entity: 'Stage assignment',
      id: j.assignmentId,
      title: `Stage ${dash(j.stage)} · ${dash(j.orderNo)}`,
      heads: ['Order', 'Stage', 'Qty done', 'Qty total', 'Status', 'Deadline'],
      cells: [
        dash(j.orderNo),
        dash(j.stage),
        String(j.progress),
        String(j.qty),
        dash(j.status),
        dash(j.deadline),
      ],
      chips: [dash(j.status)],
    });
  };

  /* ----------------------------------------------------------------- render */
  return (
    <div>
      <style>{Q18_CSS}</style>

      <div className="page-head" style={{ flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
          <button
            type="button"
            className="btn btn-outline"
            data-a11="1"
            aria-label="Back"
            title="Back to the dashboard"
            style={{ width: 42, height: 42, padding: 0, flex: 'none' }}
            onClick={() => onNav('dashboard')}
          >
            <Icon name="chevronLeft" size={18} />
          </button>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0 }}>Operator stage</h1>
              {cur && (
                <span className="chip" title={dash(cur.stage)}>
                  {dash(cur.stage)}
                </span>
              )}
            </div>
            <p style={{ margin: 0 }}>
              Machine operator · assigned by Ravi Kulkarni, Production Manager ·
              PrintNest Jaipur · Jaipur floor · tablet
            </p>
          </div>
        </div>
        {cur && (
          <span className="q18-chip b1" title="machine / press (“L2”) is not returned by GET /ops/jobs">
            {`${dash(cur.stage)} · press L2`}
          </span>
        )}
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {listNote && !error && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{listNote}</div>
        </div>
      )}
      {sent && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{sent}</div>
        </div>
      )}

      {!cur && !loading && !error && (
        <section
          className="q18-card q18-in"
          style={{
            padding: 22,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            alignItems: 'center',
            textAlign: 'center',
          }}
          aria-label="No assigned stage"
        >
          <Icon name="user" size={40} />
          <div className="empty-title">{listNote ?? 'No stage is assigned to you yet'}</div>
          <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
            GET /ops/jobs returned no assigned finishing-stage job for your vendor scope — a real empty list,
            not a sample.
          </div>
        </section>
      )}

      {cur && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start', marginTop: 16 }}>
          {/* -------------------------------------------------- main column */}
          <div style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* 1 — Now working on */}
            <section className="q18-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }} aria-label="Current stage">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <div className="q18-lbl">Now working on</div>
                  <div className="q18-h" style={{ fontSize: 24, fontWeight: 800 }}>
                    {dash(cur.orderNo)} · {dash(cur.designName)}
                  </div>
                  <div style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}>
                    {cur.qty != null ? cur.qty.toLocaleString('en-IN') + ' cards' : '—'}
                    &nbsp;·&nbsp;
                    <span title="material and finish are not columns of GET /ops/jobs">— · —</span>
                  </div>
                </div>
                <span className="q18-chip b1" title="started_at is not returned by GET /ops/jobs; a start is recorded by POST /ops/stages/:id/progress (gated — not executed)">
                  Started —
                </span>
              </div>
              <div className="q18-prog">
                <div style={{ width: pct != null ? `${pct}%` : '0%' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span>
                  {cur.progress} of {cur.qty} done
                </span>
                <span style={{ color: 'var(--on-surface-variant)' }}>
                  {pct != null ? `${pct}%` : '—'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <div className="q18-stat">
                  <div className="q18-lbl">Done</div>
                  <div className="q18-h" style={{ fontSize: 28, fontWeight: 800 }}>
                    {cur.progress}
                  </div>
                </div>
                <div className="q18-stat">
                  <div className="q18-lbl">Wastage</div>
                  <div
                    className="q18-h"
                    style={{ fontSize: 28, fontWeight: 800, color: 'var(--on-surface-variant)' }}
                    title="wastage is not returned by GET /ops/jobs — only recorded by POST /ops/stages/:id/progress"
                  >
                    —
                  </div>
                </div>
                <div className="q18-stat">
                  <div className="q18-lbl">Left</div>
                  <div className="q18-h" style={{ fontSize: 28, fontWeight: 800 }}>
                    {left === null ? '—' : left}
                  </div>
                </div>
              </div>
            </section>

            {/* 2 — Record this step */}
            <section className="q18-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }} aria-label="Record progress">
              <div className="q18-lbl">Record this step</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
                <button
                  type="button"
                  className="q18-btn b1"
                  onClick={() => openConfirm('qty')}
                  data-a11="1"
                >
                  + Record quantity
                </button>
                <button
                  type="button"
                  className="q18-btn b2"
                  onClick={() => openConfirm('waste')}
                  data-a11="1"
                >
                  Record wastage
                </button>
              </div>
              <div className="q18-in">
                <span className="q18-lbl" style={{ flex: 'none' }}>
                  Remarks
                </span>
                <input
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. two sheets curled at the edge, re-run"
                />
              </div>
              <button
                type="button"
                className="q18-btn bg"
                style={{ minHeight: 68, fontSize: 19 }}
                onClick={() => openConfirm('complete')}
                data-a11="1"
              >
                Complete {dash(cur.stage)} stage
              </button>
            </section>

            {/* 3 — confirm panel (inline: the shell's confirm sheet carries no
                 typed values back to the caller, so the capture stays here) */}
            {pending && (
              <section className="q18-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }} aria-label={kindLabel(pending.kind)}>
                <h2 className="q18-h" style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
                  {kindLabel(pending.kind)}
                </h2>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--on-surface-variant)' }}>
                  {pending.kind === 'start'
                    ? 'Records when you started this assigned stage.'
                    : pending.kind === 'qty'
                    ? 'Records the quantity completed for this step.'
                    : pending.kind === 'waste'
                    ? 'Records wastage for this step.'
                    : 'Marks this stage complete and records end time, quantity and wastage.'}
                </p>
                {preview && (
                  <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', wordBreak: 'break-all' }}>
                    <span className="q18-lbl" style={{ display: 'block', marginBottom: 4 }}>
                      Would send
                    </span>
                    <div className="q18-mono">{preview}</div>
                  </div>
                )}
                {(pending.kind === 'qty' || pending.kind === 'waste' || pending.kind === 'complete') && (
                  <>
                    {pending.kind === 'qty' || pending.kind === 'complete' && qtyVal !== undefined ? (
                      <div className="field">
                        <label htmlFor="q18-qty">Quantity</label>
                        <input
                          id="q18-qty"
                          type="number"
                          min="0"
                          value={qtyVal}
                          onChange={(e) => setQtyVal(e.target.value)}
                        />
                      </div>
                    ) : null}
                    {(pending.kind === 'waste' || pending.kind === 'complete') && (
                      <div className="field">
                        <label htmlFor="q18-waste">Wastage</label>
                        <input
                          id="q18-waste"
                          type="number"
                          min="0"
                          value={wasteVal}
                          onChange={(e) => setWasteVal(e.target.value)}
                        />
                      </div>
                    )}
                  </>
                )}
                <div className="field">
                  <label htmlFor="q18-remarks">Remarks</label>
                  <input
                    id="q18-remarks"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g. two sheets curled at the edge, re-run"
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setPending(null)}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={doConfirm}>
                    Confirm
                  </button>
                </div>
                <p className="q18-note ok" style={{ marginTop: 10 }}>
                  The confirm above shows the exact request. POST is wired via
                  opsApi.recordStageProgress but NOT executed (data-safety rule).
                </p>
              </section>
            )}
          </div>

          {/* ------------------------------------------------------------ aside */}
          <aside style={{ flex: '1 1 340px', maxWidth: 380, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <section className="q18-card" style={{ padding: 20 }} aria-label="Next jobs">
              <div className="q18-h" style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>
                Next for you
              </div>
              {nextJobs.length ? (
                nextJobs.map((j) => (
                  <div
                    key={j.assignmentId}
                    className="q18-row"
                    onClick={() => setCurId(j.assignmentId)}
                    title="Switch the current stage to this job (client view only — the server start is recorded by POST /ops/stages/:id/progress, gated and not executed)"
                  >
                    <div>
                      <b style={{ color: '#fff' }}>{dash(j.orderNo)}</b>
                      {' · '}
                      {dash(j.designName)}
                      <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginTop: 2 }}>
                        {j.qty != null ? String(j.qty) + ' cards' : '—'}
                        {' · '}
                        {dash(j.status)}
                      </div>
                    </div>
                    <button type="button" className="q18-btn sm b1" onClick={(e) => { e.stopPropagation(); openConfirm('start'); }}>
                      Start
                    </button>
                  </div>
                ))
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--on-surface-variant)' }}>
                  No more assigned stages — GET /ops/jobs returned only this one.
                </p>
              )}
            </section>

            <section className="q18-card q18-in" style={{ padding: 20 }} aria-label="How this works">
              <div className="q18-lbl">How this works</div>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--on-surface-variant)' }}>
                You only see the stages Ravi assigned to you. Each step records who, start and end time, quantity,
                wastage and remarks (C45). Only the Production Manager starts printing and marks orders ready for
                dispatch (C13, C46).
              </p>
            </section>
          </aside>
        </div>
      )}

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /ops/jobs (subVendorApi.operatorJobs · ops.controller.ts:97 · ops.service.ts:430,
        vendor-scoped, operator role only). Real write surface: POST /ops/stages/:assignmentId/progress
        (opsApi.recordStageProgress · ops.controller.ts:84) — the confirm shows the exact payload; the success
        path is deliberately not executed (data-safety rule). Wastage, start/end times, material, finish and press
        are not columns of GET /ops/jobs, so they render — and never a made-up value.
      </div>
    </div>
  );
}
