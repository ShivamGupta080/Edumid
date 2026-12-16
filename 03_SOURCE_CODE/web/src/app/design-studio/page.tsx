'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { api } from '@/lib/api';
import { payloadToDesign, designToPayload } from '@/lib/design';
import type { CardDesignState } from '@/lib/design';
import CardPreview from '@/components/CardPreview';
import { getToken } from '@/lib/session';

/**
 * ID-card template designer. Client picker + load template, a Fabric.js canvas
 * for direct manipulation of the design (background, photo box, text fields),
 * a live CardPreview, and save via PUT /clients/:id/template. The payload
 * contract (TemplatePayload) is unchanged from the previous number-input editor.
 */

const CardFabricDesigner = dynamic(
  () => import('@/components/design/CardFabricDesigner'),
  { ssr: false },
);

type Client = { id: string; school_code: string; name: string };

export default function DesignStudioPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState('');
  const [design, setDesign] = useState<CardDesignState | null>(null);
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
      setDesign(payloadToDesign(t));
      setDirty(false);
    } catch (e: any) {
      // No template yet — payloadToDesign(null) seeds a sensible default.
      if (e.status === 404) {
        setDesign(payloadToDesign(null));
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
      const res = await api.saveTemplate(token, clientId, designToPayload(design));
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

  return (
    <main className="mx-auto max-w-6xl p-6">
      <h1 className="text-2xl font-semibold">Design Studio</h1>
      <p className="mt-1 text-sm text-slate-600">
        Load a client&apos;s template, edit it on the card canvas, and save. Coordinates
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
        <section className="mt-6 space-y-6">
          <CardFabricDesigner
            design={design}
            onChange={(d) => {
              setDesign(d);
              setDirty(true);
            }}
          />

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold">Live preview</h2>
            <p className="mt-1 text-sm text-slate-600">
              Editing a blank student — field values render once a student is selected on the
              client workspace.
            </p>
            <div className="mt-4 flex justify-center">
              <CardPreview payload={designToPayload(design)} width={560} />
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
