'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { reprintApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — Screen 21 (live number via sv2Num), route `reprints`
 * (sv2Routes.ts:57, Commercial group). Body = the prototype's embedded
 * `SV_PROTO["Vendor-Reprints"]` document
 * (`C:/Users/shiva/AppData/Local/hermes/profiles/edumid-lead/cache/scratch/proto_Vendor-Reprints.html` :35-73).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   doc key "Vendor-Reprints" (SV_PROTO_ROUTE :2538).
 *   h1 "Reprint requests" + sub "Reprints add cards to print. They never
 *           change the student count." (:37)
 *   status chips "6 waiting | 18 free replacements · Nov" (:38) — counts are
 *   derived below from the REAL rows, never invented.
 *   table columns Student / Reason / Approvals / Charge / Status (:44-45)
 *   rows (:46-50) — each row: student name, school · class, reason, charge
 *   (₹ + who pays), approval chain (student → teacher → principal), status chip.
 *   approval line under the table "Student → Teacher → Principal | Waiting" (:53)
 *   aside "Who pays" table (printing defect → free · our cost, ...) (:64-71)
 *   "Add to reprint batch" button (:72)
 *   requested / endorsed / approved flow steps (:59-62)
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock api.js):
 *   GET  /reprint        reprintApi.listReprints (api.ts:1500) — 200
 *        { data: [{ id, order_id, project_id, original_student_id, reason,
 *        quantity, charge_responsibility, rate_source, unit_price, total_charge,
 *        billable, requester_id, approver_id, status, student_name, reject_reason,
 *        created_at, approved_at, billed_at, request_channel, sub_reason,
 *        evidence_ref, school_approved_by, school_approved_at, cancelled_at,
 *        cancel_reason, linked_order_id, linked_subbatch_id, correction_id,
 *        routing_target }], meta?: { reason? } }
 *        (reprint.controller.ts:122-125 → reprint.service.ts:1102-1130; tenant
 *        scope enforced server-side: school own / vendor own + view-only subs /
 *        SA all, reprint.service.ts:206-255).
 *   Writes — declared in api.ts, NOT executed from this screen (data-safety):
 *        POST /reprint              reprintApi.raiseReprint   (api.ts:1515, C31)
 *        POST /reprint/:id/school-approve  reprintApi.schoolApprove (api.ts:1545, permission reprint.school_approve)
 *        POST /reprint/:id/resolve  reprintApi.resolve        (api.ts:1550, C38 + C57)
 *        GET  /reprint/rates        reprintApi.rates          (api.ts:1541, C57)
 *
 * HONEST GAPS (`—` + title, never a sample value):
 *   · School · class — GET /reprint returns order_id / project_id only, no
 *     school or class column, so "Greenfield · 8-A" renders —.
 *   · Approver names — requester_id / school_approved_by / approver_id are ids
 *     without names in the list response, so they render — (backend ask: join
 *     users for the chain names).
 *   · Reprint detail — no GET /reprint/:id route exists, so row click shows an
 *     honest inline note with the row's real values instead of a fake detail.
 *   · Add to reprint batch — no batch route on this screen (release to
 *     production is POST /reprint/:id/release-production, an approver write
 *     not executed here) → honest dimmed button with a gap reason.
 *   · "With Principal" / "Investigating" / "In reprint batch" have no exact
 *     backend status (pending, approved, hold, in_production, billed,
 *     cancelled, rejected) → unmapped values render as-is, chips stay honest.
 */

/** A row exactly as GET /reprint projects it (reprint.service.ts:1274-1308). */
type ReprintRow = {
  id: string;
  order_id: string | null;
  project_id: string | null;
  original_student_id: string | null;
  reason: string | null;
  quantity: number | null;
  charge_responsibility: string | null;
  rate_source: string | null;
  unit_price: number | null;
  total_charge: number | null;
  billable: boolean;
  requester_id: string | null;
  approver_id: string | null;
  status: string | null;
  student_name: string | null;
  reject_reason: string | null;
  created_at: string | null;
  approved_at: string | null;
  billed_at: string | null;
  request_channel: string | null;
  sub_reason: string | null;
  evidence_ref: string | null;
  school_approved_by: string | null;
  school_approved_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  linked_order_id: string | null;
  linked_subbatch_id: string | null;
  correction_id: string | null;
  routing_target: string | null;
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

/** ₹1,02,359 — Indian grouping, the prototype's own money format. */
function inr(v: number | null | undefined, decimals = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v)}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/** Real backend status → prototype chip word, colour and label. */
const STATUS: Record<string, { cls: string; label: string }> = {
  pending: { cls: 'q20-chip q20-chip-warn', label: 'Waiting' },
  approved: { cls: 'q20-chip q20-chip-ok', label: 'Approved' },
  in_production: { cls: 'q20-chip q20-chip-info', label: 'In reprint batch' },
  billed: { cls: 'q20-chip q20-chip-ok', label: 'Billed' },
  hold: { cls: 'q20-chip q20-chip-info', label: 'On hold' },
  cancelled: { cls: 'q20-chip q20-chip-bad', label: 'Cancelled' },
  rejected: { cls: 'q20-chip q20-chip-bad', label: 'Rejected' },
};

function statusOf(status: string | null): { cls: string; label: string } {
  if (status && STATUS[status]) return STATUS[status];
  return { cls: 'q20-chip', label: dash(status) };
}

/** Backend reason codes → the prototype's own words (title keeps the raw code). */
const REASONS: Record<string, string> = {
  production_defect: 'Printing defect',
  lost_damaged: 'Lost / damaged card',
  changed_photo: 'Photo changed',
  school_data_error: 'School data error',
  duplicate_request: 'Duplicate request',
  courier_damage: 'Courier damage',
  courier_loss: 'Courier loss',
  delivery_discrepancy: 'Delivery discrepancy',
  edumid_mistake: 'EdumID mistake',
  vendor_mistake: 'Vendor mistake',
  subvendor_mistake: 'Sub Vendor mistake',
  other: 'Other / unclear',
};

function reasonOf(reason: string | null): { label: string; title: string } {
  if (!reason) return { label: '—', title: 'no reason on this request' };
  return { label: REASONS[reason] ?? reason, title: `backend reason: ${reason}` };
}

/** Charge cell: ₹ amount + who pays, or an honest free / hold line. */
function chargeOf(r: ReprintRow): { text: string; title: string } {
  const resp = r.charge_responsibility ?? '';
  if (r.total_charge != null) {
    const who =
      resp === 'school'
        ? 'school pays'
        : resp === 'vendor'
        ? 'vendor'
        : resp === 'logistics'
        ? 'courier party'
        : resp || '—';
    return {
      text: `${inr(r.total_charge)} · ${who}`,
      title: `charge_responsibility = ${resp}, billable = ${r.billable}`,
    };
  }
  if (!r.billable) {
    if (resp === 'held')
      return { text: '— · on hold', title: 'C38: responsibility unclear, charges not finalised' };
    if (resp === 'courier_damage' || resp === 'courier_loss')
      return {
        text: 'Free · courier party',
        title: 'C38 tie: EdumID or the logistics party — never the school',
      };
    return {
      text: 'Free · our cost',
      title: 'Production defect / operational mistake — free to the school (C38)',
    };
  }
  return { text: '—', title: 'no total_charge yet (resolve has not set a rate)' };
}

/** Screen-local CSS — the prototype document's own block (.card / .chip /
 *  .tbl / .tl / .g-* colours), prefixed Q20_ and scoped under .sv2 so it
 *  only touches this screen (src/styles/subvendor_v2_shell.css is imported
 *  by no page, so a rule written there never reaches the browser).
 *
 *  .card  radius 18 / border #E5E7EF / shadow 0 1px 2px + 0 12px 32px -22px
 *  .chip  height 24 / padding 0 9 / radius 999px / font 12px 600
 *  .tbl   th 11px 700 .08em uppercase #646D82, padding 10px 14px,
 *         bg #FAFBFD, border-bottom #EEF0F5 · td padding 12px 14px
 *  g-ok #E6F6EF/#047857 · g-warn #FEF3E2/#B45309 · g-info #EEF0FF/#3A44E0
 *  g-mute #EEF0F5/#4A5368 · g-bad #FDECEA/#C2261B
 *  @keyframes q20up = opacity 0 → translateY(12px) → none, .6s
 */
const Q20_CSS = `
.sv2 .q20-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); overflow: hidden; }
.sv2 .q20-in { animation: q20up .6s cubic-bezier(.2, .7, .2, 1) both; }
.sv2 .q20-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.sv2 .q20-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.sv2 .q20-chip { display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 9px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; cursor: default; }
.sv2 .q20-chip.ok { background: #E6F6EF; color: #047857; }
.sv2 .q20-chip.warn { background: #FEF3E2; color: #B45309; }
.sv2 .q20-chip.info { background: #EEF0FF; color: #3A44E0; }
.sv2 .q20-chip.mute { background: #EEF0F5; color: #4A5368; }
.sv2 .q20-chip.bad { background: #FDECEA; color: #C2261B; }
.sv2 .q20-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.sv2 .q20-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #646D82; padding: 10px 14px; background: #FAFBFD; border-bottom: 1px solid #EEF0F5; white-space: nowrap; }
.sv2 .q20-tbl td { padding: 12px 14px; border-bottom: 1px solid #EEF0F5; vertical-align: middle; }
.sv2 .q20-tbl tr:last-child td { border-bottom: 0; }
.sv2 .q20-tbl tbody tr { cursor: pointer; }
.sv2 .q20-tbl tbody tr:hover { background: #F5F6FF; }
.sv2 .q20-dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }
.sv2 .q20-lbl { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #646D82; }
.sv2 .q20-note { display: block; padding: 12px 14px; border-radius: 14px; background: #F5F6FA; color: #4A5368; font-size: 13px; line-height: 1.5; }
@keyframes q20up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

export default function SvV2Screen20({ onNav }: { onNav: (id: string) => void }) {
  /* ------------------------------------------------------------- list state */
  const [rows, setRows] = useState<ReprintRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [listNote, setListNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [picked, setPicked] = useState<ReprintRow | null>(null);

  /* ------------------------------------------------------------------ load */
  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = (await reprintApi.listReprints(token)) as unknown as {
        data?: ReprintRow[];
        meta?: { reason?: string };
      };
      const data = Array.isArray(res.data) ? res.data : [];
      setRows(data);
      setListNote(
        !Array.isArray(res.data)
          ? `GET /reprint answered 200 with meta.reason “${dash(res.meta?.reason)}” — no reprint requests in this scope yet.`
          : null,
      );
    } catch (e) {
      setRows([]);
      setError(errText(e, 'GET /reprint failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load reprint requests.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ---------------------------------------------------------------- derived */
  /** Real per-chip counts, straight off each row (no request, no guess). */
  const counts = useMemo(() => {
    const out = { total: rows.length, waiting: 0, approved: 0, free: 0, hold: 0 };
    rows.forEach((r) => {
      const s = r.status ?? '';
      if (s === 'pending') out.waiting++;
      else if (s === 'approved') out.approved++;
      else if (s === 'hold') out.hold++;
      if (!r.billable && r.charge_responsibility !== 'held') out.free++;
    });
    return out;
  }, [rows]);

  /* ---------------------------------------------------------------- actions */
  const lockedSay = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  const openNote = (r: ReprintRow) => {
    setError(null);
    setGap(null);
    setPicked(r);
  };

  /* Writes are declared in api.ts (reprintApi.raiseReprint / schoolApprove /
   * resolve / rates) but their success paths are NOT executed from this
   * screen (data-safety rule). These buttons explain the gap on click. */
  const doRaise = () => {
    lockedSay(
      'Raise reprint request',
      'POST /reprint (C31) is declared in api.ts (reprintApi.raiseReprint) but its success path is NOT executed from this list screen — raise it from the school / app reprint flow.',
    );
  };

  const doSchoolApprove = () => {
    lockedSay(
      'School approve',
      'POST /reprint/:id/school-approve needs the reprint.school_approve permission (Principal / Super Principal only) and is not executed here (data-safety rule).',
    );
  };

  const doResolve = () => {
    lockedSay(
      'Resolve (C38 liability + C57 price)',
      'POST /reprint/:id/resolve is a Super Admin / vendor-side approver write and is not executed here (data-safety rule).',
    );
  };

  const doBatch = () => {
    lockedSay(
      'Add to reprint batch',
      'No batch route on this screen — release to production is POST /reprint/:id/release-production (C8=A approver write), not executed from here.',
    );
  };

  /* ---------------------------------------------------------------- render */
  const cardStyle = { padding: 0, overflow: 'hidden' } as const;

  return (
    <div>
      <style>{Q20_CSS}</style>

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
            <h1 style={{ margin: 0 }}>Reprint requests</h1>
            <p style={{ margin: 0 }}>
              Reprints add cards to print. They never change the student count.
            </p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <span
            className="q20-chip q20-chip-mute"
            title={`Total reprint requests returned by GET /reprint for this scope`}
          >
            Total {counts.total}
          </span>
          <span
            className="q20-chip q20-chip-warn"
            title={`status = pending — derived from the real GET /reprint rows`}
          >
            Waiting {counts.waiting}
          </span>
          <span
            className="q20-chip q20-chip-ok"
            title={`status = approved — derived from the real GET /reprint rows`}
          >
            Approved {counts.approved}
          </span>
          <span
            className="q20-chip q20-chip-ok"
            title={`billable = false and responsibility not held — free replacements, derived from the real rows`}
          >
            Free replacements {counts.free}
          </span>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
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

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start' }}>
        {/* ------------------------------------------------------ main column */}
        <div style={{ flex: '999 1 540px', minWidth: 0 }}>
          <section className={`q20-card q20-in`} style={cardStyle} aria-label="Reprint requests">
            <div style={{ overflowX: 'auto' }}>
              <table className="q20-tbl">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Reason</th>
                    <th>Approvals</th>
                    <th>Charge</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr style={{ cursor: 'default' }}>
                      <td colSpan={5} style={{ color: 'var(--on-surface-variant)' }}>
                        Loading reprint requests — GET /reprint…
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    rows.map((r) => {
                      const chip = statusOf(r.status);
                      const charge = chargeOf(r);
                      return (
                        <tr key={r.id} onClick={() => openNote(r)}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{dash(r.student_name)}</div>
                            <div
                              style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}
                              title="GET /reprint returns order_id + project_id only — there is no school or class column, so school · class renders — (backend ask)"
                            >
                              {r.order_id ? `#${r.order_id.slice(0, 8)}` : '—'} · —
                            </div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 500 }}>{reasonOf(r.reason).label}</div>
                            <div
                              style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}
                              title={reasonOf(r.reason).title}
                            >
                              {dash(r.sub_reason)}
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <span
                                className="q20-dot"
                                style={{ background: '#0E9F6E' }}
                                title={`Requested ${fmtDate(r.created_at)}`}
                              />
                              <span
                                className="q20-dot"
                                style={{
                                  background: r.school_approved_at ? '#0E9F6E' : '#F59E0B',
                                }}
                                title={
                                  r.school_approved_at
                                    ? `School approved ${fmtDate(r.school_approved_at)}`
                                    : 'School approval waiting'
                                }
                              />
                              <span
                                className="q20-dot"
                                style={{ background: r.approver_id ? '#0E9F6E' : '#F59E0B' }}
                                title={
                                  r.approver_id
                                    ? `Vendor resolved ${fmtDate(r.approved_at)}`
                                    : 'Vendor resolve waiting'
                                }
                              />
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                              Student → Teacher → Principal
                            </div>
                          </td>
                          <td>
                            <div
                              style={{
                                fontWeight: 600,
                                fontFamily:
                                  "var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace)",
                              }}
                              title={charge.title}
                            >
                              {charge.text}
                            </div>
                          </td>
                          <td>
                            <span className={chip.cls} title={chip.label}>
                              {chip.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}

                  {!loading && !rows.length && (
                    <tr style={{ cursor: 'default' }}>
                      <td colSpan={5} style={{ color: 'var(--on-surface-variant)' }}>
                        GET /reprint returned no reprint request in your scope (school → own;
                        vendor → own + view-only subs; SA → all) — a real empty list, not a
                        sample.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: 'flex',
                gap: 16,
                padding: '12px 14px',
                fontSize: 12,
                color: '#646D82',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="q20-dot" style={{ background: '#0E9F6E' }} />
                Student → Teacher → Principal
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="q20-dot" style={{ background: '#F59E0B' }} />
                {counts.waiting} awaiting school / vendor approval
              </span>
            </div>
          </section>
        </div>

        {/* ------------------------------------------------------------ aside */}
        <aside
          style={{
            flex: '1 1 360px',
            maxWidth: 400,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            padding: 22,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
            }}
          >
            <div>
              <div className="q20-h" style={{ fontSize: 18, fontWeight: 700 }}>
                How the charge is decided
              </div>
              <div style={{ fontSize: 13, color: '#646D82' }}>
                C38 cost table — responsibility follows the reason, not the
                requester.
              </div>
            </div>
          </div>
          <div
            style={{
              padding: 14,
              borderRadius: 14,
              background: '#F5F6FA',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              fontSize: 13,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <span style={{ color: '#4A5368' }}>Printing defect</span>
              <span style={{ fontWeight: 600 }}>Free · our cost</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <span style={{ color: '#4A5368' }}>EdumID / vendor / sub-vendor mistake</span>
              <span style={{ fontWeight: 600 }}>Free · our cost</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <span style={{ color: '#4A5368' }}>Lost, damaged, new photo</span>
              <span style={{ fontWeight: 600 }}>School</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <span style={{ color: '#4A5368' }}>Courier damage / loss</span>
              <span style={{ fontWeight: 600 }}>Courier party</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <span style={{ color: '#4A5368' }}>Not clear yet</span>
              <span style={{ fontWeight: 600, color: '#B45309' }}>Hold</span>
            </div>
          </div>

          <button
            type="button"
            className="btn"
            data-a11="1"
            aria-disabled="true"
            style={{
              background: 'var(--surface-container, #F5F6FA)',
              color: 'var(--on-surface-variant, #4A5368)',
              minHeight: 42,
              ...OFF,
            }}
            title="No batch route on this screen — release to production (POST /reprint/:id/release-production) is an approver write, not executed here"
            onClick={doBatch}
          >
            <Icon name="refresh" size={16} /> Add to reprint batch
          </button>

          <div
            style={{
              display: 'flex',
              gap: 10,
              marginTop: 8,
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              className="btn btn-outline btn-sm"
              data-a11="1"
              aria-disabled="true"
              style={OFF}
              title="POST /reprint (C31) is a school / vendor write — not executed from this list screen (data-safety rule)"
              onClick={doRaise}
            >
              Raise request
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              data-a11="1"
              aria-disabled="true"
              style={OFF}
              title="POST /reprint/:id/school-approve needs permission reprint.school_approve — not executed here (data-safety rule)"
              onClick={doSchoolApprove}
            >
              School approve
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              data-a11="1"
              aria-disabled="true"
              style={OFF}
              title="POST /reprint/:id/resolve is a Super Admin / vendor-side approver write (C38 + C57) — not executed here (data-safety rule)"
              onClick={doResolve}
            >
              Resolve
            </button>
          </div>
        </aside>
      </div>

      {/* ---------------------------------------------------- inline detail note */}
      {picked && (
        <section
          className={`q20-card q20-in`}
          style={{ ...cardStyle, padding: 20, marginTop: 18 }}
          aria-label="Reprint detail (no route)"
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
            }}
          >
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
              No reprint detail route
            </h2>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              data-a11="1"
              onClick={() => setPicked(null)}
            >
              Back
            </button>
          </div>
          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            No GET /reprint/:id route exists yet, so this request cannot be opened as a
            detail. Every value below is what GET /reprint actually returned for it —
            nothing is filled in.
          </p>
          <table className="q20-tbl" style={{ marginTop: 8 }}>
            <tbody>
              {[
                ['Id', picked.id],
                ['Status', dash(picked.status)],
                [
                  'Reason',
                  reasonOf(picked.reason).label +
                    (picked.reason && !REASONS[picked.reason]
                      ? ` (${picked.reason})`
                      : ''),
                ],
                ['Sub-reason', dash(picked.sub_reason)],
                ['Quantity', dash(picked.quantity === null ? null : String(picked.quantity))],
                ['Student', dash(picked.student_name)],
                ['Order', dash(picked.order_id ? `#${picked.order_id.slice(0, 8)}` : null)],
                [
                  'Project',
                  dash(picked.project_id ? `${picked.project_id.slice(0, 8)}…` : null),
                ],
                ['Request channel', dash(picked.request_channel)],
                [
                  'School approved',
                  dash(
                    picked.school_approved_at
                      ? `${fmtDate(picked.school_approved_at)} by ${dash(
                          picked.school_approved_by,
                        )}`
                      : null,
                  ),
                ],
                [
                  'Vendor resolved',
                  dash(
                    picked.approver_id ? `${fmtDate(picked.approved_at)}` : null,
                  ),
                ],
                ['Charge responsibility', dash(picked.charge_responsibility)],
                ['Rate source', dash(picked.rate_source)],
                ['Unit price', inr(picked.unit_price)],
                ['Total charge', inr(picked.total_charge)],
                ['Billable', dash(String(picked.billable))],
                ['Created', fmtDate(picked.created_at)],
              ].map(([k, v]) => (
                <tr key={k}>
                  <td
                    style={{
                      width: 170,
                      fontSize: 12,
                      color: '#646D82',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '.08em',
                    }}
                  >
                    {k}
                  </td>
                  <td style={{ fontSize: 13 }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="hint" style={{ marginTop: 12 }}>
        Real read: GET /reprint (api.ts:1500 · reprint.controller.ts:122 ·
        reprint.service.ts:1102). Chip counts are computed from the returned rows — no
        extra request. Writes — POST /reprint (raiseReprint, api.ts:1515), POST
        /reprint/:id/school-approve (schoolApprove, api.ts:1545, needs permission
        reprint.school_approve), POST /reprint/:id/resolve (resolve, api.ts:1550)
        and GET /reprint/rates (rates, api.ts:1541) — declared in api.ts and NOT
        executed from this screen (data-safety rule). GET /reprint/:id does not
        exist, so row click opens the honest inline note above instead of a fake
        detail.
      </div>
    </div>
  );
}
