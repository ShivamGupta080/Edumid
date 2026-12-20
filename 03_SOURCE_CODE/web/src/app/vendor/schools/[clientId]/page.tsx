'use client';

/**
 * Vendor Portal — per-school PROJECT WORKSPACE (Wave 1).
 * Models the Vendor-Project / Vendor-Import surfaces from the prototype:
 * roster, per-student photos, design template, card production, and bulk
 * student-data import. Every screen reads only what the backend actually
 * returns — no fabricated rows or metrics (AGENTS.md).
 *
 * Authorization is enforced server-side on every call (vendorApi re-checks
 * vendor scope + client ownership); this UI is convenience, not a gate.
 *
 * Import contract (verified against data/imports.controller.ts + imports.service.ts):
 *   POST /clients/:clientId/imports/students  body ImportDto:
 *     { rows: Record<string, unknown>[]; mapping?: Record<string,string>;
 *       idempotency_key?: string }
 *   Response: { data: { id, total_rows, valid_rows, error_rows, status },
 *               errors?: { row: number; errors: string[] }[] }
 *   GET /clients/:clientId/imports -> { data: [ import_batches rows ] }
 * The CSV/JSON file is parsed in the browser into `rows`; the backend applies
 * validation, duplicate detection and mapping.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, vendorApi } from '@/lib/api';
import type { CardPayload, Student, TemplatePayload } from '@/lib/api';
import CardPreview from '@/components/CardPreview';
import { getToken } from '@/lib/session';

interface ImportBatch {
  id: string;
  total_rows?: number | string;
  valid_rows?: number | string;
  error_rows?: number | string;
  status?: string;
  created_at?: string;
}

interface ImportResult {
  data?: ImportBatch;
  errors?: { row: number; errors: string[] }[];
}

export default function VendorSchoolWorkspacePage() {
  const params = useParams<{ clientId: string }>();
  const clientId = params.clientId;

  const [students, setStudents] = useState<Student[]>([]);
  const [template, setTemplate] = useState<TemplatePayload | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [card, setCard] = useState<CardPayload | null>(null);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [loadingCard, setLoadingCard] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [batching, setBatching] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Data import state.
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [imports, setImports] = useState<ImportBatch[]>([]);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const loadStudents = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoadingStudents(false);
      return;
    }
    setLoadingStudents(true);
    vendorApi
      .listStudents(token, clientId)
      .then((res) => setStudents(res.data ?? []))
      .catch((e) => setError(e.message || 'Could not load students'))
      .finally(() => setLoadingStudents(false));
  }, [clientId]);

  const loadImports = useCallback(() => {
    const token = getToken();
    if (!token) return;
    vendorApi
      .listImports(token, clientId)
      .then((res) => setImports((res.data ?? []) as ImportBatch[]))
      .catch(() => {
        /* prior-imports list is best-effort; never blocks the workspace */
      });
  }, [clientId]);

  useEffect(() => {
    const token = getToken();
    loadStudents();
    loadImports();
    if (token) {
      api
        .getTemplate(token, clientId)
        .then((t) => setTemplate(t))
        .catch(() => {
          /* template may not exist yet — card preview still works off /card */
        });
    }
  }, [clientId, loadStudents, loadImports]);

  const selected = students.find((s) => s.id === selectedId) ?? null;

  // Load the rendered card whenever a student is selected.
  useEffect(() => {
    const token = getToken();
    if (!selectedId || !token) {
      setCard(null);
      return;
    }
    setLoadingCard(true);
    api
      .getCard(token, clientId, selectedId)
      .then((c) => setCard(c))
      .catch((e) => setError(e.message || 'Could not load card'))
      .finally(() => setLoadingCard(false));
  }, [selectedId, clientId]);

  function pickStudent(id: string) {
    setSelectedId(id);
  }

  /** Read a file, base64-encode it, and POST it as the student photo. */
  async function uploadPhoto(student: Student, file: File) {
    const token = getToken();
    if (!token) return;
    setUploadingId(student.id);
    setError(null);
    setNotice(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const comma = dataUrl.indexOf(','); // strip the data:...;base64, prefix
      const data_base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
      await api.uploadPhoto(token, clientId, {
        student_id: student.id,
        filename: file.name,
        data_base64,
        mime: file.type || 'image/jpeg',
      });
      setNotice(`Photo uploaded for ${student.full_name}.`);
      if (selectedId === student.id) {
        const c = await api.getCard(token, clientId, student.id);
        setCard(c);
      }
    } catch (e: any) {
      setError(e.message || 'Upload failed');
    } finally {
      setUploadingId(null);
      if (fileRefs.current[student.id]) fileRefs.current[student.id]!.value = '';
    }
  }

  async function generateAll() {
    const token = getToken();
    if (!token) return;
    setBatching(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.batchCards(token, clientId);
      setNotice(`Batch job queued${res.queued ? ` for ${res.queued} students` : ''}.`);
    } catch (e: any) {
      setError(e.message || 'Batch generation failed');
    } finally {
      setBatching(false);
    }
  }

  /**
   * Parse the uploaded student-data file into a `rows` array and POST it.
   * JSON: expected to already be an array of student objects.
   * CSV: first row is the header; each subsequent row becomes an object keyed
   * by the header names. Handles quoted fields (commas/quotes/escaped quotes).
   * Column names are passed through untouched — the backend applies `mapping`.
   */
  async function runImport(file: File) {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      return;
    }
    setImporting(true);
    setError(null);
    setNotice(null);
    setImportResult(null);
    try {
      const text = await file.text();
      const rows = parseStudentFile(text, file.name);
      if (rows.length === 0) {
        throw new Error('No rows found in file. Expected a CSV with a header row or a JSON array.');
      }
      // Idempotency key lets a retried upload of the same file return the
      // prior batch instead of double-inserting.
      const idempotency_key = `vendor-web:${clientId}:${file.name}:${file.size}:${file.lastModified}`;
      const res = (await vendorApi.importStudents(token, clientId, {
        rows,
        idempotency_key,
      })) as ImportResult;
      setImportResult(res);
      const inserted = res.data?.valid_rows;
      setNotice(
        typeof inserted === 'number'
          ? `Import completed — ${inserted} of ${res.data?.total_rows ?? rows.length} rows imported.`
          : 'Import submitted.',
      );
      // Refresh roster and prior-imports so the new students/batch show up.
      loadStudents();
      loadImports();
    } catch (e: any) {
      setError(e.message || 'Import failed');
    } finally {
      setImporting(false);
      if (importFileRef.current) importFileRef.current.value = '';
    }
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <Link href="/vendor/schools" className="text-sm text-slate-600 hover:text-[var(--primary)]">
          ← Schools
        </Link>
      </div>
      <h1 className="mt-2 text-2xl font-semibold">School Workspace</h1>
      <p className="mt-1 text-sm text-slate-600">
        Client <span className="font-mono text-[#1A237E]">{clientId}</span> — students, photos,
        template, card production &amp; data import.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {notice}
        </p>
      )}

      <section className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Students */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Students</h2>
            <button
              onClick={generateAll}
              disabled={batching || students.length === 0}
              className="rounded bg-[var(--primary)] px-3 py-1.5 text-sm text-[var(--on-primary)] disabled:opacity-50"
            >
              {batching ? 'Queuing…' : 'Generate all cards (batch)'}
            </button>
          </div>

          {loadingStudents ? (
            <p className="mt-4 text-sm text-slate-500">Loading students…</p>
          ) : students.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              No students enrolled yet. Use the Data Import section below to load a roster.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {students.map((s) => {
                const active = s.id === selectedId;
                const uploading = uploadingId === s.id;
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                    <button
                      onClick={() => pickStudent(s.id)}
                      className={`flex-1 rounded px-2 py-1.5 text-left ${
                        active ? 'bg-[var(--primary)] text-[var(--on-primary)]' : 'hover:bg-slate-100'
                      }`}
                    >
                      <span className="block font-medium">{s.full_name}</span>
                      <span className={`block text-xs ${active ? 'text-white/80' : 'text-slate-500'}`}>
                        Roll {s.roll_no ?? '—'} · Adm {s.admission_no}
                      </span>
                    </button>
                    <label
                      className={`cursor-pointer rounded border px-2 py-1 text-xs ${
                        uploading
                          ? 'border-slate-300 text-slate-400'
                          : 'border-slate-300 text-slate-600 hover:border-[var(--primary)] hover:text-[var(--primary)]'
                      }`}
                    >
                      {uploading ? 'Uploading…' : 'Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        ref={(el) => {
                          fileRefs.current[s.id] = el;
                        }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void uploadPhoto(s, f);
                        }}
                      />
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Card preview */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold">Card Preview</h2>
          <p className="mt-1 text-sm text-slate-600">
            {selected
              ? `Preview for ${selected.full_name}.`
              : 'Select a student to preview their rendered ID card.'}
          </p>
          <div className="mt-4 flex justify-center">
            {!selected ? (
              <div className="flex h-60 w-full items-center justify-center rounded border border-dashed border-slate-300 text-sm text-slate-400">
                No student selected
              </div>
            ) : loadingCard ? (
              <div className="flex h-60 w-full items-center justify-center rounded border border-dashed border-slate-300 text-sm text-slate-400">
                Loading card…
              </div>
            ) : (
              <CardPreview payload={card} student={selected} width={480} />
            )}
          </div>
        </div>
      </section>

      {/* Template */}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-semibold">Template</h2>
        {template ? (
          <div className="mt-3 flex justify-center">
            <CardPreview payload={template} width={420} />
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            No design template saved for this client yet. Configure one in the Design Studio.
          </p>
        )}
      </section>

      {/* Data import (Vendor-Import) */}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-semibold">Data Import</h2>
        <p className="mt-1 text-sm text-slate-600">
          Bulk-load the student roster from a CSV (with a header row) or a JSON array. Each row
          needs at least <span className="font-mono text-xs">full_name</span> and{' '}
          <span className="font-mono text-xs">admission_no</span>;{' '}
          <span className="font-mono text-xs">roll_no</span> is optional. Columns map by header
          name on the server.
        </p>
        <div className="mt-3">
          <label
            className={`inline-block cursor-pointer rounded px-3 py-1.5 text-sm ${
              importing
                ? 'bg-slate-200 text-slate-400'
                : 'bg-[var(--primary)] text-[var(--on-primary)] hover:opacity-90'
            }`}
          >
            {importing ? 'Importing…' : 'Upload student data file'}
            <input
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="hidden"
              disabled={importing}
              ref={importFileRef}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void runImport(f);
              }}
            />
          </label>
        </div>

        {importResult?.data && (
          <div className="mt-4 rounded border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            <p className="font-medium">Last import</p>
            <p className="mt-1">
              Total rows: {importResult.data.total_rows ?? '—'} · Imported:{' '}
              {importResult.data.valid_rows ?? '—'} · Errors:{' '}
              {importResult.data.error_rows ?? '—'} · Status:{' '}
              <span className="font-mono text-xs">{importResult.data.status ?? '—'}</span>
            </p>
            {importResult.errors && importResult.errors.length > 0 && (
              <ul className="mt-2 max-h-40 list-disc overflow-y-auto pl-5 text-xs text-red-700">
                {importResult.errors.map((e) => (
                  <li key={e.row}>
                    Row {e.row}: {e.errors.join('; ')}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {imports.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-medium text-slate-700">Prior imports</p>
            <ul className="mt-2 divide-y divide-slate-100 rounded border border-slate-200">
              {imports.map((b) => (
                <li key={b.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span className="font-mono text-xs text-slate-500">{b.id}</span>
                  <span className="text-slate-600">
                    {b.valid_rows ?? 0} imported · {b.error_rows ?? 0} errors ·{' '}
                    <span className="font-mono text-xs">{b.status ?? '—'}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

/** Parse a CSV/JSON student file into the `rows` array the import API expects. */
function parseStudentFile(text: string, filename: string): Record<string, unknown>[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (/\.json$/i.test(filename) || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    return arr.filter((r): r is Record<string, unknown> => !!r && typeof r === 'object');
  }
  return parseCsv(trimmed);
}

/** Minimal RFC-4180 CSV parser: header row + quoted fields + "" escapes. */
function parseCsv(text: string): Record<string, unknown>[] {
  const rows: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  const out: Record<string, unknown>[] = [];
  for (let r = 1; r < rows.length; r++) {
    // Skip fully blank trailing lines.
    if (rows[r].every((c) => c.trim() === '')) continue;
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      obj[h] = rows[r][idx] ?? '';
    });
    out.push(obj);
  }
  return out;
}
