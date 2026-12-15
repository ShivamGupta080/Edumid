'use client';

/**
 * SHARED Bulk Upload wizard (M3) — ONE component for every role/surface.
 *
 * Owner rule (SHARED SCREEN RULE): there is exactly ONE bulk-upload screen.
 * `section` is a prop, never a per-role copy. Role + campus + vendor scope is
 * enforced SERVER-SIDE on every /bulk-import call; this UI only hides entry
 * points and pre-fills the target (campus for school-side, school for vendor).
 *
 * Flow (approved prototype "Edumid – Bulk upload prototype (1).html"):
 *   1 Upload file   — drag/drop .csv/.xlsx/.xls, blank template, idMode question
 *   2 Match columns — 3 sample values + field dropdown, auto-match by synonym,
 *                     blocks Continue until every required field is mapped
 *   3 Review & fix  — server-cleaned rows, status chips, per-row Import/Skip,
 *                     bulk "Skip all flagged", invalid-mobile choice
 *   4 Done          — counts, skipped list, "Download skipped rows", upload again
 *
 * Data contract (PROJECT_TRACKER/BULK_UPLOAD/BULK_UPLOAD_CONTRACT.md):
 *   GET  /bulk-import/fields?section=&campusId=  -> field list + synonyms
 *   POST /bulk-import/preview -> cleaned rows + status + notes (NO writes)
 *   POST /bulk-import/commit  -> one transaction per batch, idempotent
 *   GET  /bulk-import/skipped-report/:batchId -> the server's CSV
 *
 * NO FABRICATED DATA (AGENTS.md): every number shown here comes from a real
 * endpoint response. When a call fails the wizard reports the server's code.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  bulkImportApi,
  vendorApi,
  type BulkBatch,
  type BulkField,
  type BulkRowRec,
  type BulkSection,
  type BulkSkippedRow,
} from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';

/* ── per-section labels (prototype META map) ───────────────────────────────── */

const META: Record<BulkSection, { tab: string; title: string; prefix: string; idLabel: string }> = {
  student: { tab: 'Student', title: 'Add student', prefix: 'ADM-', idLabel: 'Admission number' },
  teacher: { tab: 'Teacher', title: 'Add teacher', prefix: 'T-', idLabel: 'Employee ID' },
  staff: { tab: 'Staff', title: 'Add staff', prefix: 'S-', idLabel: 'Employee ID' },
};

const STEPS = ['Upload file', 'Match columns', 'Review and fix', 'Done'];

const STATUS_TEXT: Record<BulkRowRec['status'], string> = {
  ok: 'Ready',
  fix: 'Auto-fixed',
  dup: 'Check',
  err: 'Skipped',
};

/* ── helpers ───────────────────────────────────────────────────────────────── */

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** RFC-4180-ish CSV parser (quoted fields, CRLF) — same rules as the prototype. */
function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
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
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); out.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); out.push(row); }
  return out;
}

type Parsed = { headers: string[]; rows: Record<string, string>[] };

/**
 * Parse a CSV/Excel file into header-keyed object rows.
 * Excel goes through `xlsx` (dynamic import → stays client-side, keeps it out
 * of the server bundle). Dates are rendered dd/mm/yyyy like the prototype.
 */
async function parseFile(file: File): Promise<Parsed> {
  let aoa: unknown[][];
  if (/\.csv$/i.test(file.name)) {
    aoa = parseCsv(await file.text());
  } else {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, dateNF: 'dd/mm/yyyy', defval: '' }) as unknown[][];
  }
  if (!aoa.length) return { headers: [], rows: [] };

  // De-duplicate headers so object keys stay unique (Col, Col (2), …).
  const seen = new Map<string, number>();
  const headers = (aoa[0] ?? []).map((h, i) => {
    const base = String(h ?? '').trim() || `Column ${i + 1}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base} (${n})`;
  });

  const rows = aoa
    .slice(1)
    .filter((r) => (r ?? []).some((x) => String(x ?? '').trim() !== ''))
    .map((r) => {
      const o: Record<string, string> = {};
      headers.forEach((h, i) => { o[h] = String((r ?? [])[i] ?? ''); });
      return o;
    });

  return { headers, rows };
}

/** Auto-map columns → fields: exact synonym first, then longest partial hit. */
function autoMap(headers: string[], fields: BulkField[]): Record<string, string> {
  const map: Record<string, string> = {};
  const used = new Set<string>();

  headers.forEach((h) => {
    const n = norm(h);
    const hit = fields.find((f) => !used.has(f.key) && (f.synonyms ?? []).includes(n));
    if (hit) { map[h] = hit.key; used.add(hit.key); }
  });

  headers.forEach((h) => {
    if (map[h]) return;
    const n = norm(h);
    let best: BulkField | null = null;
    let bestLen = 0;
    fields.forEach((f) => {
      if (used.has(f.key)) return;
      (f.synonyms ?? []).forEach((s) => {
        // Exact-ish: header IS the synonym, or starts with it (e.g. "mobno" ~ "mob").
        // Falls back to "contains" for longer synonyms so "studentname" still maps.
        const hit = n === s || (s.length >= 3 && n.startsWith(s)) || (s.length >= 4 && n.includes(s));
        if (hit && s.length > bestLen) { best = f; bestLen = s.length; }
      });
    });
    if (best) { map[h] = (best as BulkField).key; used.add((best as BulkField).key); }
  });

  return map;
}

function downloadCsv(text: string, filename: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const quote = (s: unknown) => '"' + String(s ?? '').replace(/"/g, '""') + '"';

/* ── public props ──────────────────────────────────────────────────────────── */

export type BulkUploadWizardProps = {
  /** The section this surface opens on. Never a per-role screen. */
  section: BulkSection;
  /** Section tabs to offer. Defaults to just `section`. Vendor surfaces pass ['student']. */
  sections?: BulkSection[];
  /** 'campus' = school-side (campusId); 'vendor' = vendor-side (clientId). */
  scope: 'campus' | 'vendor';
  /** Vendor scope: the target school. Omit to let the wizard pick from /clients. */
  clientId?: string;
  /** Campus scope: campus selector options (platform roles). Omit = locked. */
  campuses?: { id: string; name: string }[];
  campusId?: string;
  onCampusChange?: (id: string) => void;
  /** Shown instead of a selector when the campus is locked (Principal, vendor). */
  lockedLabel?: string;
  /** Return to the single-add form. */
  onClose?: () => void;
};

/* ── the component ─────────────────────────────────────────────────────────── */

export default function BulkUploadWizard({
  section,
  sections,
  scope,
  clientId: clientIdProp,
  campuses,
  campusId: campusIdProp,
  onCampusChange,
  lockedLabel,
  onClose,
}: BulkUploadWizardProps) {
  const tabs = useMemo(() => (sections && sections.length ? sections : [section]), [sections, section]);

  const [active, setActive] = useState<BulkSection>(section);
  const [step, setStep] = useState(1);

  const [fields, setFields] = useState<BulkField[]>([]);
  const [fieldsErr, setFieldsErr] = useState<string | null>(null);
  const [loadingFields, setLoadingFields] = useState(true);

  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [idMode, setIdMode] = useState<'auto' | 'file'>('auto');
  const [mobileMode, setMobileMode] = useState<'blank' | 'skip'>('blank');

  const [records, setRecords] = useState<BulkRowRec[]>([]);
  const [decisions, setDecisions] = useState<Record<number, 'import' | 'skip'>>({});
  const [filter, setFilter] = useState<'all' | BulkRowRec['status']>('all');

  const [batch, setBatch] = useState<BulkBatch | null>(null);
  const [skipped, setSkipped] = useState<BulkSkippedRow[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pickedClient, setPickedClient] = useState<string>(clientIdProp ?? '');
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const idemKey = useRef<string>('');

  const meta = META[active];
  /** School-side roles may omit the campus: the server resolves it from the token. */
  const needsTarget = scope === 'vendor';
  const target = scope === 'vendor' ? pickedClient : campusIdProp ?? '';

  const token = () => {
    const t = getToken();
    if (!t) setError('Not signed in.');
    return t;
  };

  /* Vendor surfaces without a fixed school: list the vendor's own clients. */
  useEffect(() => {
    if (scope !== 'vendor' || clientIdProp) return;
    const t = getToken();
    if (!t) return;
    vendorApi
      .listClients(t)
      .then((res) => {
        const list = (res.data ?? []).map((c) => ({ id: c.id, name: c.name }));
        setClients(list);
        setPickedClient((p) => p || list[0]?.id || '');
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load schools'));
  }, [scope, clientIdProp]);

  /* Fields (labels + required flags + synonyms) come from the server. */
  const loadFields = useCallback(async (sec: BulkSection, targetId: string) => {
    const t = getToken();
    if (!t) { setFieldsErr('Not signed in.'); setLoadingFields(false); return; }
    if (needsTarget && !targetId) { setFields([]); setLoadingFields(false); return; }
    setLoadingFields(true);
    setFieldsErr(null);
    try {
      const res = await bulkImportApi.fields(t, sec, targetId || undefined);
      setFields(res.data ?? []);
    } catch (e: any) {
      setFields([]);
      setFieldsErr(e?.code ? `${e.code}: ${e.message}` : e?.message || 'Could not load fields');
    } finally {
      setLoadingFields(false);
    }
  }, [needsTarget]);

  useEffect(() => { loadFields(active, target); }, [active, target, loadFields]);

  /* Reset to step 1 when the section tab changes. */
  useEffect(() => {
    setStep(1); setRecords([]); setDecisions({}); setBatch(null); setSkipped([]);
    setHeaders([]); setRows([]); setMapping({}); setFileName(''); setFilter('all'); setError(null);
  }, [active]);

  /* ── step 1: file ─────────────────────────────────────────────────────── */

  const onFile = async (file: File) => {
    if (!file) return;
    setError(null);
    try {
      const parsed = await parseFile(file);
      if (!parsed.rows.length) { setError('No data rows found in that file.'); return; }
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRows(parsed.rows);
      setMapping(autoMap(parsed.headers, fields));
      setDecisions({});
      setFilter('all');
      idemKey.current = crypto.randomUUID();
      setStep(2);
    } catch (e: any) {
      setError(e?.message || 'Could not read that file.');
    }
  };

  const downloadTemplate = () => {
    const header = fields.map((f) => f.label).join(',');
    downloadCsv(header + '\n', `${active}-template.csv`);
  };

  /* ── step 2: mapping ──────────────────────────────────────────────────── */

  const requiredUnmapped = useMemo(() => {
    const mapped = new Set(Object.values(mapping));
    return fields.filter((f) => f.required && !mapped.has(f.key));
  }, [fields, mapping]);

  /** The id column only participates in "use the numbers in my file" mode. */
  const effectiveMapping = useMemo(() => {
    if (idMode === 'file') return mapping;
    const out: Record<string, string> = {};
    Object.entries(mapping).forEach(([h, k]) => { if (k !== 'id') out[h] = k; });
    return out;
  }, [mapping, idMode]);

  const setColumn = (header: string, fieldKey: string) => {
    setMapping((prev) => {
      const next: Record<string, string> = {};
      Object.entries(prev).forEach(([h, k]) => {
        if (h === header) return;
        if (fieldKey && k === fieldKey) return; // one field → one column
        next[h] = k;
      });
      if (fieldKey) next[header] = fieldKey;
      return next;
    });
  };

  /* ── step 3: preview ──────────────────────────────────────────────────── */

  const runPreview = useCallback(async () => {
    const t = token();
    if (!t || (needsTarget && !target)) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const body = {
        section: active,
        ...(scope === 'vendor' ? { clientId: target } : target ? { campusId: target } : {}),
        rows,
        mapping: effectiveMapping,
        options: { idMode, mobileMode },
      };
      const res = await bulkImportApi.preview(t, body);
      setRecords(res.data?.rows ?? []);
      setDecisions({});
    } catch (e: any) {
      setRecords([]);
      setError(e?.code ? `${e.code}: ${e.message}` : e?.message || 'Preview failed');
    } finally {
      setBusy(false);
    }
  }, [active, target, scope, needsTarget, rows, effectiveMapping, idMode, mobileMode]);

  const goReview = () => { setStep(3); void runPreview(); };

  const actOf = (r: BulkRowRec): 'import' | 'skip' =>
    r.status === 'err' ? 'skip' : decisions[r.i] ?? (r.status === 'dup' ? 'skip' : 'import');

  const counts = useMemo(() => {
    const c = { ok: 0, fix: 0, dup: 0, err: 0 };
    records.forEach((r) => { c[r.status] += 1; });
    return c;
  }, [records]);

  const importCount = useMemo(() => records.filter((r) => actOf(r) === 'import').length, [records, decisions]);

  const shown = useMemo(
    () => records.filter((r) => filter === 'all' || r.status === filter),
    [records, filter],
  );

  const columns = useMemo(
    () => fields.filter((f) => f.key !== 'id' ? Object.values(mapping).includes(f.key) : idMode === 'file' || Object.values(mapping).includes(f.key)),
    [fields, mapping, idMode],
  );

  const skipAllFlagged = () => {
    setDecisions((prev) => {
      const next = { ...prev };
      records.forEach((r) => { if (r.status === 'dup' || r.status === 'err') next[r.i] = 'skip'; });
      return next;
    });
  };

  /* ── step 3 → 4: commit ───────────────────────────────────────────────── */

  const doCommit = async () => {
    const t = token();
    if (!t || (needsTarget && !target)) return;
    setBusy(true); setError(null);
    try {
      const body = {
        section: active,
        ...(scope === 'vendor' ? { clientId: target } : target ? { campusId: target } : {}),
        rows,
        mapping: effectiveMapping,
        options: { idMode, mobileMode },
        decisions,
        idempotencyKey: idemKey.current || (idemKey.current = crypto.randomUUID()),
      };
      const res = await bulkImportApi.commit(t, body);
      setBatch(res.data);
      setSkipped(res.skipped ?? []);
      setStep(4);
    } catch (e: any) {
      setError(e?.code ? `${e.code}: ${e.message}` : e?.message || 'Import failed');
    } finally {
      setBusy(false);
    }
  };

  const downloadSkipped = async () => {
    const t = token();
    if (!t || !batch?.id) return;
    try {
      const csv = await bulkImportApi.skippedReport(t, batch.id);
      downloadCsv(csv, `skipped-rows-${batch.id.slice(0, 8)}.csv`);
    } catch (e: any) {
      // Fall back to the rows already in memory rather than failing silently.
      const head = ['Row', ...headers, 'Reason'].map(quote).join(',');
      const lines = skipped.map((s) =>
        [s.row, ...(rows[(s.row ?? 2) - 2] ? Object.values(rows[(s.row ?? 2) - 2]) : []), s.reason || 'Skipped']
          .map(quote)
          .join(','),
      );
      downloadCsv([head, ...lines].join('\n'), 'skipped-rows.csv');
      setNotice(`Server report unavailable (${e?.message ?? 'error'}) — exported the rows shown here.`);
    }
  };

  const restart = () => {
    setStep(1); setRecords([]); setDecisions({}); setBatch(null); setSkipped([]);
    setHeaders([]); setRows([]); setMapping({}); setFileName(''); setFilter('all');
    setError(null); setNotice(null); idemKey.current = '';
  };

  /* ── render ───────────────────────────────────────────────────────────── */

  const chip = (key: 'all' | BulkRowRec['status'], label: string, count: number) => (
    <button
      key={key}
      onClick={() => setFilter(key)}
      className={`rounded-xl border px-4 py-2 text-left transition ${
        filter === key
          ? 'border-primary bg-primary-container text-on-primary-container'
          : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container'
      }`}
    >
      <span className="block text-xl font-semibold tabular-nums">{count}</span>
      <span className="text-xs">{label}</span>
    </button>
  );

  return (
    <section className="mx-auto w-full max-w-5xl text-on-surface">
      {/* header: title + section tabs + campus/target pill */}
      <header className="mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">
            {meta.title} — bulk upload
          </h1>
          {onClose ? (
            <button
              onClick={onClose}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-3 py-1.5 text-sm hover:bg-surface-container"
            >
              <Icon name="x" size={16} /> Close
            </button>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-on-surface-variant">
          Add many records at once from a CSV or Excel file.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {tabs.length > 1 ? (
            <nav className="flex gap-1 border-b border-outline-variant">
              {tabs.map((t) => (
                <button
                  key={t}
                  onClick={() => setActive(t)}
                  className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${
                    active === t
                      ? 'border-primary text-primary'
                      : 'border-transparent text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {META[t].tab}
                </button>
              ))}
            </nav>
          ) : null}

          {scope === 'vendor' ? (
            clients.length && !clientIdProp ? (
              <label className="ml-auto flex items-center gap-2 text-sm text-on-surface-variant">
                School
                <select
                  value={pickedClient}
                  onChange={(e) => setPickedClient(e.target.value)}
                  className="rounded-lg border border-outline-variant bg-surface px-3 py-1.5 text-sm text-on-surface"
                >
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
            ) : null
          ) : campuses && campuses.length && onCampusChange ? (
            <label className="ml-auto flex items-center gap-2 text-sm text-on-surface-variant">
              Campus
              <select
                value={campusIdProp ?? ''}
                onChange={(e) => onCampusChange(e.target.value)}
                className="rounded-lg border border-outline-variant bg-surface px-3 py-1.5 text-sm text-on-surface"
              >
                {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          ) : lockedLabel ? (
            <span className="ml-auto rounded-full bg-primary-container px-3 py-1 text-sm font-semibold text-on-primary-container">
              {lockedLabel}
            </span>
          ) : null}
        </div>
      </header>

      {/* step indicator */}
      <ol className="mb-4 flex flex-wrap gap-2">
        {STEPS.map((s, i) => {
          const n = i + 1;
          const state = step === n ? 'on' : step > n ? 'done' : 'off';
          return (
            <li
              key={s}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${
                state === 'on'
                  ? 'border-primary text-on-surface'
                  : state === 'done'
                    ? 'border-primary text-on-surface'
                    : 'border-outline-variant text-on-surface-variant'
              }`}
            >
              <span
                className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${
                  state === 'off' ? 'bg-outline-variant text-on-surface' : 'bg-primary text-on-primary'
                }`}
              >
                {state === 'done' ? <Icon name="check" size={12} /> : n}
              </span>
              <span>{s}</span>
            </li>
          );
        })}
      </ol>

      {error ? (
        <p className="mb-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
          {notice}
        </p>
      ) : null}
      {fieldsErr ? (
        <p className="mb-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          Field list unavailable — {fieldsErr}
        </p>
      ) : null}

      {/* ── STEP 1 — upload ─────────────────────────────────────────────── */}
      {step === 1 ? (
        <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <div className="rounded-2xl border border-outline-variant bg-surface p-5">
            <label
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); void onFile(e.dataTransfer.files[0]); }}
              className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-9 text-center transition ${
                dragging ? 'border-primary bg-primary-container' : 'border-outline-variant hover:border-primary hover:bg-surface-container'
              }`}
            >
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }}
              />
              <Icon name="upload" size={28} />
              <b className="mt-1">Drop your CSV or Excel file here</b>
              <span className="text-sm text-on-surface-variant">or click to choose · .csv .xlsx .xls</span>
            </label>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={downloadTemplate}
                disabled={!fields.length}
                className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-4 py-2 text-sm font-medium hover:bg-surface-container disabled:opacity-45"
              >
                <Icon name="download" size={16} /> Download blank template
              </button>
            </div>

            <h3 className="mt-5 text-sm font-semibold">{meta.idLabel}</h3>
            <p className="text-sm text-on-surface-variant">Does your file already have {meta.idLabel.toLowerCase()}s?</p>

            <label className={`mt-2 flex cursor-pointer gap-3 rounded-xl border p-3 ${idMode === 'auto' ? 'border-primary bg-primary-container' : 'border-outline-variant'}`}>
              <input type="radio" name="idMode" checked={idMode === 'auto'} onChange={() => setIdMode('auto')} className="mt-1" />
              <span>
                <b>No, generate automatically</b>
                <span className="block text-sm text-on-surface-variant">
                  New numbers are created when you import (the file&apos;s number column is ignored).
                </span>
              </span>
            </label>
            <label className={`mt-2 flex cursor-pointer gap-3 rounded-xl border p-3 ${idMode === 'file' ? 'border-primary bg-primary-container' : 'border-outline-variant'}`}>
              <input type="radio" name="idMode" checked={idMode === 'file'} onChange={() => setIdMode('file')} className="mt-1" />
              <span>
                <b>Yes, use the numbers in my file</b>
                <span className="block text-sm text-on-surface-variant">
                  Repeated numbers are held back so you can decide what to do.
                </span>
              </span>
            </label>
          </div>

          <div className="rounded-2xl border border-outline-variant bg-surface p-5">
            <b className="text-sm">What happens to your data</b>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-on-surface-variant">
              <li><b className="text-on-surface">Full name</b> becomes CAPITAL LETTERS</li>
              <li><b className="text-on-surface">Other text</b> (father, mother, subject…) becomes Proper Case</li>
              <li><b className="text-on-surface">Date of birth</b> is saved as dd/mm/yyyy</li>
              <li><b className="text-on-surface">Mobile</b> must be 10 digits — others are left blank or skipped, your choice</li>
              {active === 'student' ? <li><b className="text-on-surface">Class and section</b> are checked for the same student twice</li> : null}
              <li>Possible duplicates in your file or in the school are held for your decision</li>
            </ul>
            {loadingFields ? <p className="mt-3 text-xs text-on-surface-variant">Loading fields…</p> : null}
          </div>
        </div>
      ) : null}

      {/* ── STEP 2 — match columns ──────────────────────────────────────── */}
      {step === 2 ? (
        <div className="rounded-2xl border border-outline-variant bg-surface p-5">
          <div className="flex flex-wrap items-center gap-2">
            <div>
              <b>{fileName}</b>
              <div className="text-sm text-on-surface-variant">{rows.length} rows · {headers.length} columns</div>
            </div>
            <span className="ml-auto text-sm text-on-surface-variant">
              Matched {Object.keys(effectiveMapping).length} of {headers.length} columns
            </span>
          </div>

          <div className="mt-3 overflow-x-auto rounded-xl border border-outline-variant">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-container text-left">
                  <th className="px-3 py-2 font-semibold">Column in your file</th>
                  <th className="px-3 py-2 font-semibold">Example values</th>
                  <th className="px-3 py-2 font-semibold">Edumid field</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {headers.map((h) => {
                  const key = mapping[h] ?? '';
                  const isId = key === 'id';
                  const ignoredByIdMode = isId && idMode === 'auto';
                  return (
                    <tr key={h} className="border-t border-outline-variant">
                      <td className="px-3 py-2 font-medium">{h}</td>
                      <td className="px-3 py-2 text-on-surface-variant">
                        {rows.slice(0, 3).map((r) => r[h] || '–').join(' · ')}
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={key}
                          onChange={(e) => setColumn(h, e.target.value)}
                          className="rounded-lg border border-outline-variant bg-surface px-2 py-1.5 text-sm"
                        >
                          <option value="">Don&apos;t import</option>
                          {fields.map((f) => (
                            <option key={f.key} value={f.key}>
                              {f.label}{f.required ? ' *' : ''}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        {ignoredByIdMode ? (
                          <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">Ignored</span>
                        ) : key ? (
                          <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">Matched</span>
                        ) : (
                          <span className="rounded-full bg-outline-variant px-2 py-0.5 text-xs font-semibold text-on-surface-variant">Ignored</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {requiredUnmapped.length ? (
            <p className="mt-3 text-sm text-danger">
              Match these required fields to continue: {requiredUnmapped.map((f) => f.label).join(', ')}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button onClick={() => setStep(1)} className="rounded-full border border-outline-variant px-4 py-2 text-sm font-medium hover:bg-surface-container">
              Back
            </button>
            <span className="ml-auto" />
            <button
              onClick={goReview}
              disabled={!!requiredUnmapped.length || (needsTarget && !target) || busy}
              className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary disabled:opacity-45"
            >
              {busy ? 'Checking…' : 'Check my data'}
            </button>
          </div>
        </div>
      ) : null}

      {/* ── STEP 3 — review & fix ───────────────────────────────────────── */}
      {step === 3 ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {chip('all', 'All rows', records.length)}
            {chip('ok', 'Ready', counts.ok)}
            {chip('fix', 'Auto-fixed', counts.fix)}
            {chip('dup', 'Need your decision', counts.dup)}
            {chip('err', 'Will be skipped', counts.err)}
          </div>

          <div className="rounded-2xl border border-outline-variant bg-surface p-4">
            <div className="flex flex-wrap items-center gap-4">
              <b className="text-sm">Invalid mobile numbers</b>
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" name="mm" checked={mobileMode === 'blank'} onChange={() => { setMobileMode('blank'); }} />
                Leave mobile blank, import the row
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" name="mm" checked={mobileMode === 'skip'} onChange={() => { setMobileMode('skip'); }} />
                Skip the whole row
              </label>
              <span className="ml-auto" />
              <button
                onClick={() => void runPreview()}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-3 py-1.5 text-sm hover:bg-surface-container disabled:opacity-45"
              >
                <Icon name="refresh" size={14} /> Re-check
              </button>
              {counts.dup ? (
                <button onClick={skipAllFlagged} className="rounded-full border border-outline-variant px-3 py-1.5 text-sm hover:bg-surface-container">
                  Skip all flagged
                </button>
              ) : null}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-outline-variant">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-container text-left">
                  <th className="px-3 py-2 font-semibold">Row</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  {columns.map((f) => <th key={f.key} className="px-3 py-2 font-semibold whitespace-nowrap">{f.label}</th>)}
                  <th className="px-3 py-2 font-semibold">What we found</th>
                  <th className="px-3 py-2 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const act = actOf(r);
                  const showAuto = (r.status === 'ok' || r.status === 'fix') && act === 'import' && (idMode === 'auto' || r.idDup);
                  return (
                    <tr
                      key={r.i}
                      className={`border-t border-outline-variant align-top ${
                        r.status === 'dup' ? 'border-l-[3px] border-l-warning' : r.status === 'err' ? 'border-l-[3px] border-l-danger opacity-80' : ''
                      }`}
                    >
                      <td className="px-3 py-2 tabular-nums">{r.row}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            r.status === 'ok' ? 'bg-success/15 text-success'
                              : r.status === 'fix' ? 'bg-primary/15 text-primary'
                                : r.status === 'dup' ? 'bg-warning/15 text-warning'
                                  : 'bg-danger/15 text-danger'
                          }`}
                        >
                          {STATUS_TEXT[r.status]}
                        </span>
                      </td>
                      {columns.map((f) => {
                        const val = r.cleaned?.[f.key] ?? '';
                        const orig = r.raw?.[f.key] ?? '';
                        const auto = f.key === 'id' && showAuto;
                        return (
                          <td key={f.key} className="px-3 py-2">
                            {auto ? (
                              <span className="text-on-surface-variant">Auto: {meta.prefix}…</span>
                            ) : val ? (
                              <span>{val}</span>
                            ) : (
                              <span className="text-on-surface-variant">blank</span>
                            )}
                            {!auto && orig && orig !== val ? (
                              <span className="block text-xs text-on-surface-variant line-through">{orig}</span>
                            ) : null}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2">
                        {r.notes?.length ? (
                          r.notes.map((n, idx) => (
                            <div
                              key={idx}
                              className={`text-xs ${
                                n[0] === 'err' ? 'text-danger' : n[0] === 'dup' ? 'text-warning' : 'text-primary'
                              }`}
                            >
                              {n[1]}
                            </div>
                          ))
                        ) : (
                          <span className="text-on-surface-variant">–</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {r.status === 'err' ? (
                          <span className="text-on-surface-variant">Skip</span>
                        ) : (
                          <select
                            value={act}
                            onChange={(e) =>
                              setDecisions((prev) => ({ ...prev, [r.i]: e.target.value as 'import' | 'skip' }))
                            }
                            className="rounded-lg border border-outline-variant bg-surface px-2 py-1 text-sm"
                          >
                            <option value="import">{r.status === 'dup' ? 'Import anyway' : 'Import'}</option>
                            <option value="skip">Skip row</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!shown.length ? (
                  <tr>
                    <td colSpan={4 + columns.length} className="px-3 py-6 text-center text-on-surface-variant">
                      No rows in this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-outline-variant bg-surface p-3">
            <button onClick={() => setStep(2)} className="rounded-full border border-outline-variant px-4 py-2 text-sm font-medium hover:bg-surface-container">
              Back
            </button>
            <span className="ml-auto text-sm text-on-surface-variant">{importCount} of {records.length} rows will be imported</span>
            <button
              onClick={() => void doCommit()}
              disabled={!importCount || busy || (needsTarget && !target)}
              className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary disabled:opacity-45"
            >
              {busy ? 'Importing…' : `Import ${importCount} ${meta.tab.toLowerCase()}${importCount === 1 ? '' : 's'}`}
            </button>
          </div>
        </div>
      ) : null}

      {/* ── STEP 4 — done ───────────────────────────────────────────────── */}
      {step === 4 ? (
        <div className="rounded-2xl border border-outline-variant bg-surface p-5">
          <h2 className="text-xl font-semibold">
            {batch?.imported_rows ?? 0} {meta.tab.toLowerCase()}{(batch?.imported_rows ?? 0) === 1 ? '' : 's'} imported
          </h2>
          <p className="mt-1 text-sm text-on-surface-variant">
            {batch?.auto_fixed ? `${batch.auto_fixed} got new ${meta.idLabel.toLowerCase()}s. ` : ''}
            {skipped.length ? `${skipped.length} row${skipped.length === 1 ? '' : 's'} were skipped.` : 'Nothing was skipped.'}
          </p>

          {skipped.length ? (
            <div className="mt-4 overflow-x-auto rounded-xl border border-outline-variant">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-container text-left">
                    <th className="px-3 py-2 font-semibold">Row</th>
                    <th className="px-3 py-2 font-semibold">Name in file</th>
                    <th className="px-3 py-2 font-semibold">Why it was skipped</th>
                  </tr>
                </thead>
                <tbody>
                  {skipped.map((s, i) => (
                    <tr key={i} className="border-t border-outline-variant">
                      <td className="px-3 py-2 tabular-nums">{s.row}</td>
                      <td className="px-3 py-2">{s.name || '–'}</td>
                      <td className="px-3 py-2">{s.reason || 'You chose to skip this row'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {skipped.length ? (
              <button onClick={() => void downloadSkipped()} className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-4 py-2 text-sm font-medium hover:bg-surface-container">
                <Icon name="download" size={16} /> Download skipped rows
              </button>
            ) : null}
            <button onClick={restart} className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary">
              Upload another file
            </button>
            {onClose ? (
              <button onClick={onClose} className="rounded-full border border-outline-variant px-4 py-2 text-sm font-medium hover:bg-surface-container">
                Back to {scope === 'vendor' ? 'school' : 'roster'}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
