'use client';

/**
 * New-student screen — single entry + bulk roster import wizard. Faithful React
 * port of the prototype's `PR_ns*` module (principal_app_prototype.html, lines
 * 5719–5826 + actions 6811–6841) and `state.screen='newstudent'`. Same class
 * names as the verbatim m3_principal.css.
 *
 * INTERACTIVE LOGIC PRESERVED 1:1:
 *   - mode chips single | multi (PR-ns-mode); the bulk card shows in multi.
 *   - bulk file pick (CSV / Excel) → row parse → preview table with per-row
 *     valid / needs-attention marking → delete-a-row → clear-file → import.
 *   - the single form groups (Mandatory / Personal / Parent / Contact & ID /
 *     School Details) and its protected auto Admission No.
 *
 * DATA CONTRACT — this phase has NO backend create-student endpoint for the
 * school_admin role, so nothing is written server-side and no new student is
 * fabricated into the roster. The roster shown in Data stays the real
 * /school/students list. The bulk CSV parse + validation is real client-side
 * logic; the sample rows are explicitly labelled as a demo preview (as the
 * prototype's own snackbar does) and are never presented as enrolled students.
 */

import { useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { usePrincipal, usePrincipalData } from './principal-data';
import type { ImportMode } from './console-context';
import { Snackbar } from './studio';

/* ---------- one import row (PR_nsDemoRows shape, line 5722) ---------- */

type Row = {
  idx: number;
  adm: string;
  name: string;
  cls: string;
  father: string;
  mother: string;
  phone: string;
  err: boolean;
};

const COLS: { k: keyof Omit<Row, 'idx' | 'err'>; l: string }[] = [
  { k: 'adm', l: 'Admission No.' },
  { k: 'name', l: 'Full Name' },
  { k: 'cls', l: 'Class / Section' },
  { k: 'father', l: 'Father Name' },
  { k: 'mother', l: 'Mother Name' },
  { k: 'phone', l: 'Parent Phone' },
];

/** A row needs attention when it is missing the identity core (name or adm). */
const rowErr = (r: Omit<Row, 'idx' | 'err'>) => !r.name.trim() || !r.adm.trim();

/* ---------- tiny CSV parser (RFC-4180-ish: quoted fields + CRLF) ---------- */

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { cur.push(field); field = ''; }
    else if (c === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
    else if (c === '\r') { /* skip */ }
    else field += c;
  }
  if (field !== '' || cur.length) { cur.push(field); rows.push(cur); }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

/** Map a header row to the known columns; build Row objects from data rows. */
function rowsFromCsv(text: string): Row[] {
  const grid = parseCsv(text);
  if (!grid.length) return [];
  const header = grid[0].map((h) => h.trim().toLowerCase());
  const idxOf = (label: string) => header.findIndex((h) => h.includes(label));
  const map = {
    adm: idxOf('admission'),
    name: idxOf('name') >= 0 ? idxOf('name') : idxOf('student'),
    cls: idxOf('class'),
    father: idxOf('father'),
    mother: idxOf('mother'),
    phone: idxOf('phone'),
  };
  const dataRows = idxOf('admission') >= 0 || idxOf('name') >= 0 ? grid.slice(1) : grid;
  const at = (r: string[], i: number) => (i >= 0 && i < r.length ? r[i].trim() : '');
  return dataRows.map((r, i) => {
    const base = {
      adm: at(r, map.adm),
      name: at(r, map.name),
      cls: at(r, map.cls),
      father: at(r, map.father),
      mother: at(r, map.mother),
      phone: at(r, map.phone),
    };
    return { idx: i, ...base, err: rowErr(base) };
  });
}

/* ---------- the prototype's labelled demo preview (NOT enrolled students) ---- */

function demoRows(): Row[] {
  return [
    { adm: 'ADM 2128', name: 'Riya Nair', cls: '6A', father: 'Rajan Nair', mother: 'Sunita Nair', phone: '9876543210' },
    { adm: 'ADM 2129', name: 'Kabir Khan', cls: '6B', father: 'Imran Khan', mother: 'Farah Khan', phone: '9812345678' },
    { adm: '', name: '', cls: '6A', father: 'Arun Rao', mother: '', phone: '' },
    { adm: 'ADM 2130', name: 'Meera Iyer', cls: '7A', father: 'Suresh Iyer', mother: 'Lakshmi Iyer', phone: '9123456780' },
  ].map((r, i) => ({ idx: i, ...r, err: rowErr(r) }));
}

function Group({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  return (
    <div className="card flat PR-ns-group">
      <div className="PR-ns-gtitle">
        <span className="ns-gic"><Icon name={icon} size={16} /></span>
        {title}
      </div>
      <div style={{ padding: '8px 16px 16px' }}>{children}</div>
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label className="f-label">{label}</label>
      <div className="f-box">
        <Icon name={icon} size={16} />
        {children}
      </div>
    </div>
  );
}

export function NewStudent() {
  const data = usePrincipalData();
  const { importMode, setImportMode, setSection } = usePrincipal();
  const [rows, setRows] = useState<Row[]>([]);
  const [kind, setKind] = useState<'csv' | 'xl' | ''>('');
  const [msg, setMsg] = useState('');

  const classes = data?.classes ?? [];
  const studentCount = data?.students?.length ?? 0;
  const admAuto = `ADM ${2127 + studentCount}`; // protected Admission No. (C24), display-only

  const say = (m: string) => setMsg(m);

  const errCount = rows.filter((r) => r.err).length;
  const okCount = rows.length - errCount;

  const loadFile = (k: 'csv' | 'xl') => {
    setKind(k);
    setRows(demoRows());
    say(`Sample ${k.toUpperCase()} loaded — 4-row demo preview (not enrolled)`);
  };

  const onRealFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const parsed = rowsFromCsv(text);
      if (!parsed.length) { say('No rows found in that file'); return; }
      setRows(parsed);
      const bad = parsed.filter((r) => r.err).length;
      say(`${parsed.length} row(s) parsed${bad ? ` · ${bad} need attention` : ' · all valid'}`);
    };
    reader.readAsText(file);
  };

  const delRow = (idx: number) =>
    setRows((rs) => rs.filter((r) => r.idx !== idx).map((r, i) => ({ ...r, idx: i })));

  const clearFile = () => { setRows([]); setKind(''); };

  const importValid = () => {
    const ok = rows.filter((r) => !r.err);
    if (!ok.length) { say('No valid rows to import'); return; }
    // No create-student endpoint in this phase → the roster is not mutated and
    // nothing is fabricated. Surface the parsed result honestly instead.
    say(`${ok.length} valid row(s) ready — student creation needs a backend endpoint`);
  };

  const backToData = () => setSection('datahome');

  const modeChip = (id: ImportMode, label: string, icon: string) => (
    <button className={`ns-chip${importMode === id ? ' active' : ''}`} onClick={() => setImportMode(id)}>
      <Icon name={icon} size={16} /> {label}
    </button>
  );

  const bulkCard = (
    <div className="PR-ns-bulk">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
        <span style={{ width: 36, height: 36, borderRadius: 12, background: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="upload" size={16} />
        </span>
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontWeight: 700 }}>Bulk upload</div>
          <div className="body-small t-muted">Add many students at once</div>
        </div>
      </div>
      {!rows.length ? (
        <>
          <p className="body-small t-muted" style={{ margin: '10px 0 0' }}>
            Upload a spreadsheet to add many students at once. Columns match the admission form
            fields; a template is provided for the correct layout.
          </p>
          <div className="PR-ns-fileopts">
            <label className="PR-ns-fileopt" aria-label="Upload CSV">
              <input type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) onRealFile(f); }} />
              <span className="fo-ic"><Icon name="fileText" size={16} /></span>
              <span className="fo-lbl">CSV</span>
              <span className="fo-sub">.csv file</span>
            </label>
            <button className="PR-ns-fileopt" aria-label="Load sample" onClick={() => loadFile('csv')}>
              <span className="fo-ic"><Icon name="fileSpreadsheet" size={16} /></span>
              <span className="fo-lbl">Sample</span>
              <span className="fo-sub">demo preview</span>
            </button>
          </div>
          <button className="btn tonal sm" style={{ marginTop: 14 }} onClick={() => say('Template downloaded — students_import_template.csv (demo)')}>
            <Icon name="download" size={16} /> Download template
          </button>
        </>
      ) : (
        <>
          <div className="PR-ns-table-wrap">
            <table className="PR-ns-table">
              <thead>
                <tr>
                  {COLS.map((c) => <th key={c.k}>{c.l}</th>)}
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.idx} className={r.err ? 'err' : ''}>
                    {COLS.map((c) => <td key={c.k}>{r[c.k]}</td>)}
                    <td>
                      <button className="PR-ns-del" aria-label="Remove row" onClick={() => delRow(r.idx)}>
                        <Icon name="trash2" size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'center', marginTop: 12, flexWrap: 'wrap' }}>
            <span className="pill ok">{okCount} valid</span>
            {errCount ? <span className="pill warn">{errCount} need attention</span> : null}
            <span className="pill">{rows.length} rows</span>
          </div>
          <div className="PR-ns-foot">
            <button className="btn text" onClick={clearFile}>Clear</button>
            <button className="btn filled" onClick={importValid}>
              <Icon name="checkCheck" size={16} /> Import {okCount} student{okCount === 1 ? '' : 's'}
            </button>
          </div>
          <p className="body-small t-muted" style={{ margin: '8px 0 0', textAlign: 'center' }}>
            {kind === 'csv' && rows.length === 4 ? 'Demo preview — these sample rows are not enrolled students.' : 'Parsed from your file. No rows are written in this phase.'}
          </p>
        </>
      )}
    </div>
  );

  const singleForm = useMemo(
    () => (
      <>
        <Group title="Mandatory Details" icon="badge">
          <Field label="Admission No. (Auto · protected C24)" icon="badge">
            <input type="text" value={admAuto} readOnly style={{ opacity: 0.7 }} />
          </Field>
          <Field label="Full Name" icon="user"><input type="text" placeholder="Student full name" /></Field>
          <Field label="Class / Section" icon="school">
            <select>
              {classes.length ? classes.map((c) => <option key={c.id}>{c.name}</option>) : <option>No classes yet</option>}
            </select>
          </Field>
          <Field label="Parent Phone" icon="phone"><input type="tel" maxLength={10} inputMode="numeric" placeholder="10-digit number" /></Field>
        </Group>
        <Group title="Personal Details" icon="user">
          <div className="field">
            <label className="f-label">Gender</label>
            <div style={{ display: 'flex', gap: 16, padding: '6px 0', flexWrap: 'wrap' }}>
              {['Male', 'Female', 'Other'].map((g, i) => (
                <label key={g} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input type="radio" name="ns-gender" value={g} defaultChecked={i === 0} /> {g}
                </label>
              ))}
            </div>
          </div>
          <Field label="Date of Birth" icon="calendar"><input type="date" /></Field>
          <Field label="Blood Group" icon="info">
            <select><option>Select Blood Group</option>{['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((b) => <option key={b}>{b}</option>)}</select>
          </Field>
        </Group>
        <Group title="Parent Details" icon="users">
          <Field label="Father Name" icon="user"><input type="text" placeholder="Father full name" /></Field>
          <Field label="Mother Name" icon="user"><input type="text" placeholder="Mother full name" /></Field>
          <Field label="Mother Mobile" icon="phone"><input type="tel" maxLength={10} inputMode="numeric" placeholder="Mobile number" /></Field>
        </Group>
        <Group title="Contact & ID" icon="info">
          <Field label="Email" icon="send"><input type="email" placeholder="name@yourdomain.com" /></Field>
          <Field label="Aadhaar No." icon="badge"><input type="text" inputMode="numeric" maxLength={12} placeholder="12-digit Aadhaar" /></Field>
        </Group>
        <Group title="School Details" icon="school">
          <Field label="Session" icon="calendar"><select><option>2026-27</option><option>2027-28</option></select></Field>
          <Field label="Transport Mode" icon="route">
            <select><option>Select Transport Mode</option><option>School Bus</option><option>Van</option><option>Private</option><option>Walking</option></select>
          </Field>
          <Field label="School House" icon="flag">
            <select><option>Select House</option><option>Blue</option><option>Green</option><option>Red</option><option>Yellow</option></select>
          </Field>
        </Group>
      </>
    ),
    [admAuto, classes],
  );

  return (
    <section className="screen" data-screen="newstudent">
      <div className="content">
        <p className="body-medium t-muted" style={{ margin: '0 0 10px' }}>
          Add a student to the school record. Fields follow the Form Settings (Students tab);
          Admission No. is protected (C24).
        </p>
        <div className="PR-ns-mode">
          {modeChip('single', 'Single Student', 'user')}
          {modeChip('multi', 'Multiple Entries', 'usersRound')}
        </div>
        {importMode === 'multi' ? bulkCard : null}
        {singleForm}
        <div className="PR-ns-foot">
          <button className="btn text" onClick={backToData}>Cancel</button>
          {importMode === 'multi' ? (
            <button className="btn tonal" onClick={() => say('Add & next — student creation needs a backend endpoint')}>
              <Icon name="plus" size={16} /> Add &amp; next
            </button>
          ) : null}
          <button className="btn filled" onClick={importMode === 'multi' ? importValid : () => say('Student creation needs a backend endpoint — not written in this phase')}>
            <Icon name="checkCheck" size={16} /> {importMode === 'multi' ? 'Done' : 'Save student'}
          </button>
        </div>
        <p className="body-small t-muted" style={{ margin: '10px 0 0' }}>
          This phase has no create-student endpoint for the school_admin role, so nothing is written
          to the roster yet — the bulk CSV parse and validation run client-side and report honestly.
        </p>
      </div>
      {msg ? <Snackbar text={msg} onDone={() => setMsg('')} /> : null}
    </section>
  );
}
