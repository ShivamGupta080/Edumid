'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi, vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — screen 09 "Student data import" (Phase B body).
 *
 * Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html` — the route is
 * `{ id: 'import', label: 'Student data import', icon: 'upload' }` in the
 * prototype's own `SV_routes` table (:2508) and its body is the embedded
 * `SV_PROTO['Vendor-Import']` document (the shell renders it through
 * `SV_protoHost('Vendor-Import')`, :5500). Live nav number is **09**
 * (`01 Dashboard · 02 All Screens · 03 Today Board · 04 Schools · 05 School hub ·
 * 06 Project workspace · 07 Data hub · 08 Students & Photos · 09 Student data
 * import`) — the task text called it "screen 8", which is the parity-map ROW;
 * Go-to box `8` is Students & Photos. `navTo('import')` opens this screen.
 *
 * Screen contract, in prototype order (Vendor-Import body):
 *   header   back to project · "Import students" · "<school> · <code>" ·
 *            stepper 1 Upload · 2 Map columns · 3 Check · 4 Import
 *   file     file icon + name + "N rows · M columns found" + "Headers in row N"
 *            + "Saved layout"  (no saved-layout endpoint → shown as "—")
 *   match    "Match your columns" — .mp grid: Your column | Sample | ✓/? |
 *            EdumID field select ("Don't import" for an unmatched column)
 *   aside    "Row check": Ready / Duplicates / Errors tiles + progress bar,
 *            "N rows match a student already in this school" + the
 *            Update them / Skip / Flag for review segment, "Errors to fix"
 *            (row + message), "Download error file (N rows) →"
 *   note     the amber "same file" card
 *   action   "Import N students" + "Runs in the background."
 *   after    real server counts + problems by type + Review problems +
 *            Download error report
 *
 * API — every call is a real endpoint (no prototype api.js was consulted):
 *   GET  /clients                                  subVendorApi.listClients   (api.ts:407)
 *   GET  /clients/:id/students/roster-counts       subVendorApi.rosterCounts  (api.ts:413)
 *        → classes of this school INCLUDING empty ones (LEFT JOIN,
 *          data/students.service.ts:435-443) — the real class list for the
 *          "Invalid class" check
 *   GET  /clients/:id/students                     subVendorApi.listStudents  (api.ts:422)
 *   GET  /clients/:id/imports                      subVendorApi.listImports   (api.ts:434)
 *   POST /clients/:id/imports/students             vendorApi.importStudents (api.ts:274)
 *        — `subVendorApi` has no import POST, so the shared client method is
 *          `vendorApi.importStudents`: same path, same `auth(token)` bearer, the
 *          backend re-checks vendor scope + client ownership either way
 *          (data/imports.controller.ts, @RequireScope('vendor') + campus ABAC).
 *        body  { rows, mapping?, idempotency_key? }        (ImportDto, imports.service.ts:195-199)
 *        reply { data:{id,total_rows,valid_rows,error_rows,status}, errors:[{row,errors[]}] }
 *        server rules it re-checks: full_name required, dob required (D-021 login
 *        password), roll_no integer, duplicate admission_no rejected
 *        (imports.service.ts:141-159, :50-56); the class name is resolved to a
 *        class_id via `__class` (:65) and silently becomes NULL when unknown —
 *        which is exactly why "Invalid class" is caught here, before the write.
 *
 * HONEST GAPS (named on screen, never faked):
 *   · no saved-column-layout endpoint → the prototype's "Saved layout" select
 *     renders "—" and is disabled
 *   · no update-in-place import → the prototype's Update them / Skip / Flag
 *     segment is disabled with the reason (the server rejects a duplicate
 *     admission number instead of updating, imports.service.ts:55)
 *   · no row-level "fix it here" endpoint → a problem row is corrected in the
 *     school's file and re-uploaded; the screen says so
 *   · mobile / blood group / father / address are stored in `students.profile`
 *     (there is no column for them) — that is where the payload puts them
 */

/* ---------------------------------------------------------------- types */

interface Client {
  id: string;
  name: string;
  school_code: string;
}
interface RosterClass {
  class_id: string;
  class_name: string;
  student_count: string | number;
}
interface StudentRow {
  id: string;
  admission_no: string;
  full_name: string;
  roll_no?: string | number | null;
  class_id?: string | null;
}
interface ImportBatch {
  id: string;
  total_rows: number | string;
  valid_rows: number | string;
  error_rows: number | string;
  status: string;
  created_at: string;
}

/** EdumID fields a school column can be mapped to (prototype's own labels). */
type Target =
  | ''
  | 'admission_no'
  | 'full_name'
  | 'class_name'
  | 'roll_no'
  | 'dob'
  | 'blood_group'
  | 'father_name'
  | 'parent_mobile'
  | 'address'
  | 'school';

const TARGETS: { key: Exclude<Target, ''>; label: string }[] = [
  { key: 'admission_no', label: 'Admission number' },
  { key: 'full_name', label: 'Student name' },
  { key: 'class_name', label: 'Class and section' },
  { key: 'roll_no', label: 'Roll number' },
  { key: 'dob', label: 'Date of birth · DD/MM/YYYY' },
  { key: 'blood_group', label: 'Blood group' },
  { key: 'father_name', label: "Father's name" },
  { key: 'parent_mobile', label: 'Parent mobile' },
  { key: 'address', label: 'Address' },
  { key: 'school', label: 'School (name or code)' },
];

type Kind =
  | 'Missing name'
  | 'Missing class'
  | 'Invalid class'
  | 'Missing roll'
  | 'Roll not a number'
  | 'Bad mobile'
  | 'Unknown school'
  | 'Duplicate admission number'
  | 'Duplicate roll'
  | 'Duplicate student'
  | 'Missing date of birth'
  | 'Invalid date of birth';

const DUPLICATE_KINDS: Kind[] = ['Duplicate admission number', 'Duplicate roll', 'Duplicate student'];
/** Prototype/task rule: a row without a name cannot be imported at all. */
const REJECTING_KINDS: Kind[] = ['Missing name'];

type RowStatus = 'clean' | 'fix' | 'rejected';

interface Check {
  /** 1-based line in the school's own file (header included), shown to the user. */
  line: number;
  values: Record<string, string>;
  name: string;
  className: string;
  roll: string;
  admission: string;
  mobile: string;
  father: string;
  blood: string;
  address: string;
  dob: string;
  problems: { kind: Kind; detail: string }[];
  status: RowStatus;
}

interface ServerResult {
  batchId: string | null;
  sent: number;
  accepted: number;
  rejectedByServer: number;
  duplicateBatch: boolean;
  serverErrors: { line: number; message: string }[];
  at: string;
  /** The check results frozen at send time — the import's own record, so a row
   *  that is now a duplicate in the live roster does not rewrite history. */
  snapshot: { clean: number; fix: number; rejected: number; lines: number[] };
  checks: Check[];
}

/** The reply of POST /clients/:id/imports/students as the controller sends it
 *  (imports.service.ts). `api.ts` types this call loosely, so the screen narrows
 *  it here rather than trusting a made-up shape. */
interface ImportReply {
  data?: { id?: string; total_rows?: number; valid_rows?: number; error_rows?: number; status?: string };
  errors?: { row?: number; errors?: string[] }[];
  duplicate?: boolean;
  message?: string;
  code?: string;
}

/* ---------------------------------------------------------------- helpers */

const norm = (s: string) => s.trim().replace(/\s+/g, ' ');
const key = (s: string) => norm(s).toLowerCase();

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

interface CheckCounts {
  clean: number;
  fix: number;
  rejected: number;
  dups: number;
  errs: number;
  total: number;
}

/** One counter, used for the live check AND for the frozen post-import snapshot,
 *  so the aside and the table can never disagree about the same row set. */
function countChecks(list: Check[]): CheckCounts {
  const clean = list.filter((c) => c.status === 'clean').length;
  const fix = list.filter((c) => c.status === 'fix').length;
  const rejected = list.filter((c) => c.status === 'rejected').length;
  const dups = list.filter((c) => c.problems.some((p) => DUPLICATE_KINDS.includes(p.kind))).length;
  const errs = list.filter((c) => c.problems.some((p) => !DUPLICATE_KINDS.includes(p.kind))).length;
  return { clean, fix, rejected, dups, errs, total: list.length };
}

function q(v: string | number | null | undefined): string {
  return '"' + String(v ?? '').replace(/\s+/g, ' ').replace(/"/g, '""') + '"';
}

/** FNV-1a — a stable idempotency key for "this exact file, this school". */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0') + '-' + s.length;
}

function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 500);
}

/** RFC-4180-ish CSV reader: quoted fields, "" escapes, CRLF, BOM. */
function parseCsv(text: string, delim: string): string[][] {
  const s = text.replace(/^\uFEFF/, '');
  const out: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQ = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQ) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else inQ = false;
      } else field += c;
      continue;
    }
    if (c === '"') {
      inQ = true;
    } else if (c === delim) {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      out.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') {
      field += c;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    out.push(row);
  }
  return out.filter((r) => r.some((v) => String(v).trim() !== ''));
}

/** The file's own delimiter — comma unless the header line is clearly ; or tab. */
function detectDelim(text: string): string {
  const head = text.slice(0, 2000).split('\n')[0] ?? '';
  const n = (ch: string) => head.split(ch).length - 1;
  const [c, s, t] = [n(','), n(';'), n('\t')];
  if (s > c && s >= t) return ';';
  if (t > c && t > s) return '\t';
  return ',';
}

/** Auto-match a school column to an EdumID field (the prototype's "9 of 10 matched"). */
function autoTarget(raw: string): Target {
  const h = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!h) return '';
  if (/father|guardian/.test(h)) return 'father_name';
  if (/mother/.test(h)) return '';
  if (/blood/.test(h)) return 'blood_group';
  if (/mobile|phone|contact|whatsapp/.test(h)) return 'parent_mobile';
  if (/dob|birth/.test(h)) return 'dob';
  if (/address|addr/.test(h)) return 'address';
  if (/school|institute|branch/.test(h)) return 'school';
  if (/roll|srno|serial/.test(h)) return 'roll_no';
  if (/class|grade|std|standard|section/.test(h)) return 'class_name';
  if (/adm/.test(h)) return 'admission_no';
  if (/name/.test(h)) return 'full_name';
  return '';
}

/** DD/MM/YYYY, DD-MM-YY(YY), YYYY-MM-DD → DDMMYYYY (the server's own format). */
function dobKey(v: string): string | null {
  const s = v.trim();
  if (!s) return null;
  const dmy = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(s);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    let y = Number(dmy[3]);
    if (y < 100) y += 2000;
    if (d < 1 || d > 31 || m < 1 || m > 12 || y < 1900 || y > 2100) return null;
    return String(d).padStart(2, '0') + String(m).padStart(2, '0') + y;
  }
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]);
    const d = Number(iso[3]);
    if (d < 1 || d > 31 || m < 1 || m > 12 || y < 1900 || y > 2100) return null;
    return String(d).padStart(2, '0') + String(m).padStart(2, '0') + y;
  }
  return null;
}

/** 10 digits, or 12 with the 91 country code — anything else is a bad mobile. */
function mobileOk(v: string): boolean {
  const d = v.replace(/[^0-9]/g, '');
  return d.length === 10 || (d.length === 12 && d.startsWith('91'));
}

/* ------------------------------------------------------------------ view */

function Stepper({ step }: { step: 1 | 2 | 3 | 4 }) {
  const labels = ['Upload', 'Map columns', 'Check', 'Import'];
  return (
    <ol
      style={{
        listStyle: 'none',
        margin: 0,
        padding: 0,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        fontSize: 13,
        fontWeight: 600,
        flexWrap: 'wrap',
      }}
      aria-label="Import steps"
    >
      {labels.map((l, i) => {
        const n = (i + 1) as 1 | 2 | 3 | 4;
        const done = n < step;
        const cur = n === step;
        return (
          <li key={l} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: done ? 'var(--success)' : cur ? 'var(--primary)' : 'var(--on-surface-variant)' }}>
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  boxSizing: 'border-box',
                  background: done ? '#0E9F6E' : 'transparent',
                  border: done ? 'none' : `2px solid ${cur ? 'var(--primary)' : 'var(--outline-variant)'}`,
                  color: done ? '#fff' : 'inherit',
                }}
                aria-hidden="true"
              >
                {done ? <Icon name="check" size={12} /> : n}
              </span>
              {l}
            </span>
            {n < 4 && (
              <span
                style={{ width: 28, height: 2, background: done ? '#0E9F6E' : 'var(--outline-variant)' }}
                aria-hidden="true"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default function SvV2Screen08({
  onNav,
  onSheet,
  onStudents,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
  onStudents: (clientId: string) => void;
}) {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState('');
  const [classes, setClasses] = useState<RosterClass[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [batches, setBatches] = useState<ImportBatch[]>([]);

  const [loading, setLoading] = useState(true);
  const [schoolBusy, setSchoolBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [fileName, setFileName] = useState('');
  const [fileText, setFileText] = useState('');
  const [matrix, setMatrix] = useState<string[][]>([]);
  const [headerRow, setHeaderRow] = useState(1);
  const [mapping, setMapping] = useState<Record<string, Target>>({});
  const [kindFilter, setKindFilter] = useState<Kind | 'all'>('all');

  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ServerResult | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  /* ------------------------------------------------------------- reads */

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to import students.');
      setLoading(false);
      return;
    }
    let dead = false;
    (async () => {
      try {
        const res = await subVendorApi.listClients(token);
        if (dead) return;
        const list = (res.data ?? []) as Client[];
        setClients(list);
        setClientId((prev) => prev || (list[0]?.id ?? ''));
        if (!list.length) setLoading(false);
      } catch (e) {
        if (dead) return;
        setError(errText(e));
        setLoading(false);
      }
    })();
    return () => {
      dead = true;
    };
  }, []);

  const loadSchool = useCallback(async (cid: string) => {
    const token = getToken();
    if (!token || !cid) return;
    setSchoolBusy(true);
    try {
      const [rc, st, im] = await Promise.allSettled([
        subVendorApi.rosterCounts(token, cid),
        subVendorApi.listStudents(token, cid),
        subVendorApi.listImports(token, cid),
      ]);
      setClasses(rc.status === 'fulfilled' ? ((rc.value.data ?? []) as RosterClass[]) : []);
      setStudents(st.status === 'fulfilled' ? ((st.value.data ?? []) as StudentRow[]) : []);
      setBatches(im.status === 'fulfilled' ? ((im.value.data ?? []) as unknown as ImportBatch[]) : []);
      if (rc.status === 'rejected' && st.status === 'rejected') {
        setError(errText(st.reason));
      }
    } finally {
      setSchoolBusy(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!clientId) return;
    /* A different school invalidates every row check and any earlier result. */
    setResult(null);
    setKindFilter('all');
    void loadSchool(clientId);
  }, [clientId, loadSchool]);

  /* --------------------------------------------------------- file parse */

  const applyMatrix = useCallback((m: string[][], headerAt: number) => {
    const head = m[headerAt - 1] ?? [];
    const map: Record<string, Target> = {};
    const used = new Set<Target>();
    head.forEach((h) => {
      const t = autoTarget(h);
      /* Two columns for one field: the first one wins, the rest stay "Don't import". */
      if (t && !used.has(t)) {
        map[h] = t;
        used.add(t);
      } else map[h] = '';
    });
    setMapping(map);
  }, []);

  const loadFile = useCallback(
    async (file: File) => {
      setError(null);
      setResult(null);
      setNotice(null);
      const isXlsx = /\.xlsx?$/i.test(file.name);
      try {
        let m: string[][];
        if (isXlsx) {
          /* SheetJS is already a dependency (package.json) — loaded only when an
             Excel file is actually chosen, so the CSV path stays light. */
          const XLSX = await import('xlsx');
          const buf = await file.arrayBuffer();
          const wb = XLSX.read(buf, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: '' });
          m = rows.map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')) : []));
        } else {
          const text = await file.text();
          setFileText(text);
          m = parseCsv(text, detectDelim(text));
        }
        const clean = m.filter((r) => r.some((v) => String(v).trim() !== ''));
        if (!clean.length) {
          setError(`${file.name} has no rows. Nothing was read.`);
          return;
        }
        setFileName(file.name);
        setMatrix(clean);
        setHeaderRow(1);
        applyMatrix(clean, 1);
        setNotice(`${file.name} read — ${clean.length - 1} data rows, ${(clean[0] ?? []).length} columns.`);
      } catch (e) {
        setError(`Could not read ${file.name}: ${errText(e)}`);
      }
    },
    [applyMatrix],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const f = e.dataTransfer.files?.[0];
      if (f) void loadFile(f);
    },
    [loadFile],
  );

  /* ----------------------------------------------------------- the check */

  const headers = useMemo(() => (matrix[headerRow - 1] ?? []).map((h, i) => norm(h) || `Column ${i + 1}`), [matrix, headerRow]);

  const dataRows = useMemo(
    () =>
      matrix
        .map((r, i) => ({ r, i }))
        .filter(({ i }) => i >= headerRow)
        .map(({ r, i }) => {
          const values: Record<string, string> = {};
          headers.forEach((h, hi) => {
            values[h] = String(r[hi] ?? '').trim();
          });
          return { line: i + 1, values };
        }),
    [matrix, headerRow, headers],
  );

  const valueOf = useCallback(
    (values: Record<string, string>, target: Target): string => {
      for (const h of headers) {
        if (mapping[h] === target) {
          const v = (values[h] ?? '').trim();
          if (v) return v;
        }
      }
      return '';
    },
    [headers, mapping],
  );

  const school = useMemo(() => clients.find((c) => c.id === clientId) ?? null, [clients, clientId]);

  /** Real class list (roster-counts includes empty classes) + class_id → name. */
  const classNames = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => map.set(key(c.class_name), c.class_name));
    return map;
  }, [classes]);

  const classNameById = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => map.set(c.class_id, c.class_name));
    return map;
  }, [classes]);

  const existing = useMemo(() => {
    const adm = new Set<string>();
    const rolls = new Set<string>();
    const names = new Set<string>();
    students.forEach((s) => {
      if (s.admission_no) adm.add(key(s.admission_no));
      const cls = s.class_id ? key(classNameById.get(s.class_id) ?? '') : '';
      const roll = String(s.roll_no ?? '').trim();
      if (roll) rolls.add(`${cls}|${key(roll)}`);
      if (s.full_name) names.add(`${cls}|${key(s.full_name)}`);
    });
    return { adm, rolls, names };
  }, [students, classNameById]);

  const checks = useMemo<Check[]>(() => {
    if (!matrix.length) return [];
    const seenAdm = new Set<string>();
    const seenRoll = new Set<string>();
    const seenName = new Set<string>();

    return dataRows.map(({ line, values }) => {
      const problems: Check['problems'] = [];
      const name = norm(valueOf(values, 'full_name'));
      const clsRaw = norm(valueOf(values, 'class_name'));
      const rollRaw = norm(valueOf(values, 'roll_no'));
      const admRaw = norm(valueOf(values, 'admission_no'));
      const dobRaw = norm(valueOf(values, 'dob'));
      const mobile = norm(valueOf(values, 'parent_mobile'));
      const schoolCell = norm(valueOf(values, 'school'));
      const blood = norm(valueOf(values, 'blood_group'));
      const father = norm(valueOf(values, 'father_name'));
      const address = norm(valueOf(values, 'address'));

      const mapped = (t: Target) => headers.some((h) => mapping[h] === t);

      if (!name) problems.push({ kind: 'Missing name', detail: 'the Student name column is empty for this row' });

      let cls = '';
      if (!clsRaw) problems.push({ kind: 'Missing class', detail: 'the Class column is empty for this row' });
      else {
        const hit = classNames.get(key(clsRaw));
        if (!hit) problems.push({ kind: 'Invalid class', detail: `“${clsRaw}” is not a class of this school` });
        else cls = hit;
      }

      let roll = '';
      if (!rollRaw) problems.push({ kind: 'Missing roll', detail: 'the Roll column is empty for this row' });
      else if (!/^-?\d+$/.test(rollRaw)) problems.push({ kind: 'Roll not a number', detail: `“${rollRaw}” is not a whole number` });
      else roll = String(Number(rollRaw));

      if (mapped('parent_mobile') && mobile && !mobileOk(mobile)) {
        problems.push({ kind: 'Bad mobile', detail: `“${mobile}” is not a 10-digit mobile` });
      }

      if (mapped('school') && schoolCell) {
        const ok =
          key(schoolCell) === key(school?.name ?? '') || key(schoolCell) === key(school?.school_code ?? '');
        if (!ok) problems.push({ kind: 'Unknown school', detail: `“${schoolCell}” is not ${school?.name ?? 'this school'}` });
      }

      const dob = dobRaw ? dobKey(dobRaw) : null;
      if (!dobRaw) problems.push({ kind: 'Missing date of birth', detail: 'date of birth is required — it is the student’s first password' });
      else if (!dob) problems.push({ kind: 'Invalid date of birth', detail: `“${dobRaw}” is not a date (use DD/MM/YYYY)` });

      /* duplicates: in the file first, then against the school's live roster */
      if (admRaw) {
        if (seenAdm.has(key(admRaw)) || existing.adm.has(key(admRaw))) {
          problems.push({ kind: 'Duplicate admission number', detail: `“${admRaw}” already exists` });
        }
        seenAdm.add(key(admRaw));
      }
      if (cls && roll) {
        const k = `${key(cls)}|${roll}`;
        if (seenRoll.has(k)) problems.push({ kind: 'Duplicate roll', detail: `roll ${roll} appears twice in ${cls}` });
        else if (existing.rolls.has(k)) problems.push({ kind: 'Duplicate roll', detail: `roll ${roll} is already taken in ${cls}` });
        seenRoll.add(k);
      }
      if (cls && name) {
        const k = `${key(cls)}|${key(name)}`;
        if (seenName.has(k)) problems.push({ kind: 'Duplicate student', detail: `${name} appears twice in ${cls}` });
        else if (existing.names.has(k)) problems.push({ kind: 'Duplicate student', detail: `${name} already exists in ${cls}` });
        seenName.add(k);
      }

      const status: RowStatus = problems.some((p) => REJECTING_KINDS.includes(p.kind))
        ? 'rejected'
        : problems.length
          ? 'fix'
          : 'clean';

      return {
        line,
        values,
        name,
        className: cls || clsRaw,
        roll,
        admission: admRaw,
        mobile,
        father,
        blood,
        address,
        dob: dob ?? '',
        problems,
        status,
      };
    });
  }, [matrix.length, dataRows, headers, mapping, valueOf, classNames, existing, school]);

  const counts = useMemo(() => countChecks(checks), [checks]);

  /* After an import the "Problems by type" table shows the frozen record of what
     was checked and sent — the live roster now contains those rows, so a live
     re-check would call an imported row a duplicate and rewrite history. */
  const viewChecks = result ? result.checks : checks;
  /* The aside's "Row check" is part of the same record: after an import it shows
     the counts frozen at send time, never a live re-check (a live pass would call
     every just-imported row a duplicate and flip Ready to 0). */
  const viewCounts = useMemo<CheckCounts>(() => (result ? countChecks(result.checks) : counts), [result, counts]);
  const viewKinds = useMemo(() => {
    const map = new Map<Kind, number>();
    viewChecks.forEach((c) => c.problems.forEach((p) => map.set(p.kind, (map.get(p.kind) ?? 0) + 1)));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [viewChecks]);
  const viewRows = useMemo(() => {
    const list = viewChecks.filter((c) => c.problems.length);
    return kindFilter === 'all' ? list : list.filter((c) => c.problems.some((p) => p.kind === kindFilter));
  }, [viewChecks, kindFilter]);

  const step: 1 | 2 | 3 | 4 = !matrix.length ? 1 : result ? 4 : counts.total > 0 ? 3 : 2;

  /* ------------------------------------------------------------ actions */

  const sample = useCallback(() => {
    const head = ['Adm No', 'Student Name', 'Class · Sec', 'Roll', 'D.O.B', 'Blood', 'Father', 'Mobile', 'School'];
    const cls = classes[0]?.class_name ?? 'Class 1';
    const body = [
      ['', 'Sample Student A', cls, '1', '12/03/2013', 'B+', 'Rohan Sample', '9822011845', school?.name ?? ''],
      ['', 'Sample Student B', cls, '2', '07/09/2012', 'O+', 'Anil Sample', '9822011846', school?.name ?? ''],
    ];
    download('edumid-student-import-sample.csv', [head, ...body].map((r) => r.map(q).join(',')).join('\n'));
    setNotice('Sample CSV downloaded — replace the two rows with the school’s real list.');
  }, [classes, school]);

  const errorCsv = useCallback(() => {
    const serverByLine = new Map((result?.serverErrors ?? []).map((e) => [e.line, e.message]));
    const sentLines = new Set(result?.snapshot.lines ?? []);
    /* Every row that did NOT land in the roster — a row the server refused after
       it was sent is included; a row that was imported is not. */
    const rows = viewChecks.filter((c) => c.status !== 'clean' || (sentLines.has(c.line) && serverByLine.has(c.line)));
    if (!rows.length) {
      setNotice('No problem rows — nothing to download.');
      return;
    }
    const head = ['Line', ...headers, 'Problem', 'Result'];
    const body = rows.map((c) => {
      const problem = c.problems.map((p) => `${p.kind}: ${p.detail}`).join(' | ');
      const serverMsg = serverByLine.get(c.line);
      const res = serverMsg
        ? `Server rejected — ${serverMsg}`
        : sentLines.has(c.line)
          ? 'Imported'
          : c.status === 'rejected'
            ? 'Not imported — rejected'
            : 'Not imported — needs a fix';
      return [String(c.line), ...headers.map((h) => c.values[h] ?? ''), serverMsg ? `${problem}${problem ? ' | ' : ''}Server: ${serverMsg}` : problem, res];
    });
    download(`import-error-report-${(school?.school_code ?? 'school').replace(/[^\w-]/g, '')}.csv`, [head, ...body].map((r) => r.map(q).join(',')).join('\n'));
    setNotice(`Error report downloaded — ${body.length} row(s) that were not imported.`);
  }, [viewChecks, headers, result, school]);

  const runImport = useCallback(() => {
    const token = getToken();
    if (!token || !clientId) return;
    const clean = checks.filter((c) => c.status === 'clean');
    if (!clean.length) {
      setNotice('No clean rows to import — fix the problems below and re-upload the file.');
      return;
    }
    setImporting(true);
    setError(null);
    const snapshot = {
      clean: clean.length,
      fix: checks.filter((c) => c.status === 'fix').length,
      rejected: checks.filter((c) => c.status === 'rejected').length,
      lines: clean.map((c) => c.line),
    };
    const frozen = checks.slice();
    (async () => {
      try {
        const rows = clean.map((c) => {
          const profile: Record<string, string> = { dob: c.dob };
          if (c.mobile) profile.parentMobile = c.mobile;
          if (c.father) profile.father_name = c.father;
          if (c.blood) profile.blood_group = c.blood;
          if (c.address) profile.address = c.address;
          return {
            full_name: c.name,
            /* imports.service.ts:65 resolves the class from `__class` */
            __class: c.className,
            roll_no: c.roll,
            ...(c.admission ? { admission_no: c.admission } : {}),
            dob: c.dob,
            ...(c.mobile ? { parent_mobile: c.mobile } : {}),
            profile,
          };
        });
        /* Real endpoint through api.ts — `vendorApi.importStudents` posts to
           POST /clients/:clientId/imports/students (api.ts:274) and throws the
           backend's own message when the server refuses. */
        const json = (await vendorApi.importStudents(token, clientId, {
          rows,
          idempotency_key: `sv2-import-${clientId}-${hash(fileText || fileName || JSON.stringify(headers))}`,
        })) as unknown as ImportReply;

        const serverErrors = (json?.errors ?? []).map((e) => {
          const idx = typeof e.row === 'number' ? e.row : 0;
          const src = rows[idx - 1];
          const line = src ? (clean[idx - 1]?.line ?? idx) : idx;
          return { line, message: (e.errors ?? []).join('; ') || 'rejected by the server' };
        });
        setResult({
          batchId: json?.data?.id ?? null,
          sent: rows.length,
          accepted: Number(json?.data?.valid_rows ?? 0),
          rejectedByServer: Number(json?.data?.error_rows ?? 0),
          duplicateBatch: !!json?.duplicate,
          serverErrors,
          at: new Date().toLocaleString('en-IN'),
          snapshot,
          checks: frozen,
        });
        setNotice(
          json?.duplicate
            ? 'The server matched an identical earlier import (same file, same school) — it did not import anything twice.'
            : `Import finished — the server accepted ${Number(json?.data?.valid_rows ?? 0)} of ${rows.length} rows.`,
        );
        await loadSchool(clientId);
      } catch (e) {
        setError(`Import failed: ${errText(e)}`);
      } finally {
        setImporting(false);
      }
    })();
  }, [checks, clientId, fileText, fileName, headers, loadSchool]);

  const askImport = useCallback(() => {
    const clean = counts.clean;
    if (!clean) {
      setNotice('No clean rows to import — fix the problems below and re-upload the file.');
      return;
    }
    onSheet(
      `Import ${clean} student${clean === 1 ? '' : 's'}`,
      school?.name ?? 'this school',
      runImport,
      `This posts the ${clean} clean row${clean === 1 ? '' : 's'} to POST /clients/:id/imports/students for ` +
        `${school?.name ?? 'this school'}. The ${counts.fix} row(s) that need a fix and the ${counts.rejected} rejected ` +
        'row(s) are NOT sent. The server re-checks every row (name, date of birth, roll number, duplicate admission ' +
        'number) and its answer is what you see afterwards.',
      'Import sent — the counts below are the server’s own answer.',
    );
  }, [counts, onSheet, runImport, school]);

  /* ------------------------------------------------------------- render */

  const setCol = (h: string) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    const v = e.target.value as Target;
    setMapping((prev) => ({ ...prev, [h]: v }));
    setResult(null);
  };

  const mappedCount = headers.filter((h) => mapping[h]).length;
  const lastBatch = batches[0];

  const pct = (n: number) => (viewCounts.total ? (n / viewCounts.total) * 100 : 0);

  return (
    <div>
      {/* ------------------------------- header ------------------------------- */}
      <div className="page-head" style={{ alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ minWidth: 42, padding: 0 }}
            data-a11="1"
            aria-label="Back to project workspace"
            onClick={() => onNav('p-projects')}
          >
            <Icon name="chevronLeft" size={18} />
          </button>
          <div>
            <h1 style={{ margin: 0 }}>Import students</h1>
            <p style={{ margin: '4px 0 0' }}>
              {school ? (
                <>
                  {school.name} · <span className="sv-mono">{school.school_code}</span>
                </>
              ) : (
                'Pick a school to begin'
              )}
            </p>
          </div>
        </div>
        <div className="head-actions">
          <Stepper step={step} />
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 14 }} role="alert">
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {notice && !error && (
        <div className="banner info" style={{ marginTop: 14 }}>
          <Icon name="info" size={18} />
          <div className="grow">{notice}</div>
        </div>
      )}

      {/* ------------------------------- step 1 ------------------------------- */}
      <section className="card" style={{ padding: 20, marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>1 · Upload the school’s file</h2>
          <span className="chip info">CSV or Excel · one row per student</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 14, marginTop: 14 }}>
          <div className="field">
            <label htmlFor="sv2-imp-school">School</label>
            <select
              id="sv2-imp-school"
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setMatrix([]);
                setFileName('');
                setFileText('');
                setMapping({});
                setNotice(null);
              }}
            >
              {clients.length === 0 && <option value="">— no school returned by GET /clients</option>}
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.school_code}
                </option>
              ))}
            </select>
            <span className="hint">
              {schoolBusy
                ? 'Reading classes and students…'
                : `${classes.length} class(es) · ${students.length} student(s) already in this school`}
            </span>
          </div>

          <div className="field">
            <label htmlFor="sv2-imp-head">Headers in row</label>
            <select
              id="sv2-imp-head"
              value={headerRow}
              disabled={!matrix.length}
              onChange={(e) => {
                const n = Number(e.target.value);
                setHeaderRow(n);
                applyMatrix(matrix, n);
                setResult(null);
              }}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  Headers in row {n}
                </option>
              ))}
            </select>
            <span className="hint">
              {lastBatch
                ? `Last import for this school: ${new Date(lastBatch.created_at).toLocaleDateString('en-IN')} · ${lastBatch.valid_rows} of ${lastBatch.total_rows} rows`
                : 'No earlier import for this school.'}
            </span>
          </div>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
          style={{
            marginTop: 14,
            border: '1.5px dashed var(--outline-variant)',
            borderRadius: 18,
            padding: '26px 18px',
            textAlign: 'center',
            background: 'var(--surface-container-low)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8, color: 'var(--primary)' }}>
            <Icon name="upload" size={26} />
          </div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{fileName || 'Drop the school’s CSV here, or choose a file'}</div>
          <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginTop: 4 }}>
            {matrix.length
              ? `${Math.max(0, matrix.length - headerRow)} data rows · ${headers.length} columns found`
              : 'Columns: name, class, roll, mobile, date of birth, admission number, school'}
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" data-a11="1" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" size={16} /> Choose file
            </button>
            <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={sample}>
              <Icon name="download" size={16} /> Sample file
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.txt,.xlsx,.xls,text/csv"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void loadFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </section>

      {matrix.length > 0 && (
        <>
          {/* ------------------------------- step 2 ------------------------------- */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start', marginTop: 16 }}>
            <section className="card" style={{ flex: '999 1 560px', minWidth: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 18px', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <span
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 12,
                      background: 'var(--success-container)',
                      color: 'var(--success)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flex: 'none',
                    }}
                  >
                    <Icon name="fileText" size={22} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{fileName}</div>
                    <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
                      {Math.max(0, matrix.length - headerRow)} rows · headers in row {headerRow} · {headers.length} columns found
                    </div>
                  </div>
                </div>
                <span className={`chip ${mappedCount === headers.length ? 'success' : mappedCount ? 'warn' : 'danger'}`}>
                  {mappedCount} of {headers.length} matched automatically
                </span>
              </div>

              {/* Prototype's "Match your columns" title + the saved-layout select.
                  No layout endpoint exists, so the select renders disabled and says
                  so — a fake preset list would be invented data. */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '0 18px' }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>Match your columns</div>
                <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                  <span style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>Saved layout</span>
                  <select
                    disabled
                    aria-label="Saved column layout"
                    title="No saved-layout endpoint exists for schools, so nothing is offered here. Every import re-maps from the file's own headers."
                    style={{ opacity: 0.7 }}
                  >
                    <option>—</option>
                  </select>
                </label>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) 28px minmax(0,1.3fr)',
                  gap: 12,
                  alignItems: 'center',
                  padding: '10px 18px',
                  background: 'var(--surface-container-low)',
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '.08em',
                  textTransform: 'uppercase',
                  color: 'var(--on-surface-variant)',
                  borderTop: '1px solid var(--surface-container)',
                }}
              >
                <span>Your column</span>
                <span>Sample</span>
                <span />
                <span>EdumID field</span>
              </div>

              {headers.map((h) => {
                const target = mapping[h] ?? '';
                const sampleVal = dataRows.find((r) => r.values[h])?.values[h] ?? '';
                const dupTarget = target && headers.some((x) => x !== h && mapping[x] === target);
                return (
                  <div
                    key={h}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) 28px minmax(0,1.3fr)',
                      gap: 12,
                      alignItems: 'center',
                      padding: '10px 18px',
                      borderTop: '1px solid var(--surface-container)',
                      fontSize: 14,
                      background: !target ? 'var(--warn-container)' : undefined,
                    }}
                  >
                    <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{h}</span>
                    <span
                      className="sv-mono"
                      style={{ color: 'var(--on-surface-variant)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                      {sampleVal || '—'}
                    </span>
                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 13,
                        fontWeight: 800,
                        background: target ? '#0E9F6E' : '#F59E0B',
                        color: '#fff',
                      }}
                      aria-hidden="true"
                    >
                      {target ? <Icon name="check" size={11} /> : '?'}
                    </span>
                    <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <select
                        value={target}
                        onChange={setCol(h)}
                        aria-label={`EdumID field for column ${h}`}
                        style={{
                          flex: 1,
                          minHeight: 38,
                          borderRadius: 10,
                          border: '1px solid var(--outline-variant)',
                          background: 'var(--surface-container-lowest)',
                          color: target ? 'var(--on-surface)' : 'var(--on-surface-variant)',
                          padding: '0 10px',
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      >
                        <option value="">Don’t import</option>
                        {TARGETS.map((t) => (
                          <option key={t.key} value={t.key}>
                            {t.label}
                            {dupTarget && mapping[h] === t.key ? ' (also mapped above)' : ''}
                          </option>
                        ))}
                      </select>
                      {!target && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          data-a11="1"
                          onClick={() => onNav('formsettings')}
                          title="Custom fields are configured on Form settings (screen 10)"
                        >
                          + Custom field
                        </button>
                      )}
                    </span>
                  </div>
                );
              })}

              <p style={{ padding: '12px 18px 16px', margin: 0, fontSize: 13, color: 'var(--on-surface-variant)' }}>
                The admission number is optional here — when it is blank the server generates <span className="sv-mono">ADM-n</span>.
                Date of birth is required by the server: it becomes the student’s first password (D-021). Known classes:{' '}
                {classes.length ? classes.map((c) => c.class_name).join(', ') : '—'}
              </p>
            </section>

            <aside style={{ flex: '1 1 360px', maxWidth: 420, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* ---------------------------- row check ---------------------------- */}
              <section className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>Row check</div>
                  <span className="sv-mono" style={{ color: 'var(--on-surface-variant)' }}>
                    {viewCounts.total} rows
                  </span>
                </div>
                {result && (
                  <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', lineHeight: 1.5 }}>
                    Snapshot taken when the file was sent ({result.at}). These counts are the check that was
                    imported — the live roster now holds those rows, so it is not re-checked here.
                  </div>
                )}

                <div style={{ display: 'flex', height: 12, borderRadius: 99, overflow: 'hidden', gap: 2 }} aria-hidden="true">
                  <div style={{ width: `${pct(viewCounts.clean)}%`, background: '#0E9F6E' }} />
                  <div style={{ width: `${pct(viewCounts.fix)}%`, background: '#F59E0B' }} />
                  <div style={{ width: `${pct(viewCounts.rejected)}%`, background: '#DC2626' }} />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 10 }}>
                  <div style={{ padding: 12, borderRadius: 12, background: 'var(--success-container)' }}>
                    <div style={{ fontSize: 12, color: 'var(--success)' }}>Ready</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--success)' }}>{viewCounts.clean}</div>
                  </div>
                  <div style={{ padding: 12, borderRadius: 12, background: 'var(--warn-container)' }}>
                    <div style={{ fontSize: 12, color: 'var(--warn)' }}>Duplicates</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--warn)' }}>{viewCounts.dups}</div>
                  </div>
                  <div style={{ padding: 12, borderRadius: 12, background: 'var(--danger-container)' }}>
                    <div style={{ fontSize: 12, color: 'var(--danger)' }}>Errors</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--danger)' }}>{viewCounts.errs}</div>
                  </div>
                </div>

                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--on-surface-variant)' }}>
                  {viewCounts.clean} clean · {viewCounts.fix} need a fix · {viewCounts.rejected} rejected
                </div>

                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--on-surface-variant)', marginBottom: 6 }}>
                    Rows matching a student already in this school
                  </div>
                  <div style={{ display: 'flex', padding: 3, borderRadius: 11, background: 'var(--surface-container-low)', gap: 2, opacity: 0.55 }}>
                    {['Update them', 'Skip', 'Flag for review'].map((t, i) => (
                      <span
                        key={t}
                        title="No update-in-place import endpoint exists"
                        style={{
                          flex: 1,
                          textAlign: 'center',
                          padding: '7px 8px',
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 600,
                          color: 'var(--on-surface-variant)',
                          background: i === 0 ? 'var(--surface-container-lowest)' : 'transparent',
                          cursor: 'not-allowed',
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 6, lineHeight: 1.5 }}>
                    Locked: the import has no update-in-place path — a duplicate admission number is rejected
                    (<span className="sv-mono">imports.service.ts:55</span>), so those rows stay in the problem list.
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--on-surface-variant)', marginBottom: 6 }}>
                    Errors to fix
                  </div>
                  {viewRows.length === 0 ? (
                    <div style={{ fontSize: 13, color: 'var(--success)', fontWeight: 600 }}>No problems — every row is clean.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                      {viewRows.slice(0, 3).map((c) => (
                        <div key={c.line} style={{ display: 'flex', gap: 10 }}>
                          <span className="sv-mono" style={{ color: 'var(--on-surface-variant)', minWidth: 62 }}>
                            Row {c.line}
                          </span>
                          <span>
                            <strong style={{ fontWeight: 600 }}>{c.problems[0].kind}</strong>
                            {' — '}
                            {c.problems[0].detail}
                            {c.problems.length > 1 ? ` (+${c.problems.length - 1} more)` : ''}
                          </span>
                        </div>
                      ))}
                      {viewRows.length > 3 && (
                        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>…and {viewRows.length - 3} more below.</div>
                      )}
                    </div>
                  )}
                </div>

                {/* The server's own answer for a row it refused after it was sent —
                    shown as the real message, not folded into the frozen 'accepted' text. */}
                {result && result.serverErrors.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--danger)', marginBottom: 6 }}>
                      Refused by the server
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                      {result.serverErrors.slice(0, 3).map((e, i) => (
                        <div key={`${e.line}-${i}`} style={{ display: 'flex', gap: 10 }}>
                          <span className="sv-mono" style={{ color: 'var(--on-surface-variant)', minWidth: 62 }}>
                            Row {e.line}
                          </span>
                          <span style={{ color: 'var(--danger)' }}>{e.message}</span>
                        </div>
                      ))}
                      {result.serverErrors.length > 3 && (
                        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                          …and {result.serverErrors.length - 3} more in the import result below.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  data-a11="1"
                  onClick={errorCsv}
                  style={{ alignSelf: 'flex-start' }}
                >
                  <Icon name="download" size={16} /> Download error file ({viewCounts.fix + viewCounts.rejected} rows)
                </button>
              </section>

              {/* ------------------------------ note ------------------------------ */}
              <section
                className="card"
                style={{ padding: '16px 18px', display: 'flex', gap: 12, background: 'var(--warn-container)', borderColor: 'var(--warn)' }}
              >
                <Icon name="alert" size={20} />
                <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--on-surface-variant)' }}>
                  <strong style={{ color: 'var(--on-surface)' }}>
                    {lastBatch ? `Last file: ${new Date(lastBatch.created_at).toLocaleDateString('en-IN')}.` : 'No earlier import for this school.'}
                  </strong>{' '}
                  Importing the same file again cannot create copies: the request carries an idempotency key and a duplicate
                  admission number is rejected.
                </div>
              </section>

              <button
                type="button"
                className="btn btn-primary"
                data-a11="1"
                disabled={importing || !!result || !counts.clean}
                onClick={askImport}
                title={
                  result
                    ? 'This file was already sent — see step 4, or start over with “Import another file”'
                    : counts.clean
                      ? undefined
                      : 'No clean rows to import'
                }
              >
                {importing
                  ? 'Importing…'
                  : result
                    ? `Import sent — ${result.sent} row${result.sent === 1 ? '' : 's'}`
                    : `Import ${counts.clean} student${counts.clean === 1 ? '' : 's'}`}
              </button>
              <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', textAlign: 'center' }}>
                Runs in the background. You can keep working.
              </div>
            </aside>
          </div>

          {/* ------------------------------- step 3 ------------------------------- */}
          <section className="card" style={{ padding: 20, marginTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>3 · Problems by type</h2>
              <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={errorCsv}>
                <Icon name="download" size={16} /> Error report (CSV)
              </button>
            </div>
            {viewKinds.length === 0 ? (
              <p style={{ marginTop: 10 }}>No problems — all {viewChecks.length} rows pass every check.</p>
            ) : (
              <>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${kindFilter === 'all' ? 'btn-primary' : 'btn-outline'}`}
                    data-a11="1"
                    onClick={() => setKindFilter('all')}
                  >
                    All {viewRows.length}
                  </button>
                  {viewKinds.map(([k, n]) => (
                    <button
                      key={k}
                      type="button"
                      className={`btn btn-sm ${kindFilter === k ? 'btn-primary' : 'btn-outline'}`}
                      data-a11="1"
                      onClick={() => setKindFilter(k)}
                    >
                      {k} {n}
                    </button>
                  ))}
                </div>
                <div className="table-wrap" style={{ marginTop: 14, overflowX: 'auto' }}>
                  <table className="data" style={{ width: '100%' }}>
                    <thead>
                      <tr>
                        <th>Line</th>
                        <th>Name</th>
                        <th>Class</th>
                        <th>Roll</th>
                        <th>Problem</th>
                        <th>Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewRows.slice(0, 100).map((c) => {
                        const sent = result ? result.snapshot.lines.includes(c.line) : false;
                        const serverErr = result?.serverErrors.some((e) => e.line === c.line);
                        return (
                          <tr key={c.line}>
                            <td className="sv-mono">{c.line}</td>
                            <td>{c.name || '—'}</td>
                            <td>{c.className || '—'}</td>
                            <td>{c.roll || '—'}</td>
                            <td>{c.problems.map((p) => p.kind).join(' · ')}</td>
                            <td>
                              {sent && !serverErr ? (
                                <span className="chip success">Imported</span>
                              ) : sent && serverErr ? (
                                <span className="chip danger">Refused by the server</span>
                              ) : (
                                <span className={`chip ${c.status === 'rejected' ? 'danger' : 'warn'}`}>
                                  {c.status === 'rejected' ? 'Rejected' : 'Needs a fix'}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {viewRows.length > 100 && (
                  <p style={{ marginTop: 8 }}>
                    Showing the first 100 of {viewRows.length} problem rows — the CSV download has every row.
                  </p>
                )}
              </>
            )}
          </section>
        </>
      )}

      {/* ------------------------------- step 4 ------------------------------- */}
      {result && (
        <section className="card" style={{ padding: 20, marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>4 · Import result</h2>
            <span className="chip info">
              Batch {result.batchId ? result.batchId.slice(0, 8) : '—'} · {result.at}
            </span>
          </div>

          {result.duplicateBatch && (
            <div className="banner warn" style={{ marginTop: 12 }}>
              <Icon name="alert" size={18} />
              <div className="grow">
                The server recognised this exact file for this school (idempotency key) and returned the earlier batch — nothing was
                imported twice.
              </div>
            </div>
          )}

          <div className="ao-facts" style={{ marginTop: 14 }}>
            <div className="ao-fact">
              <small>Clean rows sent</small>
              <b>{result.sent}</b>
            </div>
            <div className="ao-fact">
              <small>Accepted by the server</small>
              <b>{result.accepted}</b>
            </div>
            <div className="ao-fact">
              <small>Rejected by the server</small>
              <b>{result.rejectedByServer}</b>
            </div>
            <div className="ao-fact">
              <small>Not sent — need a fix</small>
              <b>{result.snapshot.fix}</b>
            </div>
            <div className="ao-fact">
              <small>Not sent — rejected</small>
              <b>{result.snapshot.rejected}</b>
            </div>
          </div>

          {result.serverErrors.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--on-surface-variant)' }}>
                The server refused these rows
              </div>
              <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13 }}>
                {result.serverErrors.slice(0, 20).map((e, i) => (
                  <li key={`${e.line}-${i}`}>
                    Row {e.line}: {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              data-a11="1"
              onClick={() => {
                onStudents(clientId);
                setNotice(`${school?.name ?? 'The school'} opened in Students & Photos — its rows needing review come first.`);
              }}
            >
              Review problems
            </button>
            <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={errorCsv}>
              <Icon name="download" size={16} /> Download error report
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              data-a11="1"
              onClick={() => {
                setMatrix([]);
                setFileName('');
                setFileText('');
                setMapping({});
                setResult(null);
                setNotice(null);
              }}
            >
              Import another file
            </button>
          </div>
        </section>
      )}

      {loading && (
        <p style={{ marginTop: 14, fontSize: 13, color: 'var(--on-surface-variant)' }}>
          Loading schools (GET /clients)…
        </p>
      )}
    </div>
  );
}
