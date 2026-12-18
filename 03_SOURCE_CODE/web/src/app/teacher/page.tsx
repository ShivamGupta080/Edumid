'use client';

/**
 * Teacher console views — ported from the approved prototype
 * 02_DESIGN/Web_Console/teacher_console.html (exactly 3 views) and wired to the
 * REAL backend (no mock rows, no fake success). The teacher is CLASS-SCOPED (C24):
 *   • My Class — Reprint requests → GET /teacher/reprint-queue  (the teacher's OWN
 *     user_classes ledger: ID, Student (+admission no + class sub-label),
 *     Reason (C38), Print route, Status, Charge — NO approve/reject)
 *   • Data-correction requests (D6=A) → GET /corrections (ID, Student,
 *     Field old → correct, Status — READ-ONLY: the teacher has NO approval route)
 *   • Raise a request → Reprint (Type-1) / Correction (Type-2) tabs
 *       - Correction (Type-2): POST /corrections (real, teacher is a valid raiser)
 *       - Reprint (Type-1):   POST /reprint is school-office only — a teacher
 *         token returns 403 REPRINT_NOT_PERMITTED and the body needs
 *         order_id + original_student_id + quantity, so the form is rendered
 *         honestly BLOCKED (no dead button, no fake success).
 * Evidence (C9=B) is uploaded first to POST /reprint/evidence (multipart) and the
 * opaque evidence_ref is then sent in the create body.
 * The backend re-checks scope on every call; the console never decides it.
 */

import { useCallback, useEffect, useState } from 'react';
import { reprintApi, teacherApi } from '@/lib/api';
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

/** Correction `field` keys the students.profile JSONB really holds → prototype labels. */
const FIELD_LABEL: Record<string, string> = {
  dob: 'Date of Birth',
  bloodGroup: 'Blood Group',
  guardian: 'Guardian Name',
  address: 'Address',
  full_name: 'Full Name',
  name: 'Full Name',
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

/** Absent / null / '' → em dash. Never a sample value. */
function fmt(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  return JSON.stringify(v);
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : 'Request failed';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Timestamp → prototype's "02 Dec 2026" form. Absent / unparseable → em dash. */
function fmtDate(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return String(v);
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${day} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function Chip({ st }: { st: string }) {
  return <span className={`chip ${CHIP_MAP[st] ?? 'hold'}`}>{CHIP_LABEL[st] ?? st}</span>;
}

/** C38 reason key → prototype label ("School data error"). Unknown → raw key. */
function reasonLabel(reason: unknown): string {
  const key = typeof reason === 'string' ? reason : '';
  if (!key) return '—';
  return REASONS[key]?.split(' (')[0] ?? key;
}

/** `reprint_requests.routing_target` — the C38 print route for this reprint. */
function routeLabel(v: unknown): string {
  if (v === 'vendor_self_print') return 'Vendor self-print';
  if (v === 'admin_print') return 'Admin print';
  return typeof v === 'string' && v ? v : '—';
}

/**
 * Charge cell (C57 / C38). `charge` is the approver-resolved total as a numeric
 * string ('250.00') — rendered verbatim. 'Free' appears ONLY when the backend
 * says billable === false and no amount exists. Anything else is honestly
 * unknown → em dash. The responsibility hint comes only from real data.
 */
function ChargeCell({ r }: { r: Row }) {
  const amount = r.charge;
  const resp = typeof r.chargeResponsibility === 'string' ? r.chargeResponsibility : null;
  const main =
    amount !== null && amount !== undefined && amount !== ''
      ? `₹${String(amount)}`
      : r.billable === false
        ? 'Free'
        : '—';
  return (
    <>
      {main}
      {resp && <div className="muted">{resp}</div>}
    </>
  );
}

function fieldLabel(field: unknown): string {
  const key = typeof field === 'string' ? field : '';
  if (!key) return '—';
  return FIELD_LABEL[key] ?? key;
}

export default function TeacherPage() {
  const { nav, setNav } = useTeacher();
  const [reprints, setReprints] = useState<Row[]>([]);
  const [corrections, setCorrections] = useState<Row[]>([]);
  const [students, setStudents] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<{ reprints?: string; corrections?: string; students?: string }>({});
  const [raiseTab, setRaiseTab] = useState<'reprint' | 'correction'>('reprint');
  const [studentId, setStudentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      setLoadErr({ reprints: 'No session token — sign in again.', corrections: 'No session token — sign in again.' });
      return;
    }
    setLoading(true);
    const nextErr: { reprints?: string; corrections?: string; students?: string } = {};
    const [rp, cr, st] = await Promise.all([
      teacherApi.reprintQueue(token).catch((e) => {
        nextErr.reprints = errText(e);
        return { data: [] as Row[] };
      }),
      reprintApi.listCorrections(token).catch((e) => {
        nextErr.corrections = errText(e);
        return { data: [] as Row[] };
      }),
      teacherApi.students(token).catch((e) => {
        nextErr.students = errText(e);
        return { data: [] as Row[] };
      }),
    ]);
    setReprints((rp.data ?? []) as Row[]);
    setCorrections(cr.data ?? []);
    setStudents(st.data ?? []);
    setLoadErr(nextErr);
    setStudentId((prev) => prev || (st.data?.[0]?.id as string) || '');
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pendReprints = reprints.filter((r) => fmt(r.status) === 'pending').length;
  const pendCorrections = corrections.filter((c) => fmt(c.status) === 'pending').length;
  const signedOff = corrections.filter((c) => fmt(c.status) === 'signed_off').length;
  const classNames = Array.from(
    new Set(students.map((s) => fmt(s.className)).filter((c) => c !== '—')),
  );
  const selected = students.find((s) => fmt(s.id) === studentId);
  const selectedClass = selected ? fmt(selected.className) : '—';

  /** C9=B: upload the chosen file first, then return the opaque evidence_ref. */
  async function evidenceRef(token: string, fd: FormData, kind: 'reprint' | 'correction') {
    const file = fd.get('evidence');
    if (!(file instanceof File) || !file.name) return null;
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('Evidence must be 10 MB or smaller (C9=B) — file not uploaded.');
    }
    const up = await reprintApi.uploadEvidence(token, file, kind);
    return up.data.evidence_ref;
  }

  async function submitCorrection(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = getToken();
    if (!token) return;
    const fd = new FormData(e.currentTarget);
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      const ref = await evidenceRef(token, fd, 'correction');
      const res = (await reprintApi.raiseCorrection(token, {
        student_id: studentId,
        field: String(fd.get('field') ?? ''),
        old_value: '',
        new_value: String(fd.get('new_value') ?? ''),
        raised_by_role: 'teacher',
        note: String(fd.get('note') ?? ''),
        ...(ref ? { evidence_ref: ref } : {}),
      })) as { id?: string; status?: string; data?: { id?: string; status?: string } };
      const created = res.data ?? res;
      setMsg(
        `Correction ${fmt(created.id)} submitted → status ${fmt(created.status)} (POST /corrections). Final sign-off: Principal / Super Principal.`,
      );
      setNav('corrections');
      await load();
    } catch (ex) {
      setErr(errText(ex));
    } finally {
      setBusy(false);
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
        <span className="sub">C24 class-scoped review</span>
      </div>
      <div className="kpi">
        <span className="lbl">Signed off</span>
        <span className="val">{signedOff}</span>
        <span className="sub">final approver: Principal / Super Principal</span>
      </div>
      <div className="kpi">
        <span className="lbl">Students</span>
        <span className="val">{students.length}</span>
        <span className="sub">{classNames.length ? classNames.join(', ') : '—'}</span>
      </div>
    </div>
  );

  const classView = (
    <>
      {kpis}
      <div className="card">
        <div className="hd">
          <h2>My Class — Reprint requests</h2>
          <span className="badge">{classNames.length ? classNames.join(', ') : '—'}</span>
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
              {loadErr.reprints ? (
                <tr>
                  <td colSpan={6} className="muted">
                    Could not load reprint requests: {loadErr.reprints} (GET
                    /teacher/reprint-queue)
                  </td>
                </tr>
              ) : reprints.length ? (
                reprints.map((r, i) => (
                  <tr key={fmt(r.id) + i}>
                    <td>
                      <strong>{fmt(r.id)}</strong>
                      <div className="muted">{fmtDate(r.createdAt)}</div>
                    </td>
                    <td>
                      <strong>{fmt(r.studentName)}</strong>
                      <div className="muted">{fmt(r.studentAdmissionNo)}</div>
                      <div className="muted">{fmt(r.className)}</div>
                    </td>
                    <td className="muted">{reasonLabel(r.reason)}</td>
                    <td>
                      <span className={r.printRoute ? 'route' : 'route na'}>
                        {routeLabel(r.printRoute)}
                      </span>
                    </td>
                    <td>
                      <Chip st={fmt(r.status)} />
                    </td>
                    <td>
                      <ChargeCell r={r} />
                    </td>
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
          <span className="muted">read-only · teacher review only · C24 class-scoped</span>
        </div>
        <div className="bd p0">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Student</th>
                <th>Field (old → correct)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loadErr.corrections ? (
                <tr>
                  <td colSpan={4} className="muted">
                    Could not load data-correction requests: {loadErr.corrections} (GET /corrections)
                  </td>
                </tr>
              ) : corrections.length ? (
                corrections.map((c, i) => (
                  <tr key={fmt(c.id) + i}>
                    <td>
                      <strong>{fmt(c.id)}</strong>
                      <div className="muted">{fmtDate(c.created_at)}</div>
                    </td>
                    <td>{fmt(c.student_name)}</td>
                    <td>
                      <strong>{fieldLabel(c.field)}</strong>
                      <div className="muted">
                        <s>{fmt(c.old_value)}</s> → {fmt(c.new_value)}
                      </div>
                    </td>
                    <td>
                      <Chip st={fmt(c.status)} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="muted">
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

  const studentField = (
    <>
      <div className="fld">
        <label>Student</label>
        <select
          name="student_id"
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          disabled={!students.length}
          required
        >
          {students.length ? (
            students.map((s) => (
              <option key={fmt(s.id)} value={fmt(s.id)}>
                {fmt(s.fullName)} · {fmt(s.className)}
              </option>
            ))
          ) : (
            <option value="">No students in your assigned classes</option>
          )}
        </select>
        {loadErr.students && (
          <div className="hint">Could not load students: {loadErr.students} (GET /teacher/students)</div>
        )}
      </div>
      <div className="fld">
        <label>Class</label>
        <input value={selectedClass} readOnly />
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
          <div className="frm">
            {studentField}
            <div className="fld full">
              <label>Reason (C38)</label>
              <select name="reason" defaultValue="school_data_error">
                {Object.entries(REASONS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <div className="hint">Reason decides responsibility + free vs billable.</div>
            </div>
            <div className="fld full">
              <label>Evidence (C9=B)</label>
              <input type="file" name="evidence" accept=".jpg,.jpeg,.png,.webp,.pdf" />
              <div className="hint">JPG/PNG/WEBP/PDF, max 10 MB → opaque evidence_ref.</div>
            </div>
            <div className="full" style={{ display: 'flex', gap: 8 }}>
              <button className="btn pri" type="button" disabled>
                Submit reprint
              </button>
              <span className="muted" style={{ alignSelf: 'center' }}>
                Blocked — POST /reprint is the school office&apos;s route (teacher → 403
                REPRINT_NOT_PERMITTED) and it requires order_id + original_student_id + quantity.
              </span>
            </div>
          </div>
        ) : (
          <form className="frm" onSubmit={submitCorrection}>
            {studentField}
            <div className="fld">
              <label>Field to correct (D6=A)</label>
              <select name="field" defaultValue="dob">
                <option value="dob">Date of Birth</option>
                <option value="bloodGroup">Blood Group</option>
                <option value="guardian">Guardian Name</option>
                <option value="address">Address</option>
              </select>
            </div>
            <div className="fld">
              <label>Old value</label>
              <input value="—" readOnly />
              <div className="hint">On-record value is not shown to the teacher view (PRS §15.4).</div>
            </div>
            <div className="fld full">
              <label>Correct value</label>
              <input name="new_value" required placeholder="Enter corrected value" />
            </div>
            <div className="fld full">
              <label>Evidence (C9=B)</label>
              <input type="file" name="evidence" accept=".jpg,.jpeg,.png,.webp,.pdf" />
              <div className="hint">JPG/PNG/WEBP/PDF, max 10 MB → opaque evidence_ref.</div>
            </div>
            <div className="fld full">
              <label>Note</label>
              <input name="note" placeholder="Optional note" />
            </div>
            <div className="full" style={{ display: 'flex', gap: 8 }}>
              <button className="btn pri" type="submit" disabled={busy || !studentId}>
                {busy ? 'Submitting…' : 'Submit correction'}
              </button>
              <span className="muted" style={{ alignSelf: 'center' }}>
                → teacher review (C24) → sign-off Principal / Super Principal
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
