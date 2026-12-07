'use client';

/**
 * Teacher console views — ported from the approved prototype
 * 02_DESIGN/Web_Console/teacher_console.html and wired to the REAL backend
 * (no mock rows). The teacher is CLASS-SCOPED (C24):
 *   • My Class   → class reprint requests (GET /reprint, teacher's own class)
 *   • Corrections → D6=A data-correction requests to review (GET /corrections)
 *                    with teacher approve / reject (C24)
 *   • Raise      → raise a Reprint (Type-1) or Correction (Type-2) request
 * The backend re-checks scope on every call; the console never decides it.
 */

import { useCallback, useEffect, useState } from 'react';
import { reprintApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import { useTeacher } from './console-context';

type Row = Record<string, unknown>;

const REASONS: Record<string, string> = {
  school_data_error: 'School data error (billable ₹110)',
  changed_photo: 'Photo changed (billable ₹110)',
  lost_damaged: 'Lost / damaged (billable ₹110)',
  duplicate_request: 'Duplicate request (billable ₹110)',
  production_defect: 'Production defect (vendor fault, FREE)',
  delivery_discrepancy: 'Marked delivered but not received (vendor, FREE)',
  other: 'Other / unclear (hold)',
};

const CHIP_MAP: Record<string, string> = {
  pending: 'pending',
  teacher_approved: 'teacher_approved',
  signed_off: 'signed_off',
  rejected: 'rejected',
  hold: 'hold',
  in_production: 'in_production',
  billed: 'billed',
  cancelled: 'cancelled',
  approved: 'approved',
};

const CHIP_LABEL: Record<string, string> = {
  pending: 'Pending',
  teacher_approved: 'Teacher approved',
  signed_off: 'Signed off',
  rejected: 'Rejected',
  hold: 'Hold',
  in_production: 'In production',
  billed: 'Billed',
  cancelled: 'Cancelled',
  approved: 'Approved',
};

function fmt(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  return JSON.stringify(v);
}

function Chip({ st }: { st: string }) {
  return (
    <span className={`chip ${CHIP_MAP[st] ?? 'hold'}`}>{CHIP_LABEL[st] ?? st}</span>
  );
}

function Route({ r }: { r: string }) {
  if (r === 'vendor_self_print')
    return <span className="route vendor_self_print">Vendor self-print (Type-1)</span>;
  if (r === 'admin_print')
    return <span className="route admin_print">Admin Print Manager (Type-2)</span>;
  return <span className="route na">—</span>;
}

export default function TeacherPage() {
  const { nav, setNav } = useTeacher();
  const [reprints, setReprints] = useState<Row[]>([]);
  const [corrections, setCorrections] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [raiseTab, setRaiseTab] = useState<'reprint' | 'correction'>('reprint');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setLoading(true);
    setErr(null);
    try {
      const [rp, cr] = await Promise.all([
        reprintApi.listReprints(token).catch(() => ({ data: [] as Row[] })),
        reprintApi.listCorrections(token).catch(() => ({ data: [] as Row[] })),
      ]);
      setReprints(rp.data ?? []);
      setCorrections(cr.data ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pendReprints = reprints.filter((r) => fmt(r.status) === 'pending').length;
  const pendCorrections = corrections.filter((c) => fmt(c.status) === 'pending').length;
  const signedOff = corrections.filter((c) => fmt(c.status) === 'signed_off').length;
  const students = new Set(
    [...reprints, ...corrections].map((r) => fmt(r.student ?? r.student_name)),
  ).size;

  async function act(kind: 'approve' | 'reject', id: string) {
    const token = getToken();
    if (!token) return;
    setMsg(null);
    setErr(null);
    try {
      if (kind === 'approve') {
        await reprintApi.correctionsTeacherApprove(token, id);
        setMsg(`Correction ${id} teacher-approved (C24) → now awaits final sign-off`);
      } else {
        const reason = window.prompt('Reject reason (required):') ?? '';
        if (!reason.trim()) return;
        await reprintApi.correctionsReject(token, id, { reject_reason: reason.trim() });
        setMsg(`Correction ${id} rejected`);
      }
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Action failed');
    }
  }

  async function submitReprint(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = getToken();
    if (!token) return;
    const fd = new FormData(e.currentTarget);
    setErr(null);
    try {
      await reprintApi.raiseReprint(token, {
        student_id: String(fd.get('student_id') ?? ''),
        reason: String(fd.get('reason') ?? ''),
        note: String(fd.get('note') ?? ''),
      });
      setMsg('Reprint request submitted → school approver (Principal/VP/Super-Principal/Owner)');
      setNav('class');
      await load();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Submit failed');
    }
  }

  async function submitCorrection(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = getToken();
    if (!token) return;
    const fd = new FormData(e.currentTarget);
    setErr(null);
    try {
      await reprintApi.raiseCorrection(token, {
        student_id: String(fd.get('student_id') ?? ''),
        field: String(fd.get('field') ?? ''),
        old_value: String(fd.get('old_value') ?? ''),
        new_value: String(fd.get('new_value') ?? ''),
        raised_by_role: 'teacher',
        note: String(fd.get('note') ?? ''),
      });
      setMsg('Correction request submitted → teacher review (C24) → sign-off any-of-4');
      setNav('corrections');
      await load();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Submit failed');
    }
  }

  const kpis = (
    <div className="kpis">
      <div className="kpi">
        <span className="lbl">My reprints</span>
        <span className="val">{reprints.length}</span>
        <span className="sub">{pendReprints} pending school approval</span>
      </div>
      <div className="kpi">
        <span className="lbl">Corrections to review</span>
        <span className="val">{pendCorrections}</span>
        <span className="sub">C24 class-scoped teacher approval</span>
      </div>
      <div className="kpi">
        <span className="lbl">Signed off</span>
        <span className="val">{signedOff}</span>
        <span className="sub">final approver: Principal/VP/Super-Principal/Coordinator</span>
      </div>
      <div className="kpi">
        <span className="lbl">Students in requests</span>
        <span className="val">{students}</span>
        <span className="sub">distinct students across your requests</span>
      </div>
    </div>
  );

  const classView = (
    <>
      {kpis}
      <div className="card">
        <div className="hd">
          <h2>My Class — Reprint requests</h2>
          <span className="badge">Class-scoped</span>
        </div>
        <div className="bd p0">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Student</th>
                <th>Reason (C38)</th>
                <th>Print route</th>
                <th>Status</th>
                <th>Charge</th>
              </tr>
            </thead>
            <tbody>
              {reprints.length ? (
                reprints.map((r, i) => (
                  <tr key={fmt(r.id) + i}>
                    <td>
                      <strong>{fmt(r.id)}</strong>
                      <div className="muted">{fmt(r.created_at ?? r.when)}</div>
                    </td>
                    <td>{fmt(r.student ?? r.student_name)}</td>
                    <td className="muted">{fmt(String(r.reason ?? '').split(' (')[0])}</td>
                    <td>
                      <Route r={fmt(r.routing)} />
                    </td>
                    <td>
                      <Chip st={fmt(r.status)} />
                    </td>
                    <td>{fmt(r.charge)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="muted">
                    No reprint requests in your class scope.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );

  const correctionsView = (
    <>
      {kpis}
      <div className="card">
        <div className="hd">
          <h2>Data-correction requests (D6=A)</h2>
          <span className="muted">review pending · C24 class-scoped</span>
        </div>
        <div className="bd p0">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Student</th>
                <th>Field (old → correct)</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {corrections.length ? (
                corrections.map((c, i) => {
                  const st = fmt(c.status);
                  const id = fmt(c.id);
                  return (
                    <tr key={id + i}>
                      <td>
                        <strong>{id}</strong>
                        <div className="muted">{fmt(c.created_at ?? c.when)}</div>
                      </td>
                      <td>{fmt(c.student_name ?? c.student)}</td>
                      <td>
                        <strong>{fmt(c.field)}</strong>
                        <div className="muted">
                          <s>{fmt(c.old_value)}</s> → {fmt(c.new_value)}
                        </div>
                      </td>
                      <td>
                        <Chip st={st} />
                      </td>
                      <td>
                        {st === 'pending' ? (
                          <>
                            <button className="btn pri sm" onClick={() => act('approve', id)}>
                              Approve
                            </button>{' '}
                            <button className="btn danger sm" onClick={() => act('reject', id)}>
                              Reject
                            </button>
                          </>
                        ) : st === 'teacher_approved' ? (
                          <span className="muted">→ sign-off pending</span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="muted">
                    No data-correction requests in your class scope.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );

  const raiseView = (
    <div className="card">
      <div className="hd">
        <h2>Raise a request</h2>
        <div className="tabs">
          <div
            className={`t${raiseTab === 'reprint' ? ' on' : ''}`}
            onClick={() => setRaiseTab('reprint')}
          >
            Reprint (Type-1)
          </div>
          <div
            className={`t${raiseTab === 'correction' ? ' on' : ''}`}
            onClick={() => setRaiseTab('correction')}
          >
            Correction (Type-2)
          </div>
        </div>
      </div>
      <div className="bd">
        {raiseTab === 'reprint' ? (
          <form className="frm" onSubmit={submitReprint}>
            <div className="fld">
              <label>Student ID</label>
              <input name="student_id" required placeholder="Student UUID" />
            </div>
            <div className="fld">
              <label>Reason (C38)</label>
              <select name="reason">
                {Object.entries(REASONS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <div className="hint">Reason decides responsibility + free vs billable.</div>
            </div>
            <div className="fld full">
              <label>Note</label>
              <input name="note" placeholder="Optional note" />
            </div>
            <div className="full" style={{ display: 'flex', gap: 8 }}>
              <button className="btn pri" type="submit">
                Submit reprint
              </button>
              <span className="muted" style={{ alignSelf: 'center' }}>
                → school approver (Principal/VP/Super-Principal/Owner)
              </span>
            </div>
          </form>
        ) : (
          <form className="frm" onSubmit={submitCorrection}>
            <div className="fld">
              <label>Student ID</label>
              <input name="student_id" required placeholder="Student UUID" />
            </div>
            <div className="fld">
              <label>Field to correct (D6=A)</label>
              <select name="field">
                <option>Date of Birth</option>
                <option>Blood Group</option>
                <option>Guardian Name</option>
                <option>Address</option>
              </select>
            </div>
            <div className="fld">
              <label>Old value</label>
              <input name="old_value" placeholder="Current value on record" />
            </div>
            <div className="fld">
              <label>Correct value</label>
              <input name="new_value" required placeholder="Enter corrected value" />
            </div>
            <div className="fld full">
              <label>Note</label>
              <input name="note" placeholder="Optional note" />
            </div>
            <div className="full" style={{ display: 'flex', gap: 8 }}>
              <button className="btn pri" type="submit">
                Submit correction
              </button>
              <span className="muted" style={{ alignSelf: 'center' }}>
                → teacher review (C24) → sign-off any-of-4
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  return (
    <>
      {msg && <div className="card" style={{ padding: '12px 18px' }}>{msg}</div>}
      {err && (
        <div className="card" style={{ padding: '12px 18px', color: 'var(--danger)' }}>
          {err}
        </div>
      )}
      {loading ? (
        <div className="muted">Loading…</div>
      ) : nav === 'raise' ? (
        raiseView
      ) : nav === 'corrections' ? (
        correctionsView
      ) : (
        classView
      )}
    </>
  );
}
