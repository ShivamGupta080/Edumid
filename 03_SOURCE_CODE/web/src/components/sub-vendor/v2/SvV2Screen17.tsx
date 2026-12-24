'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi } from '@/lib/api';
import { getRole, getToken, ROLE_LABEL } from '@/lib/session';

/**
 * Sub Vendor Console v2 — **Production floor** (gap-map row 17; the prototype's
 * own route id is `p-production`, sv2Routes.ts:54, alias `production` → `p-production`
 * :94 — the prototype's live nav number is 17).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   doc key `"Vendor-Production"` (SV_PROTO_ROUTE) · body = the embedded
 *   `SV_PROTO["Vendor-Production"]` document. Block for block:
 *   header  `<h1 class="h">Production floor</h1>` 24px/800 · sub 13px #AEB6CC
 *           “<name> · Production Manager · assigned to <workshop>”
 *           right: `Live · N presses running` pill (8px green dot, `pulse`
 *           ring 1.6s infinite) + `Assign operators` (white btn)
 *   KPI row 5 tiles, radius 14, bg #151C30 (on hold tile #2A1A1A):
 *           Printed today · QC pass rate · Wastage · Ready for dispatch ·
 *           On hold          — label 12px #AEB6CC, value 22px/800
 *   stage   `.col` flex columns, bg #EDEFF5, radius 18, 12px padding; `.ch`
 *           header (label 13px/700 + white count chip); `.job` card white,
 *           radius 14, `up` animation .55s staggered; `.av` 22px initials
 *           circle; `.pb` 5px progress bar (#4F5BFF); QC failures chip
 *           #FDECEA/#C2261B + `.lbl` Disposition + 2x2 Rework/Reprint/Scrap/
 *           Hold buttons; “956 passing cards continue to finishing”.
 *   Stage columns in the prototype: Queued for print / Printing / QC /
 *           Finishing / Packing / Ready for dispatch (6).
 *
 * API — the ONE real read (grepped in the backend, never the prototype's mock
 * `api.js`):
 *   GET /vendor/production-jobs   subVendorApi.productionJobs (api.ts)
 *        → vendor.controller.ts:127 `@RequireScope('vendor')`
 *        → vendor.service.ts:381 productionJobs()
 *        **committed in 5a5d224; NOT in the dist served on :3000 yet, so a live
 *        probe against :3000 returns 404 — that is the old build, not a missing
 *        route (the lead rebuilds/restarts).** Contract:
 *        `{data:[{job_id,print_order_id,order_no,status,project_id,
 *        project_name,client_id,client_name,released_at,started_at,
 *        qc_approved,operator_id,operator_name,cards_total,cards_done,
 *        qc_failures,quote_id,reprint_id,created_at}], meta:{reason}}`.
 *        Empty → `{data:null, meta:{reason:'no_production_jobs'}}`.
 *
 * Stage groups = the backend's REAL `production_jobs.status` vocabulary
 * (migrations_chain/0004_orders_production.sql:50 `pending|released|in_progress|
 * qc|completed`, written by orders.service.ts:147,162):
 *   pending     → Queued for print
 *   released    → Released to press      (prototype's "Start printing" moment)
 *   in_progress → Printing               (start-printing sets this, :162)
 *   qc          → Quality check
 *   completed   → Ready for dispatch
 * The prototype's **Finishing** and **Packing** columns have NO status value
 * anywhere in this backend, so they stay empty with the reason in the header
 * `title` — never a fabricated row.
 *
 * HONEST GAPS (`—` + reason in `title`, never a sample value):
 *   · cards_done      — no per-job completed-count column anywhere in the schema
 *                       → progress bar shows `done of total` only when the API
 *                       actually sends `cards_done` (it sends null today), else a
 *                       waiting track.
 *   · cards_total     — quote_items.qty ONLY when the quote has exactly one line
 *                       item (vendor.service.ts:411-415); a mixed-product quote is
 *                       null by design → `—`.
 *   · QC pass rate    — needs qc'd-card totals; only `qc_failures`
 *                       (SUM(qc_records.failed_qty)) exists → `—`.
 *   · Wastage         — needs printed totals → `—`.
 *   · Ready for dispatch / On hold — those counts live on `print_orders.status`
 *                       (ready_for_dispatch exists in deliveries.service.ts:58;
 *                       no hold state exists) and this route returns job rows
 *                       only → 0 with the reason.
 *   · Disposition (Rework/Reprint/Scrap/Hold) — client-side in the prototype, no
 *                       route anywhere → buttons answer with an honest note.
 *   · Assign operators — client-side button, no backend route → honest note.
 *   · Start printing — WRITE (POST /production-jobs/:jobId/start-printing) → this
 *                       screen is GET-only (data safety); prototype shows a per-card
 *                       "Start printing" button which is NOT rendered here until the
 *                       backend route exists (backend ask).
 *   · Record dispatch — client-side concept; no dispatch-write route in this screen → honest note.
 *
 * Data safety: GETs only. No POST/PATCH/DELETE is fired from this file.
 */

type JobRow = {
  job_id: string;
  print_order_id: string | null;
  order_no: string | null;
  status: string | null;
  project_id: string | null;
  project_name: string | null;
  client_id: string | null;
  client_name: string | null;
  released_at: string | null;
  started_at: string | null;
  qc_approved: boolean | null;
  operator_id: string | null;
  operator_name: string | null;
  cards_total: number | null;
  cards_done: number | null;
  qc_failures: number | null;
  quote_id: string | null;
  reprint_id: string | null;
  created_at: string | null;
};

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | number | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : String(v);
}

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-573) — that lock means a PERMISSION block, not a data
 *  state, so a no-route button stays enabled with an honest guard. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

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

/** IST HH:MM — the prototype prints “Started 09:12 by you”. */
function hhmm(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  });
}

function isToday(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
  return f.format(d) === f.format(now);
}

function initials(name: string | null | undefined): string {
  if (!name) return '—';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0).toUpperCase()).join('') || '—';
}

/** The backend's real status vocabulary → the prototype's stage columns. */
type Stage = {
  id: string;
  label: string;
  status: string | null;
  title: string;
  note?: string;
};

const STAGES: Stage[] = [
  {
    id: 'queued',
    label: 'Queued for print',
    status: 'pending',
    title: 'production_jobs.status = pending — the job exists but printing has not started',
  },
  {
    id: 'printing',
    label: 'Printing',
    status: 'in_progress',
    title: 'production_jobs.status = in_progress — start-printing set this (orders.service.ts:162)',
  },
  {
    id: 'qc',
    label: 'QC',
    status: 'qc',
    title: 'production_jobs.status = qc — quality check stage',
  },
  {
    id: 'finishing',
    label: 'Finishing',
    status: null,
    title: 'No production_jobs.status produces a finishing stage in this backend (pending, released, in_progress, qc, completed) — the column stays empty instead of inventing rows',
    note: 'no finishing status exists in this backend (production_jobs.status: pending · released · in_progress · qc · completed)',
  },
  {
    id: 'completed',
    label: 'Ready for dispatch',
    status: 'completed',
    title: 'production_jobs.status = completed — every production stage is done (LAST per prototype)',
  },
];

/** Screen-local CSS — the prototype document's own block, prefixed `Q17_`. */
const Q17_CSS = `
.q17-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q17-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q17-lbl { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); }
.q17-hero { background: var(--on-surface, #0E1422); color: var(--surface-container-lowest, #fff); border-radius: 20px; overflow: hidden; }
.q17-hero h1 { margin: 0; font-size: 24px; font-weight: 800; }
.q17-hero .sub { font-size: 13px; opacity: .72; }
.q17-pill { display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; border-radius: 10px; background: rgba(255, 255, 255, .1); font-size: 13px; font-weight: 600; }
.q17-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--success, #34D399); animation: q17pulse 1.6s ease-out infinite; }
.q17-dot.off { background: var(--outline, #98a6df); animation: none; }
.q17-kpis { display: flex; flex-wrap: wrap; gap: 12px; padding: 0 32px 18px; }
.q17-kpi { flex: 1 1 150px; min-width: 150px; padding: 12px 14px; border-radius: 14px; background: rgba(255, 255, 255, .07); }
.q17-kpi.hold { background: var(--danger-container, #2A1A1A); }
.q17-kpi .t { font-size: 12px; opacity: .72; }
.q17-kpi.hold .t, .q17-kpi.hold .v { color: var(--danger, #FCA5A5); }
.q17-kpi .v { font-family: 'Plus Jakarta Sans', Inter, sans-serif; font-size: 22px; font-weight: 800; margin-top: 2px; }
.q17-board { display: flex; gap: 12px; align-items: flex-start; overflow-x: auto; padding: 4px 2px 8px; }
.q17-col { flex: 0 0 240px; min-width: 240px; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 18px; background: var(--surface-container, #EDEFF5); }
.q17-ch { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 2px 4px 6px; font-size: 13px; font-weight: 700; }
.q17-ch .n { display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px; background: var(--surface-container-lowest, #fff); color: var(--on-surface-variant, #4A5368); font-size: 11px; font-weight: 600; }
.q17-job { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04); cursor: pointer; animation: q17up .55s cubic-bezier(.2, .7, .2, 1) both; text-align: left; width: 100%; font: inherit; color: inherit; }
.q17-job:hover { border-color: var(--primary, #4F5BFF); }
.q17-job.qc { border-color: var(--danger-container, #F6C9C4); }
.q17-po { font-size: 11px; font-weight: 600; color: var(--on-surface-variant, #646D82); }
.q17-school { font-size: 14px; font-weight: 700; line-height: 1.3; }
.q17-meta { font-size: 12px; color: var(--on-surface-variant, #4A5368); }
.q17-av { width: 22px; height: 22px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; background: var(--primary-container, #EEF0FF); color: var(--primary, #3A44E0); flex: none; }
.q17-pb { height: 5px; border-radius: 99px; background: var(--surface-container-high, #EEF0F5); overflow: hidden; }
.q17-pb > span { display: block; height: 100%; background: var(--primary, #4F5BFF); border-radius: 99px; animation: q17fill 1.4s ease both; }
.q17-empty { font-size: 12px; color: var(--on-surface-variant, #646D82); padding: 10px 4px; line-height: 1.45; }
.q17-btns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.q17-btns .btn { min-height: 32px; font-size: 12px; }
.q17-in { animation: q17up .55s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q17up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@keyframes q17fill { from { width: 0; } }
@keyframes q17pulse { 0% { box-shadow: 0 0 0 0 rgba(52, 211, 153, .45); } 100% { box-shadow: 0 0 0 10px rgba(52, 211, 153, 0); } }
@media (max-width: 720px) { .q17-kpis { padding: 0 16px 14px; } }
`;

export default function SvV2Screen17({ onNav }: { onNav: (id: string) => void }) {
  const [rows, setRows] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [listNote, setListNote] = useState<string | null>(null);
  const [listReason, setListReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);

  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await subVendorApi.productionJobs(token);
      const data = Array.isArray(res.data) ? (res.data as JobRow[]) : [];
      setRows(data);
      setListReason(res.meta?.reason ?? null);
      setListNote(
        !Array.isArray(res.data)
          ? `GET /vendor/production-jobs answered with meta.reason “${dash(res.meta?.reason)}” — this vendor has no production job on the floor yet.`
          : null,
      );
    } catch (e) {
      setRows([]);
      setListReason(null);
      setListNote(null);
      setError(errText(e, 'GET /vendor/production-jobs failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your production floor.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ---------------------------------------------------------------- derived */
  const byStage = useMemo(() => {
    const out = {} as Record<string, JobRow[]>;
    STAGES.forEach((s) => {
      out[s.id] = s.status ? rows.filter((r) => r.status === s.status) : [];
    });
    return out;
  }, [rows]);

  /** Statuses the backend sends that no column above owns — surfaced, not hidden. */
  const unmapped = useMemo(() => {
    const known = new Set(STAGES.map((s) => s.status).filter((s): s is string => !!s));
    return Array.from(new Set(rows.map((r) => r.status).filter((s): s is string => !!s && !known.has(s))));
  }, [rows]);

  /** Real numbers, computed only from the returned rows. */
  const kpi = useMemo(() => {
    const startedToday = rows.filter((r) => isToday(r.started_at)).length;
    const presses = rows.filter((r) => r.status === 'in_progress').length;
    const qcFailTotal = rows.reduce((n, r) => n + (r.qc_failures ?? 0), 0);
    return {
      startedToday,
      presses,
      qcFailTotal,
      queued: byStage.queued?.length ?? 0,
      ready: byStage.completed?.length ?? 0,
      hold: rows.filter((r) => r.status === 'hold' || r.status === 'on_hold').length,
      cardsDoneKnown: rows.some((r) => r.cards_done != null),
    };
  }, [rows, byStage]);

  /* ---------------------------------------------------------------- actions */
  const say = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  /** Row click = the prototype's `svDrill` post → the shell's drawer
   *  (SvV2Shell.tsx:372 `window.SV_openDrill`, panel `.sv-drawer`). Every cell
   *  is a real column of GET /vendor/production-jobs. */
  const openDrill = (r: JobRow) => {
    window.SV_openDrill?.({
      route: 'p-production',
      entity: 'Production job',
      id: r.order_no ?? r.job_id,
      title: `Production job ${dash(r.order_no)}`,
      heads: ['School', 'Project', 'Status', 'Operator', 'Started', 'Released', 'Cards done / total', 'QC failures', 'Reprint'],
      cells: [
        dash(r.client_name),
        dash(r.project_name),
        dash(r.status),
        dash(r.operator_name),
        r.started_at ? hhmm(r.started_at) : '—',
        r.released_at ? hhmm(r.released_at) : '—',
        `${dash(r.cards_done)} / ${dash(r.cards_total)}`,
        dash(r.qc_failures),
        r.reprint_id ? `reprint of job ${r.reprint_id.slice(0, 8)}…` : 'not a reprint',
      ],
      chips: r.qc_failures ? [`${r.qc_failures} failed`] : [],
    });
  };

  const myId = typeof window !== 'undefined' ? window.sessionStorage.getItem('edumid.userId') : null;
  const role = getRole();

  return (
    <div>
      <style>{Q17_CSS}</style>

      {/* prototype header (dark hero) — KPI tiles inside it, exactly as the doc */}
      <section className="q17-hero q17-in" aria-label="Production floor">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between', padding: '18px 32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <button
              type="button"
              className="btn btn-outline"
              data-a11="1"
              aria-label="Back"
              title="Back to the dashboard"
              style={{ width: 42, height: 42, padding: 0, flex: 'none', background: 'rgba(255,255,255,.1)', borderColor: 'transparent', color: 'inherit' }}
              onClick={() => onNav('dashboard')}
            >
              <Icon name="chevronLeft" size={18} />
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 className="q17-h">Production floor</h1>
              <div className="sub">
                {ROLE_LABEL[role ?? ''] ?? 'Vendor staff'} · assigned to your vendor workshop
                {' · '}
                <span
                  title="The workshop name is not sent by GET /vendor/production-jobs, so it is not printed (backend ask: vendor/workshop name in the response meta)"
                >
                  workshop —
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <span
              className="q17-pill"
              title={
                loading
                  ? 'Loading GET /vendor/production-jobs…'
                  : `${kpi.presses} production job(s) with status in_progress — counted from the returned rows, no presses table exists`
              }
            >
              <span className={`q17-dot${loading || kpi.presses === 0 ? ' off' : ''}`} />
              {loading ? 'Loading…' : kpi.presses > 0 ? `Live · ${kpi.presses} job${kpi.presses === 1 ? '' : 's'} on press` : 'No press running'}
            </span>
            <button
              type="button"
              className="btn"
              data-a11="1"
              style={{ background: '#fff', color: '#0E1422' }}
              title="No operator-assignment route exists on the backend (grep: no /production-jobs/:id/assign-operator), so this explains instead of faking an assign"
              onClick={() =>
                say(
                  'Assign operators',
                  'there is no operator-assignment route on the backend and this screen is GET-only (data safety), so no operator was assigned. The operator on a job today comes from the latest production_stage_events row (vendor.service.ts:396-405). Backend ask: an assign-operator write.',
                )
              }
            >
              <Icon name="users" size={16} />
              Assign operators
            </button>
          </div>
        </div>

        <div className="q17-kpis">
          <div
            className="q17-kpi"
            title={
              kpi.cardsDoneKnown
                ? 'Jobs whose started_at falls on today (IST), counted from the returned rows'
                : 'jobs whose started_at is today (IST) — the prototype shows PRINTED CARD COUNT, but production_jobs has no per-job completed-count column (cards_done is returned as null), so a card number would be invented. Backend ask: cards_done on production_jobs.'
            }
          >
            <div className="t">Printed today</div>
            <div className="v">{kpi.cardsDoneKnown ? kpi.startedToday : '—'}</div>
          </div>
          <div
            className="q17-kpi"
            title="QC pass rate needs the number of QC'd cards; only qc_failures (SUM of qc_records.failed_qty) exists, no cards QC'd total — backend ask: a qc pass/total column"
          >
            <div className="t">QC pass rate</div>
            <div className="v">—</div>
          </div>
          <div
            className="q17-kpi"
            title={
              kpi.qcFailTotal
                ? `${kpi.qcFailTotal} failed cards across the returned jobs (SUM qc_records.failed_qty); a wastage PERCENT needs printed totals, which do not exist`
                : 'Wastage % needs printed-card totals; production_jobs has no cards printed column, so no percentage is invented (backend ask). qc_failures across these jobs: 0'
            }
          >
            <div className="t">Wastage</div>
            <div className="v">—</div>
          </div>
          <div
            className="q17-kpi"
            title="count of production_jobs with status = completed (every stage done). print_orders.status = ready_for_dispatch is a different, order-level state this route does not return"
          >
            <div className="t">Ready for dispatch</div>
            <div className="v">{loading ? '—' : `${kpi.ready} job${kpi.ready === 1 ? '' : 's'}`}</div>
          </div>
          <div
            className="q17-kpi hold"
            title="no production_jobs.status and no print_orders.status produces a hold in this backend (pending · released · in_progress · qc · completed), so it stays 0 instead of inventing one"
          >
            <div className="t">On hold</div>
            <div className="v">{loading ? '—' : `${kpi.hold} job${kpi.hold === 1 ? '' : 's'}`}</div>
          </div>
          <div
            className="q17-kpi"
            title="production_jobs.status = pending — counted from the returned rows"
          >
            <div className="t">Queued for print</div>
            <div className="v">{loading ? '—' : `${kpi.queued} job${kpi.queued === 1 ? '' : 's'}`}</div>
          </div>
        </div>
      </section>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">
            {error}
            {' '}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              data-a11="1"
              style={{ marginLeft: 8 }}
              onClick={() => {
                const t = getToken();
                if (t) void load(t);
              }}
            >
              Retry
            </button>
          </div>
        </div>
      )}
      {gap && !error && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{gap}</div>
        </div>
      )}
      {!error && listNote && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{listNote}</div>
        </div>
      )}
      {!error && unmapped.length > 0 && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">
            Statuses with no stage column: <b>{unmapped.join(' · ')}</b> — listed here rather than squeezed into a wrong
            column.
          </div>
        </div>
      )}

      {/* stage board — prototype `.col` columns */}
      <div className="q17-board" style={{ marginTop: 16 }} aria-label="Production stages">
        {STAGES.map((s, si) => {
          const jobs = byStage[s.id] ?? [];
          return (
            <section key={s.id} className="q17-col q17-in" style={{ animationDelay: `${0.05 * si}s` }} aria-label={s.label}>
              <div className="q17-ch">
                <span>{s.label}</span>
                <span className="n" title={`${s.title} — ${loading ? 'loading' : jobs.length} row(s)`}>
                  {loading ? '—' : jobs.length}
                </span>
              </div>

              {loading && <div className="q17-empty">Loading GET /vendor/production-jobs…</div>}

              {!loading && !jobs.length && (
                <div className="q17-empty">{s.note ?? `no job with status ${s.status} right now (real empty column)`}</div>
              )}

              {!loading &&
                jobs.map((r, i) => {
                  const pct =
                    r.cards_total && r.cards_done != null
                      ? Math.max(0, Math.min(100, Math.round((r.cards_done / r.cards_total) * 100)))
                      : null;
                  return (
                    <button
                      key={r.job_id}
                      type="button"
                      className={`q17-job${r.qc_failures ? ' qc' : ''}`}
                      style={{ animationDelay: `${0.05 * si + 0.03 * i}s` }}
                      data-a11="1"
                      title={`Open the job drill — production job ${dash(r.order_no)} (GET /vendor/production-jobs row)`}
                      onClick={() => openDrill(r)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                        <span className="q17-mono q17-po">{dash(r.order_no)}</span>
                        {r.reprint_id && (
                          <span className="chip warn" title={`reprint_id ${r.reprint_id} — a reprint job (0037_reprint_release.sql:18)`}>
                            Reprint
                          </span>
                        )}
                        {r.qc_failures ? (
                          <span className="chip danger" title={`${r.qc_failures} failed cards — SUM(qc_records.failed_qty) for this job (vendor.service.ts:406-410)`}>
                            {r.qc_failures} failed
                          </span>
                        ) : null}
                      </div>

                      <div className="q17-school">{dash(r.client_name)}</div>
                      <div className="q17-meta">{dash(r.project_name)}</div>

                      {/* progress — prototype “1,512 of 2,040” + % */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, color: 'var(--on-surface-variant, #4A5368)' }}>
                        <span
                          title={
                            r.cards_total == null
                              ? 'cards_total is null: the quote behind this order has 0 or more than 1 line item, so a mixed-product total would be misleading (vendor.service.ts:411-415)'
                              : 'cards_total = the quote’s single quote_items.qty (vendor.service.ts:411-415)'
                          }
                        >
                          {r.cards_done != null ? `${dash(r.cards_done)} of ${dash(r.cards_total)}` : `${dash(r.cards_total)} cards · done count not sent`}
                        </span>
                        <span className="q17-mono">{pct != null ? `${pct}%` : '—'}</span>
                      </div>
                      <div
                        className="q17-pb"
                        title={
                          pct != null
                            ? `${pct}% — cards_done / cards_total from the response`
                            : 'no completed-count column exists on production_jobs (cards_done is returned as null), so the bar shows no progress rather than an invented one'
                        }
                      >
                        {pct != null && <span style={{ width: `${pct}%` }} />}
                      </div>

                      {r.started_at || r.operator_name ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--on-surface-variant, #4A5368)' }}>
                          <span className="q17-av" title={dash(r.operator_name)}>
                            {initials(r.operator_name)}
                          </span>
                          {r.started_at
                            ? `Started ${hhmm(r.started_at)}${myId && r.operator_id === myId ? ' by you' : r.operator_name ? ` · ${r.operator_name}` : ''}`
                            : `Operator ${dash(r.operator_name)}`}
                        </div>
                      ) : (
                        <div className="q17-meta" title="no production_stage_events row with an operator exists for this job yet">
                          No operator logged yet
                        </div>
                      )}

                      {r.qc_failures ? (
                        <>
                          <div className="q17-lbl" style={{ fontSize: 10 }}>Disposition</div>
                          <div className="q17-btns">
                            {['Rework', 'Reprint', 'Scrap', 'Hold'].map((d) => (
                              <button
                                key={d}
                                type="button"
                                className={`btn ${d === 'Reprint' ? '' : 'btn-outline'}`}
                                data-a11="1"
                                aria-disabled="true"
                                style={OFF}
                                title="no disposition route exists (grep: no /production-jobs/:id/disposition) and this screen is GET-only, so nothing is written"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  say(
                                    `${d} · ${dash(r.order_no)}`,
                                    'disposition is client-side in the prototype and no route exists for it; this screen only reads (data safety), so the QC result was not changed. Backend ask: a disposition write.',
                                  );
                                }}
                              >
                                {d}
                              </button>
                            ))}
                          </div>
                        </>
                      ) : null}
                    </button>
                  );
                })}
            </section>
          );
        })}
      </div>

      <div className="hint" style={{ marginTop: 12 }}>
        Real read: GET /vendor/production-jobs (api.ts · vendor.controller.ts:127 · vendor.service.ts:381). Columns are the
        backend&apos;s own <span className="q17-mono">production_jobs.status</span> values (pending · released · in_progress ·
        qc · completed); Finishing and Packing have no status here, so they stay empty with the reason in the header
        tooltip. QC pass rate and Wastage render — because no printed/QC&apos;d card totals exist. Nothing on this screen
        writes. {listReason ? `Server meta.reason: ${listReason}` : ''}
      </div>
    </div>
  );
}
