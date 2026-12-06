'use client';

/**
 * Reprint & Correction Management — the four console views (Requests /
 * Corrections / Reports / Raise), rendered into the M3 shell from layout.tsx.
 *
 * REAL backend wiring (never mock rows — AGENTS.md):
 *   GET  /reprint             → requests table (scope: school own / vendor own / SA all)
 *   GET  /corrections         → corrections ledger (D6=A)
 *   GET  /reprint/report      → C38 responsibility buckets (Reports view)
 *   POST /reprint             → raise a reprint (C31)
 *   POST /corrections         → raise a data correction (D6=A)
 *   POST /reprint/:id/{school-approve,resolve,bill,cancel,release-production}
 *                            → per-row actions (backend re-checks authority)
 *
 * A client actor switch (role selector) never grants anything — ReprintService
 * re-checks the verified token's role/claims on every call.
 */

import { useCallback, useEffect, useState } from 'react';
import { reprintApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import { useReprint } from './console-context';

type Row = Record<string, unknown>;
type ReportData = {
  scope?: string;
  customer_billing?: { billable_count?: number; total?: number };
  free_replacements?: { count?: number; quantity?: number };
  internal_cost_liability?: { count?: number; quantity?: number; total?: number };
  held?: { count?: number; quantity?: number };
  vendor_reprints?: { count?: number; quantity?: number; internal_cost_liability?: number };
  lost_sub_project?: { count?: number; quantity?: number; customer_billing_total?: number };
  totals?: { reprints?: number; quantity?: number };
  by_responsibility?: { charge_responsibility?: string; count?: number; quantity?: number; total_charge?: number; billable?: boolean }[];
};

const REASONS: Record<string, string> = {
  production_defect: 'Production defect (vendor fault, FREE)',
  edumid_mistake: 'EdumID mistake (FREE)',
  vendor_mistake: 'Vendor mistake (FREE)',
  subvendor_mistake: 'Sub-vendor mistake (FREE)',
  school_data_error: 'School data error (billable ₹110)',
  lost_damaged: 'Lost / damaged (billable ₹110)',
  changed_photo: 'Photo changed (billable ₹110)',
  duplicate_request: 'Duplicate request (billable ₹110)',
  courier_damage: 'Courier damage (logistics, FREE)',
  courier_loss: 'Courier loss (logistics, FREE)',
  delivery_discrepancy: 'Not delivered but marked delivered (vendor, FREE)',
  other: 'Other / unclear (hold)',
};

const CHIP_MAP: Record<string, string> = {
  pending: 'pending',
  approved: 'approved',
  rejected: 'rejected',
  hold: 'hold',
  billed: 'billed',
  cancelled: 'cancelled',
  in_production: 'in_production',
};
const CHIP_LABEL: Record<string, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  hold: 'Hold',
  billed: 'Billed',
  cancelled: 'Cancelled',
  in_production: 'In production',
};

function statusChip(st: string) {
  const k = CHIP_MAP[st] ?? 'hold';
  return <span className={`chip ${k}`}>{CHIP_LABEL[st] ?? st}</span>;
}

function routeChip(routing: string) {
  if (routing === 'vendor_self_print')
    return <span className="route vendor_self_print">Vendor self-print (Type-1)</span>;
  if (routing === 'admin_print')
    return <span className="route admin_print">Admin Print Manager (Type-2)</span>;
  return <span className="route na">—</span>;
}

function kpis(c: { pending: number; approved: number; in_production: number; cancelled: number }) {
  return (
    <div className="kpis">
      <div className="kpi">
        <span className="lbl">Pending school-approve</span>
        <span className="val">{c.pending}</span>
        <span className="sub">awaiting Principal / VP / Super-Principal / Owner</span>
      </div>
      <div className="kpi">
        <span className="lbl">Approved → vendor</span>
        <span className="val">{c.approved}</span>
        <span className="sub">routed to assigned producing vendor</span>
      </div>
      <div className="kpi">
        <span className="lbl">In production</span>
        <span className="val">{c.in_production}</span>
        <span className="sub">linked reprint sub-batch released</span>
      </div>
      <div className="kpi">
        <span className="lbl">Cancelled</span>
        <span className="val">{c.cancelled}</span>
        <span className="sub">pre-release, requester-only</span>
      </div>
    </div>
  );
}

function countStatuses(rows: Row[]) {
  const c = { pending: 0, approved: 0, in_production: 0, cancelled: 0 };
  rows.forEach((r) => {
    const s = String(r.status ?? '');
    if (s in c) (c as Record<string, number>)[s]++;
  });
  return c;
}

const fmt = (v: unknown): string => (v == null || v === '' ? '—' : String(v));

export default function ReprintConsolePage() {
  const { nav, role } = useReprint();
  const [requests, setRequests] = useState<Row[]>([]);
  const [corrections, setCorrections] = useState<Row[]>([]);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [raiseTab, setRaiseTab] = useState<'reprint' | 'correction'>('reprint');

  const load = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      return;
    }
    setLoading(true);
    setError(null);
    const p: Promise<unknown>[] = [
      reprintApi.listReprints(token).then((r) => setRequests((r.data ?? []) as Row[])),
    ];
    if (role === 'admin' || role === 'sa') {
      p.push(
        reprintApi
          .report(token)
          .then((r) => setReport((r as { data?: ReportData }).data ?? (r as ReportData)))
          .catch(() => setReport(null)),
      );
    }
    if (nav === 'corrections') {
      p.push(
        reprintApi
          .listCorrections(token)
          .then((r) => setCorrections((r.data ?? []) as Row[]))
          .catch(() => setCorrections([])),
      );
    }
    Promise.all(p)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load reprint data'))
      .finally(() => setLoading(false));
  }, [role, nav]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(id: string, action: string) {
    const token = getToken();
    if (!token) return;
    setBusyId(id);
    setNotice(null);
    setError(null);
    try {
      const res =
        action === 'resolve'
          ? await reprintApi.resolve(token, id, {})
          : await reprintApi[action as 'schoolApprove' | 'bill' | 'cancel' | 'releaseProduction'](token, id);
      setNotice(`Reprint ${id}: ${action} → ${fmt((res as { status?: string }).status)}.`);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action rejected — this role cannot perform it.');
    } finally {
      setBusyId(null);
    }
  }

  async function submitRaise(kind: 'reprint' | 'correction', body: Record<string, unknown>) {
    const token = getToken();
    if (!token) return;
    setBusyId('raise');
    setNotice(null);
    setError(null);
    try {
      const res =
        kind === 'reprint'
          ? await reprintApi.raiseReprint(token, body)
          : await reprintApi.raiseCorrection(token, body);
      setNotice(
        `${kind === 'reprint' ? 'Reprint' : 'Correction'} ${fmt((res as { id?: string }).id)} submitted → ${fmt(
          (res as { status?: string }).status,
        )}.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Submit rejected.');
    } finally {
      setBusyId(null);
    }
  }

  // ── Requests view ────────────────────────────────────────────────
  function requestsView() {
    const c = countStatuses(requests);
    const rows = requests.map((r) => {
      const id = fmt(r.id);
      const st = String(r.status ?? '');
      let actions = <span className="muted">—</span>;
      if (role === 'school' || role === 'sa') {
        if (st === 'pending')
          actions = (
            <span>
              <button className="btn pri sm" disabled={busyId === id} onClick={() => act(id, 'schoolApprove')}>
                School Approve
              </button>{' '}
              <button className="btn danger sm" disabled={busyId === id} onClick={() => act(id, 'cancel')}>
                Cancel
              </button>
            </span>
          );
        else if (st === 'approved')
          actions = (
            <button className="btn sec sm" disabled={busyId === id} onClick={() => act(id, 'releaseProduction')}>
              Release to production
            </button>
          );
        else actions = <span className="muted">{st === 'in_production' ? 'Released' : '—'}</span>;
      } else if (role === 'vendor' || role === 'admin') {
        actions = (
          <span>
            <button className="btn sec sm" disabled={busyId === id} onClick={() => act(id, 'resolve')}>
              Resolve
            </button>{' '}
            <button className="btn ghost sm" disabled={busyId === id} onClick={() => act(id, 'bill')}>
              Bill
            </button>{' '}
            <button className="btn ghost sm" disabled={busyId === id} onClick={() => act(id, 'releaseProduction')}>
              Release
            </button>
          </span>
        );
      }
      return (
        <tr key={id}>
          <td>
            <strong>{id}</strong>
            <div className="muted">{fmt(r.when)}</div>
          </td>
          <td>
            {fmt(r.student)}
            <div className="muted">{fmt(r.school)}</div>
          </td>
          <td>{routeChip(String(r.routing ?? ''))}</td>
          <td>{statusChip(st)}</td>
          <td className="muted">{fmt(r.by)}</td>
          <td>{fmt(r.charge)}</td>
          <td>{actions}</td>
        </tr>
      );
    });
    const header = (
      <div className="card">
        <div className="hd">
          <h2>Reprint requests</h2>
          <span className="muted">{requests.length} total</span>
        </div>
        <div className="bd" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Student / School</th>
                <th>Print route</th>
                <th>Status</th>
                <th>Approver</th>
                <th>Charge</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows
              ) : (
                <tr>
                  <td colSpan={7} className="muted">
                    No reprint requests in your scope.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );

    if (role === 'school') return <>{kpis(c)}{header}</>;
    if (role === 'vendor')
      return (
        <>
          {kpis(c)}
          <div className="card">
            <div className="hd">
              <h2>Assigned to me (producing vendor)</h2>
              <span className="muted">resolve C38 liability + C57 price, then release</span>
            </div>
          </div>
          {header}
        </>
      );
    if (role === 'admin')
      return (
        <>
          {kpis(c)}
          {jobTable()}
          {header}
        </>
      );
    return (
      <>
        {kpis(c)}
        {header}
        {reportView()}
      </>
    );
  }

  function jobTable() {
    const jobs = requests.filter((r) => String(r.status ?? '') === 'in_production');
    const rows = jobs.map((j) => (
      <tr key={fmt(j.id)}>
        <td>
          <strong>{fmt(j.id)}</strong>
        </td>
        <td>{fmt(j.id)}</td>
        <td>{fmt(j.student)}</td>
        <td>{routeChip(String(j.routing ?? ''))}</td>
        <td className="muted">{fmt(j.by)}</td>
        <td>
          <span className="chip in_production">printing</span>
        </td>
      </tr>
    ));
    return (
      <div className="card">
        <div className="hd">
          <h2>Production queue (linked reprint sub-batches)</h2>
        </div>
        <div className="bd" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Job</th>
                <th>Reprint</th>
                <th>Student</th>
                <th>Print route</th>
                <th>Print manager</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>{rows.length ? rows : <tr><td colSpan={6} className="muted">No in-production reprints in scope.</td></tr>}</tbody>
          </table>
        </div>
      </div>
    );
  }

  // ── Corrections view ─────────────────────────────────────────────
  function correctionsView() {
    const c = countStatuses(requests);
    const rows = corrections.map((cr) => {
      const st = String(cr.status ?? '');
      const chip =
        st === 'pending' ? (
          <span className="chip pending">Pending</span>
        ) : st === 'teacher_approved' ? (
          <span className="chip approved">Teacher approved</span>
        ) : st === 'signed_off' ? (
          <span className="chip in_production">Signed off</span>
        ) : (
          <span className="chip rejected">Rejected</span>
        );
      return (
        <tr key={fmt(cr.id)}>
          <td>
            <strong>{fmt(cr.id)}</strong>
            <div className="muted">{fmt(cr.when ?? cr.created_at)}</div>
          </td>
          <td>
            {fmt(cr.student_name ?? cr.student)}
            <div className="muted">{fmt(cr.school ?? cr.school_name)}</div>
          </td>
          <td>
            <strong>{fmt(cr.field)}</strong>
            <div className="muted">
              <s>{fmt(cr.old_value)}</s> → {fmt(cr.new_value)}
            </div>
          </td>
          <td>{chip}</td>
          <td className="muted">{fmt(cr.by ?? cr.raised_by_role)}</td>
        </tr>
      );
    });
    return (
      <>
        {kpis(c)}
        <div className="card">
          <div className="hd">
            <h2>Data-correction requests (D6=A)</h2>
            <span className="muted">{corrections.length} total</span>
          </div>
          <div className="bd" style={{ padding: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Student / School</th>
                  <th>Field (old → correct)</th>
                  <th>Status</th>
                  <th>Signed off by</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows
                ) : (
                  <tr>
                    <td colSpan={5} className="muted">
                      No data-correction requests in scope.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  }

  // ── Reports view ─────────────────────────────────────────────────
  function reportView() {
    const r = report;
    const b = (x: { count?: number; quantity?: number; total?: number } | undefined, totalKey?: string) =>
      x ? (
        <>
          <span className="n">{fmt(x.count)}</span>
          <span className="c">{totalKey ?? 'count'}</span>
          <span className="m">
            {fmt(x.total ?? (x as Record<string, unknown>)[totalKey ?? ''])} · qty {fmt(x.quantity)}
          </span>
        </>
      ) : (
        <>
          <span className="n">—</span>
          <span className="c">—</span>
          <span className="m">—</span>
        </>
      );
    if (role !== 'sa' && role !== 'admin') {
      return (
        <div className="card">
          <div className="bd">
            <span className="muted">Reports only visible to Super Admin / Admin Print Manager.</span>
          </div>
        </div>
      );
    }
    return (
      <div className="card">
        <div className="hd">
          <h2>Reports — C38 responsibility buckets</h2>
          <span className="muted">scope: {fmt(r?.scope)}</span>
        </div>
        <div className="bd">
          <div className="rpt">
            <div className="b">
              <span className="n">{fmt(r?.customer_billing?.billable_count)}</span>
              <span className="c">Customer billing (billable)</span>
              <span className="m">{fmt(r?.customer_billing?.total)}</span>
            </div>
            <div className="b">
              <span className="n">{fmt(r?.vendor_reprints?.count)}</span>
              <span className="c">Vendor reprints (non-paid)</span>
              <span className="m">qty {fmt(r?.vendor_reprints?.quantity)}</span>
            </div>
            <div className="b">
              <span className="n">{fmt(r?.lost_sub_project?.count)}</span>
              <span className="c">Lost / damaged sub-project</span>
              <span className="m">{fmt(r?.lost_sub_project?.customer_billing_total)}</span>
            </div>
            <div className="b">
              <span className="n">{fmt(r?.free_replacements?.count)}</span>
              <span className="c">Free replacements</span>
              <span className="m">qty {fmt(r?.free_replacements?.quantity)}</span>
            </div>
            <div className="b">
              <span className="n">{fmt(r?.held?.count)}</span>
              <span className="c">Held (unclear)</span>
              <span className="m">qty {fmt(r?.held?.quantity)}</span>
            </div>
          </div>
          <div className="hr" style={{ margin: '16px 0' }} />
          <div className="muted">
            Totals — reprints: {fmt(r?.totals?.reprints)} · quantity: {fmt(r?.totals?.quantity)}
          </div>
        </div>
      </div>
    );
  }

  // ── Raise view ───────────────────────────────────────────────────
  function raiseView() {
    const opts = Object.entries(REASONS).map(([k, v]) => (
      <option key={k} value={k}>
        {v}
      </option>
    ));
    return (
      <div className="card">
        <div className="hd">
          <h2>Raise a request</h2>
          <div className="tabs">
            <div className={`t${raiseTab === 'reprint' ? ' on' : ''}`} onClick={() => setRaiseTab('reprint')}>
              Reprint (Type-1)
            </div>
            <div className={`t${raiseTab === 'correction' ? ' on' : ''}`} onClick={() => setRaiseTab('correction')}>
              Correction (Type-2)
            </div>
          </div>
        </div>
        <div className="bd">
          {raiseTab === 'reprint' ? (
            <div className="frm">
              <div className="fld">
                <label>Student</label>
                <input placeholder="Student name" id="rq-student" />
              </div>
              <div className="fld">
                <label>School</label>
                <input placeholder="School" readOnly value="—" />
              </div>
              <div className="fld full">
                <label>Reason (C38)</label>
                <select id="rq-reason">{opts}</select>
                <div className="hint">
                  Reason decides responsibility + free vs billable — e.g. production_defect /
                  delivery_discrepancy = vendor fault FREE; lost_damaged = billable ₹110.
                </div>
              </div>
              <div className="fld full">
                <label>Evidence (C9=B)</label>
                <input type="file" />
                <div className="hint">JPG / PNG / WEBP / PDF, max 10 MB — stored privately, returned as an opaque evidence_ref.</div>
              </div>
              <div className="full" style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn pri"
                  disabled={busyId === 'raise'}
                  onClick={() => {
                    const reason = (document.getElementById('rq-reason') as HTMLSelectElement)?.value ?? '';
                    const student = (document.getElementById('rq-student') as HTMLInputElement)?.value ?? '';
                    submitRaise('reprint', { reason, student_name: student, quantity: 1 });
                  }}
                >
                  Submit reprint
                </button>
                <span className="muted" style={{ alignSelf: 'center' }}>
                  → school-side: Principal / VP / Super-Principal / Owner approve
                </span>
              </div>
            </div>
          ) : (
            <div className="frm">
              <div className="fld">
                <label>Student</label>
                <input placeholder="Student id / name" id="cq-student" />
              </div>
              <div className="fld">
                <label>Field to correct (D6=A)</label>
                <select id="cq-field">
                  <option>Date of Birth</option>
                  <option>Blood Group</option>
                  <option>Guardian Name</option>
                  <option>Address</option>
                </select>
              </div>
              <div className="fld">
                <label>Old value (shown, read-only)</label>
                <input placeholder="On-record value" readOnly />
                <div className="hint">Struck-through in the flow prototype</div>
              </div>
              <div className="fld">
                <label>Correct value</label>
                <input placeholder="Enter corrected value" id="cq-new" />
              </div>
              <div className="fld full">
                <label>Evidence</label>
                <input type="file" />
                <div className="hint">Class-scoped teacher review (C24) → sign-off by any of Principal / VP / Super-Principal / Coordinator.</div>
              </div>
              <div className="full" style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn pri"
                  disabled={busyId === 'raise'}
                  onClick={() => {
                    const field = (document.getElementById('cq-field') as HTMLSelectElement)?.value ?? '';
                    const newValue = (document.getElementById('cq-new') as HTMLInputElement)?.value ?? '';
                    const student = (document.getElementById('cq-student') as HTMLInputElement)?.value ?? '';
                    submitRaise('correction', { field, new_value: newValue, student_name: student });
                  }}
                >
                  Submit correction
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── dispatch ─────────────────────────────────────────────────────
  let view: React.ReactNode;
  if (nav === 'raise') view = raiseView();
  else if (nav === 'reports') view = reportView();
  else if (nav === 'corrections') view = correctionsView();
  else view = requestsView();

  return (
    <>
      {error && (
        <div className="card">
          <div className="bd">
            <span style={{ color: 'var(--danger)', fontWeight: 600 }}>{error}</span>
          </div>
        </div>
      )}
      {notice && (
        <div className="card">
          <div className="bd">
            <span style={{ color: 'var(--success)', fontWeight: 600 }}>{notice}</span>
          </div>
        </div>
      )}
      {loading ? <div className="muted">Loading…</div> : view}
    </>
  );
}

