'use client';

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi, svFinanceApi, type SvDesign, type SvTemplateRow } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **11 Templates** (prototype nav 12).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'templates', label: 'Templates', icon: 'layers' }` (:2511) ·
 *   body = the embedded `SV_PROTO["Vendor-Templates"]` document, mounted by
 *   `SV_screens.templates` (:5503). Block for block:
 *     head    h1 "Templates" + "Your card layouts and their versions. Approved
 *             versions never change; any edit makes a new version (BR-073)."
 *             · actions right: "Open designer" (b2) · "New template" (b1, + icon)
 *     left    card "Template library" — table
 *             Template (name + "Vertical · photo, QR, blood group")
 *             | Latest (v3 / "v3 draft") | Approved versions (v1, v2, v3)
 *             | Used by | Status chip (Approved ok / Draft warn)
 *     right   card "<school> · groups" — class-group rows with a student count
 *             and the template chip · row "Assigned for the school to choose"
 *             · button "Assign templates"
 *             card "Versions" — the BR-073 note (a material change makes a new
 *             version, regenerates proofs and needs a fresh approval, 14.5)
 *
 * API — every call is the real controller route (grep of api.ts → backend
 * `src/modules/photos/templates.controller.ts`), never the prototype's mock:
 *   GET    /clients/:clientId/templates                subVendorApi.clientTemplates (api.ts:496)
 *   POST   /clients/:clientId/templates                subVendorApi.assignTemplate  (api.ts:509)
 *          `{ template_id }` = assign a library layout (school gets its own v1
 *          draft copy, templates.service.ts assignExistingTemplate :52) or
 *          `{ name, design_json }` = a brand-new layout for this school (:33)
 *   PATCH  /clients/:clientId/templates/:templateId    subVendorApi.updateTemplate  (api.ts:531)
 *          rename / product kind — a design edit opens a NEW draft version (BR-073)
 *   DELETE /clients/:clientId/templates/:templateId    subVendorApi.deleteTemplate  (api.ts:549)
 *          409 TEMPLATE_IN_USE while a project design instance uses it
 *   GET    /clients                                    subVendorApi.listClients     (api.ts:431) — school picker
 *   GET    /clients/:clientId/students/roster-counts   subVendorApi.rosterCounts    (api.ts:437) — class groups
 *   GET    /api/designs  (real path /api/v1/api/designs, double prefix)
 *          svFinanceApi.designs (api.ts:1889) — the library an existing template
 *          is assigned FROM; `design.list` is granted to vendor_admin (0029/0059)
 *
 * HONEST GAPS (named on screen, never faked):
 *   · `orientation` / `fields_count` come out of the latest `design_json` and are
 *     `null` until a design stores them → the sub-line renders `—` (the
 *     prototype's "Vertical · photo, QR, blood group" is design meta this tenant
 *     has not stored).
 *   · The prototype's draft chip is "Draft v3 · Pooja" and its drawer knows who
 *     assigned the layout and when it was created. The list endpoint selects none
 *     of those three (templates.service.ts:102-112), so the chip keeps the
 *     prototype's shape as "Draft v3 · —" and the drawer prints `—` for
 *     "Assigned by" / "Created". api.ts:436-438 carries the optional fields, so
 *     they light up unchanged once the backend adds them.
 *   · "Used by" is the SCHOOL (used_by[].client_name, joined from projects →
 *     clients at templates.service.ts:116), never the project name. The prototype's
 *     "· Classes 1–8" suffix is derived from the picked school's real class list
 *     (roster-counts); no class data or another school → the name stands alone.
 *   · No endpoint stores a class-group → template binding, so every group row
 *     renders `—` and the card says so; the prototype's "812 students · Aurora v3"
 *     pairing has no column anywhere in the schema.
 *   · "New template" writes a real v1 draft with an EMPTY design_json — the card
 *     layout is authored in the designer (Open designer → screen 22), which is why
 *     the sheet says so instead of pretending a layout exists.
 *   · A design edit (PATCH design_json) is not offered here: this screen has no
 *     canvas, so update = rename / product kind only, and the "Versions" card
 *     states the BR-073 rule instead of shipping a fake editor.
 */

interface ClientRow {
  id: string;
  name: string;
  school_code: string;
}
interface RosterRow {
  class_name: string;
  student_count: string | number;
}

/** `window.SV_openDrill` — the shell's detail drawer (:5402), the same panel the
 *  prototype's row click opens (`svDrill` postMessage). Screens 03/04/05/41 use
 *  the same hook; the drawer's own close button and Esc are the prototype's. */
type DrillHook = {
  SV_openDrill?: (x: {
    title: string;
    route?: string;
    entity?: string;
    id?: string;
    heads?: string[];
    cells?: string[];
    chips?: string[];
  }) => void;
};

/** The prototype's "Used by" cell reads `Greenfield · Classes 1–8` (row 1) and
 *  bare `Lotus Valley School` when the layout serves a whole school (rows 3-5).
 *  No endpoint stores a template → class-range binding, so the range is derived
 *  from the school's REAL class list (`GET /clients/:id/students/roster-counts`,
 *  students.service.ts:430 — classes.name) and is only known for the school
 *  currently picked. No numeric class → null → the name renders alone. */
function classRangeOf(roster: RosterRow[] | null): string | null {
  if (!roster || !roster.length) return null;
  const nums = roster
    .map((g) => /(\d{1,2})/.exec(g.class_name ?? '')?.[1])
    .filter((n): n is string => !!n)
    .map(Number);
  if (!nums.length) return null;
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  return lo === hi ? `Class ${lo}` : `Classes ${lo}–${hi}`;
}

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-569) — that lock means a PERMISSION block, not a data
 *  state, so a busy/nothing-to-do button stays enabled with a guard. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

const KIND_LABEL: Record<string, string> = {
  id_card: 'ID card',
  student_id: 'Student ID',
};

/** Prototype status cell (:56-59 of the extracted screen):
 *    approved → chip ok "Approved"
 *    draft    → chip warn "Draft v3 · Pooja"   (version + the author of the draft)
 *  `author` is honest `—` today: the list endpoint selects no author column
 *  (templates.service.ts:102-112 → name, versions, design_json only), so the
 *  chip keeps the prototype's shape without inventing a name. The moment the
 *  backend adds `author` to the row it appears here unchanged. */
function statusChip(r: SvTemplateRow) {
  if (r.status === 'approved') return <span className="chip success">Approved</span>;
  if (r.status === 'draft')
    return (
      <span className="chip warn" title={r.author ? `Draft by ${r.author}` : 'Author not returned by GET /clients/:id/templates'}>
        Draft v{r.latest_version ?? '—'} · {r.author ?? '—'}
      </span>
    );
  return <span className="chip">No version</span>;
}

export default function SvV2Screen11({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [clientId, setClientId] = useState('');
  const [rows, setRows] = useState<SvTemplateRow[]>([]);
  const [roster, setRoster] = useState<RosterRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  /* Assign panel (prototype "Assign templates" / "New template") */
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignMode, setAssignMode] = useState<'library' | 'new'>('library');
  const [library, setLibrary] = useState<SvDesign[] | null>(null);
  const [libErr, setLibErr] = useState<string | null>(null);
  const [pickedTemplateId, setPickedTemplateId] = useState('');
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState('id_card');

  /* Inline update (prototype has no edit row; the PATCH endpoint does) */
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editKind, setEditKind] = useState('id_card');

  /* ------------------------------------------------------------- load schools */
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load templates.');
      setLoading(false);
      return;
    }
    let dead = false;
    (async () => {
      try {
        const res = await subVendorApi.listClients(token);
        const list = (res.data ?? []).map((c) => ({ id: c.id, name: c.name, school_code: c.school_code }));
        if (dead) return;
        setClients(list);
        setClientId(list[0]?.id ?? '');
        if (!list.length) {
          setError('GET /clients returned no schools on your account, so there is no template library to show.');
          setLoading(false);
        }
      } catch (e) {
        if (dead) return;
        setError(e instanceof Error ? e.message : 'GET /clients failed');
        setLoading(false);
      }
    })();
    return () => {
      dead = true;
    };
  }, []);

  /* --------------------------------------- GET /clients/:id/templates (+roster) */
  const load = useCallback(async (id: string) => {
    const token = getToken();
    if (!token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [tpl, rc] = await Promise.allSettled([
        subVendorApi.clientTemplates(token, id),
        subVendorApi.rosterCounts(token, id),
      ]);
      if (tpl.status === 'fulfilled') {
        setRows(tpl.value.data ?? []);
      } else {
        setRows([]);
        setError(tpl.reason instanceof Error ? tpl.reason.message : 'GET /clients/:id/templates failed');
      }
      setRoster(rc.status === 'fulfilled' ? ((rc.value.data ?? []) as RosterRow[]) : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (clientId) void load(clientId);
  }, [clientId, load]);

  const client = useMemo(() => clients.find((c) => c.id === clientId) ?? null, [clients, clientId]);

  /* ------------------------------- library: GET /api/v1/api/designs (on demand) */
  const loadLibrary = useCallback(async () => {
    const token = getToken();
    if (!token || library) return;
    setLibErr(null);
    try {
      const res = await svFinanceApi.designs(token);
      setLibrary(res.data ?? []);
    } catch (e) {
      setLibrary([]);
      setLibErr(e instanceof Error ? e.message : 'GET /api/designs failed');
    }
  }, [library]);

  const openAssign = (mode: 'library' | 'new') => {
    setAssignOpen(true);
    setAssignMode(mode);
    setError(null);
    setNote(null);
    if (mode === 'library') void loadLibrary();
  };

  /* --------------------------------------------------- POST /clients/:id/templates */
  const doAssign = () => {
    const token = getToken();
    if (!token || !clientId || busy) return;

    let body: { template_id?: string; name?: string; product_kind?: string; design_json?: Record<string, unknown> };
    let what = '';
    if (assignMode === 'library') {
      if (!pickedTemplateId) {
        setError('Pick a library layout to assign (GET /api/designs returned the list).');
        return;
      }
      body = { template_id: pickedTemplateId };
      what = library?.find((d) => d.id === pickedTemplateId)?.name ?? pickedTemplateId;
    } else {
      const name = newName.trim();
      if (!name) {
        setError('Give the new layout a name — the server rejects a template without one.');
        return;
      }
      body = { name, product_kind: newKind, design_json: {} };
      what = name;
    }

    onSheet(
      'Assign template',
      `${client?.name ?? '—'} · ${what}`,
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await subVendorApi.assignTemplate(token, clientId, body);
            setNote(
              assignMode === 'library'
                ? `Assigned “${res.data.name}” to ${client?.name ?? 'the school'} at v${res.data.version} (its own copy — later edits never touch the library layout).`
                : `Created “${res.data.name}” for ${client?.name ?? 'the school'} at v${res.data.version} with an empty design — open the designer to lay it out.`,
            );
            setAssignOpen(false);
            setPickedTemplateId('');
            setNewName('');
            await load(clientId);
          } catch (e) {
            setError(e instanceof Error ? e.message : 'POST /clients/:id/templates failed');
          } finally {
            setBusy(false);
          }
        })();
      },
      assignMode === 'library'
        ? 'POST /clients/:clientId/templates with { template_id } — the school receives its OWN copy of this layout at v1 draft, so a later edit on one school never mutates the source (BR-073).'
        : `POST /clients/:clientId/templates with { name: "${newName.trim()}", design_json: {} } — a real v1 draft with no design yet. The card layout itself is authored in the designer (Open designer).`,
      'Template assignment written to the server.',
    );
  };

  /* ----------------------------------- PATCH /clients/:id/templates/:templateId */
  const startEdit = (r: SvTemplateRow) => {
    setEditId(r.id);
    setEditName(r.name);
    setEditKind(r.product_kind ?? 'id_card');
    setError(null);
    setNote(null);
  };

  const doUpdate = (r: SvTemplateRow) => {
    const token = getToken();
    if (!token || !clientId || busy) return;
    const name = editName.trim();
    if (!name) {
      setError('The name cannot be empty — the server answers 400 VALIDATION.');
      return;
    }
    const body: { name?: string; product_kind?: string } = {};
    if (name !== r.name) body.name = name;
    if ((r.product_kind ?? 'id_card') !== editKind) body.product_kind = editKind;
    if (!Object.keys(body).length) {
      setError('Nothing changed — edit the name or the product kind, or press Cancel.');
      return;
    }
    onSheet(
      'Save template change',
      `${client?.name ?? '—'} · ${r.name}`,
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await subVendorApi.updateTemplate(token, clientId, r.id, body);
            setNote(
              `Saved “${res.data.name}” (${KIND_LABEL[res.data.product_kind] ?? res.data.product_kind}) on the server.` +
                (res.data.version != null ? ` Latest version stays v${res.data.version}.` : ''),
            );
            setEditId(null);
            await load(clientId);
          } catch (e) {
            setError(e instanceof Error ? e.message : 'PATCH /clients/:id/templates/:templateId failed');
          } finally {
            setBusy(false);
          }
        })();
      },
      `PATCH /clients/:clientId/templates/${r.id} with ${JSON.stringify(body)} — renames the school’s own copy. ` +
        'A design edit would open a NEW draft version (BR-073); this screen has no canvas, so approved versions stay frozen.',
      'Template updated on the server.',
    );
  };

  /* ---------------------------------- DELETE /clients/:id/templates/:templateId */
  const doDelete = (r: SvTemplateRow) => {
    const token = getToken();
    if (!token || !clientId || busy) return;
    if (r.used_by_count > 0) {
      setError(
        `“${r.name}” is used by ${r.used_by_count} project${r.used_by_count === 1 ? '' : 's'} ` +
          `(${r.used_by.map((u) => u.project_name ?? '—').join(', ')}) — the server answers 409 TEMPLATE_IN_USE, so it cannot be removed.`,
      );
      return;
    }
    onSheet(
      'Delete template',
      `${client?.name ?? '—'} · ${r.name}${r.latest_label ? ' · ' + r.latest_label : ''}`,
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await subVendorApi.deleteTemplate(token, clientId, r.id);
            setNote(
              res.data.deleted
                ? `Removed “${r.name}” from ${client?.name ?? 'the school'} — every version of it is gone from the server.`
                : `The server did not confirm the delete of “${r.name}”.`,
            );
            if (editId === r.id) setEditId(null);
            await load(clientId);
          } catch (e) {
            setError(e instanceof Error ? e.message : 'DELETE /clients/:id/templates/:templateId failed');
          } finally {
            setBusy(false);
          }
        })();
      },
      'Deletes the template AND all of its versions for this school (DELETE /clients/:clientId/templates/:templateId). ' +
        'A template used by a project design instance cannot be deleted — the server answers 409 TEMPLATE_IN_USE.',
      'Template removed on the server.',
    );
  };

  /* ---------------------------------------------------------------- derived */
  const approvedCount = rows.filter((r) => r.status === 'approved').length;
  const draftCount = rows.filter((r) => r.status === 'draft').length;
  const groups = (roster ?? []).slice(0, 6);
  /** Class range of the picked school, from its real class list (roster-counts). */
  const classRange = useMemo(() => classRangeOf(roster), [roster]);

  /** Prototype "Used by" column: `Greenfield · Classes 1–8`, and the school name
   *  alone when the layout serves the whole school (`Lotus Valley School`).
   *  Every cell comes from `used_by[].client_name` (the school that owns the
   *  project — templates.service.ts:116 joins clients), so it is never the
   *  project name the old build printed. The class range is only known for the
   *  school currently picked; for any other school the name stands alone. */
  const usedByText = (r: SvTemplateRow) => {
    if (r.used_by_count === 0) return '—';
    const cells = r.used_by.map((u) => {
      const school = u.client_name ?? '—';
      const same = !!u.client_name && !!client && u.client_name === client.name;
      return same && classRange ? `${school} · ${classRange}` : school;
    });
    return Array.from(new Set(cells)).join(' · ');
  };

  /** Prototype row click → detail drawer (:58-62 of the extracted screen posts
   *  `svDrill`; the shell listens on `window.SV_openDrill`). `assigned_by` and
   *  `created_at` have no column in the list response, so they render `—`. */
  const openDrill = (r: SvTemplateRow) => {
    const chips = [
      r.status === 'approved' ? 'Approved' : r.status === 'draft' ? `Draft v${r.latest_version ?? '—'} · ${r.author ?? '—'}` : 'No version',
    ];
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'templates',
      entity: 'Template',
      id: r.id,
      title: r.name,
      heads: ['Template', 'Latest version', 'Approved versions', 'Orientation', 'Fields', 'Status', 'Used by', 'Assigned by', 'Created'],
      cells: [
        r.name,
        r.latest_label ?? '—',
        r.approved_label ?? '—',
        r.orientation ?? '—',
        r.fields_count == null ? '—' : String(r.fields_count),
        r.status === 'approved' ? 'Approved' : r.status === 'draft' ? 'Draft' : 'No version',
        usedByText(r),
        r.assigned_by ?? '—',
        r.created_at ?? '—',
      ],
      chips,
    });
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Templates</h1>
          <p>Your card layouts and their versions. Approved versions never change; any edit makes a new version (BR-073).</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-outline" data-a11="1" onClick={() => onNav('designstudio')}>
            <Icon name="layers" size={16} />
            Open designer
          </button>
          <button
            type="button"
            className="btn btn-primary"
            data-a11="1"
            aria-disabled={busy || !clientId ? true : undefined}
            style={busy || !clientId ? OFF : undefined}
            onClick={() => (busy || !clientId ? setError('Pick a school first — a template belongs to one school.') : openAssign('new'))}
          >
            <Icon name="plus" size={16} />
            New template
          </button>
        </div>
      </div>

      {/* School picker — GET /clients (the vendor's own schools) */}
      <div className="a11-bar" style={{ marginTop: 12 }}>
        <select aria-label="School" value={clientId} onChange={(e) => setClientId(e.target.value)} style={{ minWidth: 240 }}>
          {clients.length === 0 && <option value="">No schools on this account</option>}
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.school_code ? ` · ${c.school_code}` : ''}
            </option>
          ))}
        </select>
        <span className="chip">{rows.length} templates</span>
        <span className="chip success">{approvedCount} approved</span>
        <span className="chip warn">{draftCount} draft</span>
        {loading && <span className="chip info">Loading…</span>}
        {busy && <span className="chip info">Working…</span>}
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {note && !error && (
        <div className="banner" style={{ marginTop: 12 }}>
          <Icon name="check" size={18} />
          <div className="grow">{note}</div>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start', marginTop: 18 }}>
        {/* ------------------------------------------------ left: template library */}
        <section className="card" style={{ flex: '999 1 560px', minWidth: 0, padding: 0, overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '18px 20px 12px' }}>
            <h2 className="card-title" style={{ margin: 0, fontSize: 18 }}>
              Template library
            </h2>
            <span className="hint">{client ? `${client.name}${client.school_code ? ' · ' + client.school_code : ''}` : '—'}</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Template</th>
                  <th>Latest</th>
                  <th>Approved versions</th>
                  <th>Used by</th>
                  <th>Status</th>
                  {/* Actions is NOT a prototype column (the prototype's 5 are
                      Template · Latest · Approved versions · Used by · Status),
                      but Update/Delete are real PATCH/DELETE actions this screen
                      needs. It is kept as a narrow, right-aligned icon column so
                      the prototype's column rhythm is unchanged. */}
                  <th aria-label="Actions" style={{ width: 1, textAlign: 'right' }} />
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={6} className="cell-sub">
                      Loading templates from GET /clients/:clientId/templates…
                    </td>
                  </tr>
                )}
                {!loading && rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="cell-sub">
                      No template is assigned to this school yet. Use <b>Assign templates</b> on the right (POST
                      /clients/:clientId/templates).
                    </td>
                  </tr>
                )}
                {!loading &&
                  rows.map((r) => (
                    <Fragment key={r.id}>
                      {/* Prototype: `tbody tr{cursor:pointer}` + a click posts
                          `svDrill` (:57-62). Same here — the whole row opens the
                          detail drawer, and Enter/Space does it from the keyboard.
                          Buttons inside the row stop propagation so Update/Delete
                          never trigger the drawer. */}
                      <tr
                        tabIndex={0}
                        title={`Open detail: ${r.name}`}
                        onClick={() => openDrill(r)}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                            e.preventDefault();
                            openDrill(r);
                          }
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <td>
                          <div className="cell-main">{r.name}</div>
                          <div className="cell-sub">
                            {(r.orientation ?? '—')} ·{' '}
                            {r.fields_count == null ? '— fields' : `${r.fields_count} fields bound`}
                            {r.product_kind ? ` · ${KIND_LABEL[r.product_kind] ?? r.product_kind}` : ''}
                          </div>
                        </td>
                        <td className="num">{r.latest_label ?? '—'}</td>
                        <td className="num">{r.approved_label ?? '—'}</td>
                        <td className="cell-sub">{usedByText(r)}</td>
                        <td>{statusChip(r)}</td>
                        <td style={{ width: 1, whiteSpace: 'nowrap', textAlign: 'right' }}>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="btn btn-sm btn-tonal"
                              data-a11="1"
                              aria-label={`Update ${r.name}`}
                              title="Rename this template (PATCH — a design edit makes a new version, BR-073)"
                              aria-disabled={busy ? true : undefined}
                              style={{ minHeight: 30, padding: '0 8px', ...(busy ? OFF : {}) }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (busy) setError('Wait for the current write to finish.');
                                else startEdit(r);
                              }}
                            >
                              <Icon name="edit" size={14} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              data-a11="1"
                              aria-label={`Delete ${r.name}`}
                              title={
                                r.used_by_count
                                  ? 'Used by a project — the server answers 409 TEMPLATE_IN_USE'
                                  : 'Remove this template from the school'
                              }
                              aria-disabled={busy ? true : undefined}
                              style={{ minHeight: 30, padding: '0 8px', ...(busy ? OFF : {}) }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (busy) setError('Wait for the current write to finish.');
                                else doDelete(r);
                              }}
                            >
                              <Icon name="trash" size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {editId === r.id && (
                        <tr>
                          <td colSpan={6} style={{ background: 'var(--surface-container-low)' }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
                              <label className="field" style={{ minWidth: 240 }}>
                                <span className="lbl">Template name</span>
                                <input
                                  autoComplete="off"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  aria-label="Template name"
                                />
                              </label>
                              <label className="field" style={{ minWidth: 180 }}>
                                <span className="lbl">Product kind</span>
                                <select value={editKind} onChange={(e) => setEditKind(e.target.value)} aria-label="Product kind">
                                  {Object.entries(KIND_LABEL).map(([k, v]) => (
                                    <option key={k} value={k}>
                                      {v}
                                    </option>
                                  ))}
                                  {!KIND_LABEL[editKind] && <option value={editKind}>{editKind}</option>}
                                </select>
                              </label>
                              <button type="button" className="btn btn-primary" data-a11="1" onClick={() => doUpdate(r)}>
                                <Icon name="check" size={16} />
                                Save update
                              </button>
                              <button type="button" className="btn btn-outline" data-a11="1" onClick={() => setEditId(null)}>
                                Cancel
                              </button>
                            </div>
                            <div className="hint" style={{ marginTop: 8 }}>
                              PATCH /clients/:clientId/templates/:templateId — a rename keeps the approved versions frozen
                              (BR-073). Orientation and bound fields come from the latest design, which only the designer
                              can change.
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ------------------------------------------------------- right column */}
        <div style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {assignOpen && (
            <section className="card" style={{ padding: 20 }} aria-label="Assign a template">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
                <h2 className="card-title" style={{ margin: 0, fontSize: 18 }}>
                  Assign a template
                </h2>
                <button type="button" className="btn btn-sm btn-outline" data-a11="1" onClick={() => setAssignOpen(false)}>
                  Close
                </button>
              </div>

              <div className="a11-bar">
                <button
                  type="button"
                  className={`btn btn-sm ${assignMode === 'library' ? 'btn-tonal' : 'btn-outline'}`}
                  data-a11="1"
                  onClick={() => {
                    setAssignMode('library');
                    void loadLibrary();
                  }}
                >
                  From the library
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${assignMode === 'new' ? 'btn-tonal' : 'btn-outline'}`}
                  data-a11="1"
                  onClick={() => setAssignMode('new')}
                >
                  New empty layout
                </button>
              </div>

              {assignMode === 'library' ? (
                library === null ? (
                  <div className="hint">Loading the layout library (GET /api/designs)…</div>
                ) : library.length === 0 ? (
                  <div className="hint">
                    GET /api/designs returned no layout{libErr ? ` (${libErr})` : ''} — create one with “New empty layout” or
                    open the designer.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                    {library.map((d) => (
                      <label key={d.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
                        <input
                          type="radio"
                          name="sv-tpl-lib"
                          value={d.id}
                          checked={pickedTemplateId === d.id}
                          onChange={() => setPickedTemplateId(d.id)}
                          style={{ marginTop: 3 }}
                        />
                        <span style={{ minWidth: 0 }}>
                          <span style={{ display: 'block', fontWeight: 600 }}>{d.name}</span>
                          <span className="hint">
                            {KIND_LABEL[d.product_kind] ?? d.product_kind} · v{d.version}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                )
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <label className="field">
                    <span className="lbl">Template name</span>
                    <input
                      autoComplete="off"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. Aurora"
                      aria-label="New template name"
                    />
                  </label>
                  <label className="field">
                    <span className="lbl">Product kind</span>
                    <select value={newKind} onChange={(e) => setNewKind(e.target.value)} aria-label="New template product kind">
                      {Object.entries(KIND_LABEL).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="hint">
                    Creates a v1 draft with an empty design for this school. Open the designer to lay the card out — until
                    then the library row shows “— fields”.
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  data-a11="1"
                  aria-disabled={busy ? true : undefined}
                  style={busy ? OFF : undefined}
                  onClick={() => (busy ? setError('Wait for the current write to finish.') : doAssign())}
                >
                  <Icon name="check" size={16} />
                  Assign
                </button>
              </div>
            </section>
          )}

          <section className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
              <h2 className="card-title" style={{ margin: 0, fontSize: 18 }}>
                {client ? `${client.name} · groups` : '— · groups'}
              </h2>
            </div>

            {groups.length === 0 ? (
              <div className="hint">
                GET /clients/:clientId/students/roster-counts returned no class groups for this school.
              </div>
            ) : (
              groups.map((g) => (
                <div className="sv-tpl" key={g.class_name}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="r-name">{g.class_name}</div>
                    <div className="r-sub">{Number(g.student_count).toLocaleString('en-IN')} students</div>
                  </div>
                  <span className="chip" title="No endpoint stores a class-group → template binding">
                    —
                  </span>
                </div>
              ))
            )}

            <div className="sv-tpl">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="r-name">Assigned for the school to choose</div>
                <div className="r-sub">
                  {rows.length === 0 ? '—' : rows.map((r) => r.name).join(', ')}
                </div>
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-sm btn-tonal"
                data-a11="1"
                aria-disabled={busy || !clientId ? true : undefined}
                style={busy || !clientId ? OFF : undefined}
                onClick={() =>
                  busy || !clientId ? setError('Pick a school first — a template belongs to one school.') : openAssign('library')
                }
              >
                <Icon name="plus" size={14} />
                Assign templates
              </button>
            </div>

            <div className="hint" style={{ marginTop: 10 }}>
              The prototype pairs each class group with a template chip. No endpoint stores a group → template binding, so
              every group shows — and the real list of templates assigned to this school is above.
            </div>
          </section>

          <section className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
              <h2 className="card-title" style={{ margin: 0, fontSize: 18 }}>
                Versions
              </h2>
            </div>
            <div className="banner info" style={{ margin: 0 }}>
              <Icon name="alert" size={18} />
              <div className="grow">
                A material change to the logo, layout, background, font, colour or text position makes a new version,
                regenerates proofs and needs a fresh approval (14.5).
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
