'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { FieldSpec, TemplatePayload } from '@/lib/api';
import CardPreview from '@/components/CardPreview';
import { getToken } from '@/lib/session';

/**
 * Simple template designer. Client picker + load template, live preview, and
 * direct manipulation of the design payload (background color, photo box, text
 * fields). Edits are client-side; saving calls PUT /clients/:id/template —
 * which may land with a template-version endpoint, so failures are surfaced
 * as a "save not yet wired" notice rather than an error.
 */

type Client = { id: string; school_code: string; name: string };

interface EditableDesign {
  background: string;
  photo: { x: number; y: number; w: number; h: number };
  fields: FieldSpec[];
}

export default function DesignStudioPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState('');
  const [design, setDesign] = useState<EditableDesign | null>(null);
  const [loadingClients, setLoadingClients] = useState(true);
  const [loadingTemplate, setLoadingTemplate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoadingClients(false);
      return;
    }
    api
      .listClients(token)
      .then((res) => setClients(res.data ?? []))
      .catch((e) => setError(e.message || 'Could not load clients'))
      .finally(() => setLoadingClients(false));
  }, []);

  async function loadTemplate(id: string) {
    const token = getToken();
    if (!token || !id) return;
    setLoadingTemplate(true);
    setError(null);
    setNotice(null);
    try {
      const t = await api.getTemplate(token, id);
      setDesign(editableFromPayload(t));
      setDirty(false);
    } catch (e: any) {
      // No template yet — seed a sensible default so the studio is usable.
      if (e.status === 404) {
        setDesign(defaultDesign());
        setDirty(false);
        setNotice('No template saved yet — editing a fresh default. Save to persist.');
      } else {
        setError(e.message || 'Could not load template');
      }
    } finally {
      setLoadingTemplate(false);
    }
  }

  async function save() {
    const token = getToken();
    if (!token || !clientId || !design) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.saveTemplate(token, clientId, payloadFromEditable(design));
      setDirty(false);
      setNotice(
        `Saved${res.version ? ` as version ${res.version}` : ''}. A template-version endpoint will track revisions.`,
      );
    } catch (e: any) {
      setNotice(
        'Save endpoint not wired yet (template-version endpoint forthcoming). Your edits remain in this session — preview is live.',
      );
    } finally {
      setSaving(false);
    }
  }

  function updatePhoto(key: 'x' | 'y' | 'w' | 'h', value: number) {
    setDesign((d) => (d ? { ...d, photo: { ...d.photo, [key]: value } } : d));
    setDirty(true);
  }

  function updateField(index: number, patch: Partial<FieldSpec>) {
    setDesign((d) => {
      if (!d) return d;
      const fields = d.fields.map((f, i) => (i === index ? { ...f, ...patch } : f));
      return { ...d, fields };
    });
    setDirty(true);
  }

  function addField() {
    setDesign((d) =>
      d
        ? {
            ...d,
            fields: [
              ...d.fields,
              { field: 'full_name', x: 320, y: 60, w: 360, h: 40, font_size: 32, color: '#1A237E' },
            ],
          }
        : d,
    );
    setDirty(true);
  }

  function removeField(index: number) {
    setDesign((d) => (d ? { ...d, fields: d.fields.filter((_, i) => i !== index) } : d));
    setDirty(true);
  }

  return (
    <main className="mx-auto max-w-6xl p-6">
      <h1 className="text-2xl font-semibold">Design Studio</h1>
      <p className="mt-1 text-sm text-slate-600">
        Load a client&apos;s template, tweak the design payload, and preview it live. Coordinates
        are in a fixed 1050×675 card canvas.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
          {notice}
        </p>
      )}

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="text-sm text-slate-700">Client</span>
            <select
              className="mt-1 block w-72 rounded border px-3 py-2"
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                void loadTemplate(e.target.value);
              }}
            >
              <option value="">{loadingClients ? 'Loading…' : 'Select a client…'}</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.school_code})
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() => void loadTemplate(clientId)}
            disabled={!clientId || loadingTemplate}
            className="rounded border px-4 py-2 text-sm disabled:opacity-50"
          >
            {loadingTemplate ? 'Loading…' : 'Load template'}
          </button>
          <button
            onClick={save}
            disabled={!clientId || !design || saving}
            className="rounded bg-[#1A237E] px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save design'}
          </button>
          {dirty && <span className="text-xs text-amber-600">Unsaved changes</span>}
        </div>
      </section>

      {design && (
        <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          {/* Controls */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold">Controls</h2>

            <div className="mt-4">
              <label className="block text-sm text-slate-700">
                Background color
                <input
                  type="color"
                  className="ml-2 h-8 w-12 cursor-pointer border"
                  value={design.background}
                  onChange={(e) => {
                    setDesign((d) => (d ? { ...d, background: e.target.value } : d));
                    setDirty(true);
                  }}
                />
              </label>
            </div>

            <div className="mt-4">
              <h3 className="text-sm font-semibold text-slate-700">Photo box</h3>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {(['x', 'y', 'w', 'h'] as const).map((k) => (
                  <label key={k} className="block">
                    <span className="text-xs uppercase text-slate-500">{k}</span>
                    <input
                      type="number"
                      className="mt-1 w-full rounded border px-2 py-1 text-sm"
                      value={design.photo[k]}
                      onChange={(e) => updatePhoto(k, Number(e.target.value) || 0)}
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700">Text fields</h3>
                <button
                  onClick={addField}
                  className="rounded border px-2 py-1 text-xs text-[#1A237E] hover:bg-slate-50"
                >
                  + Add field
                </button>
              </div>
              <div className="mt-2 space-y-3">
                {design.fields.length === 0 && (
                  <p className="text-sm text-slate-500">No fields. Add one to place text.</p>
                )}
                {design.fields.map((f, i) => (
                  <div key={i} className="rounded border border-slate-200 p-2">
                    <div className="flex items-center gap-2">
                      <select
                        className="flex-1 rounded border px-2 py-1 text-sm"
                        value={f.field}
                        onChange={(e) => updateField(i, { field: e.target.value })}
                      >
                        <option value="full_name">Full name</option>
                        <option value="roll_no">Roll no</option>
                        <option value="admission_no">Admission no</option>
                      </select>
                      <button
                        onClick={() => removeField(i)}
                        className="rounded border px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      {(['x', 'y'] as const).map((k) => (
                        <label key={k} className="block">
                          <span className="text-xs uppercase text-slate-500">{k}</span>
                          <input
                            type="number"
                            className="mt-1 w-full rounded border px-2 py-1 text-sm"
                            value={f[k]}
                            onChange={(e) => updateField(i, { [k]: Number(e.target.value) || 0 })}
                          />
                        </label>
                      ))}
                      {(['w', 'h'] as const).map((k) => (
                        <label key={k} className="block">
                          <span className="text-xs uppercase text-slate-500">{k}</span>
                          <input
                            type="number"
                            className="mt-1 w-full rounded border px-2 py-1 text-sm"
                            value={f[k] ?? (k === 'w' ? 240 : 32)}
                            onChange={(e) => updateField(i, { [k]: Number(e.target.value) || 0 })}
                          />
                        </label>
                      ))}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-xs uppercase text-slate-500">Font size</span>
                        <input
                          type="number"
                          className="mt-1 w-full rounded border px-2 py-1 text-sm"
                          value={f.font_size ?? 24}
                          onChange={(e) =>
                            updateField(i, { font_size: Number(e.target.value) || 24 })
                          }
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs uppercase text-slate-500">Color</span>
                        <input
                          type="color"
                          className="mt-1 h-8 w-full cursor-pointer border"
                          value={f.color ?? '#1A237E'}
                          onChange={(e) => updateField(i, { color: e.target.value })}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live preview */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold">Live preview</h2>
            <p className="mt-1 text-sm text-slate-600">
              Editing a blank student — field values render once a student is selected on the
              client workspace.
            </p>
            <div className="mt-4 flex justify-center">
              <CardPreview payload={payloadFromEditable(design)} width={560} />
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

function defaultDesign(): EditableDesign {
  return {
    background: '#ffffff',
    photo: { x: 40, y: 60, w: 220, h: 280 },
    fields: [
      { field: 'full_name', x: 320, y: 100, w: 420, h: 40, font_size: 34, color: '#1A237E' },
      { field: 'roll_no', x: 320, y: 160, w: 260, h: 30, font_size: 24, color: '#37474F' },
      { field: 'admission_no', x: 320, y: 200, w: 260, h: 30, font_size: 24, color: '#37474F' },
    ],
  };
}

function editableFromPayload(t: TemplatePayload | null): EditableDesign {
  const p = (t ?? {}) as any;
  const inner = p.design ?? p ?? {};
  const photo = inner.photo ?? {};
  return {
    background: typeof inner.background === 'string' ? inner.background : '#ffffff',
    photo: {
      x: Number(photo.x) || 0,
      y: Number(photo.y) || 0,
      w: Number(photo.w) || 220,
      h: Number(photo.h) || 280,
    },
    fields: Array.isArray(inner.fields)
      ? inner.fields.map((f: any) => ({
          field: f.field ?? f.key ?? '',
          x: Number(f.x) || 0,
          y: Number(f.y) || 0,
          w: f.w != null ? Number(f.w) : undefined,
          h: f.h != null ? Number(f.h) : undefined,
          font_size: f.font_size != null ? Number(f.font_size) : 24,
          color: typeof f.color === 'string' ? f.color : '#1A237E',
        }))
      : [],
  };
}

function payloadFromEditable(d: EditableDesign): TemplatePayload {
  return {
    background: d.background,
    photo: { x: d.photo.x, y: d.photo.y, w: d.photo.w, h: d.photo.h },
    fields: d.fields.map((f) => ({
      field: f.field,
      x: f.x,
      y: f.y,
      w: f.w,
      h: f.h,
      font_size: f.font_size,
      color: f.color,
    })),
  };
}
