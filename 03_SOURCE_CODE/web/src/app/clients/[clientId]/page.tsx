'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { CardPayload, Student, TemplatePayload } from '@/lib/api';
import CardPreview from '@/components/CardPreview';
import { getToken } from '@/lib/session';

export default function ClientWorkspacePage() {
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

  const loadStudents = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoadingStudents(false);
      return;
    }
    setLoadingStudents(true);
    api
      .listStudents(token, clientId)
      .then((res) => setStudents(res.data ?? []))
      .catch((e) => setError(e.message || 'Could not load students'))
      .finally(() => setLoadingStudents(false));
  }, [clientId]);

  useEffect(() => {
    const token = getToken();
    loadStudents();
    if (token) {
      api
        .getTemplate(token, clientId)
        .then((t) => setTemplate(t))
        .catch(() => {
          /* template may not exist yet — card preview still works off /card */
        });
    }
  }, [clientId, loadStudents]);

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
      const comma = dataUrl.indexOf(',');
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

  return (
    <main className="mx-auto max-w-6xl p-6">
      <h1 className="text-2xl font-semibold">Client Workspace</h1>
      <p className="mt-1 text-sm text-slate-600">
        Client <span className="font-mono text-[#1A237E]">{clientId}</span> — students, photos,
        template &amp; card production.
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
              className="rounded bg-[#1A237E] px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {batching ? 'Queuing…' : 'Generate all cards (batch)'}
            </button>
          </div>

          {loadingStudents ? (
            <p className="mt-4 text-sm text-slate-500">Loading students…</p>
          ) : students.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">No students enrolled yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {students.map((s) => {
                const active = s.id === selectedId;
                const uploading = uploadingId === s.id;
                return (
                  <li
                    key={s.id}
                    className={`flex items-center justify-between gap-3 py-2 ${active ? '' : ''}`}
                  >
                    <button
                      onClick={() => pickStudent(s.id)}
                      className={`flex-1 rounded px-2 py-1.5 text-left ${
                        active ? 'bg-[#1A237E] text-white' : 'hover:bg-slate-100'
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
                          : 'border-slate-300 text-slate-600 hover:border-[#1A237E] hover:text-[#1A237E]'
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
    </main>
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
