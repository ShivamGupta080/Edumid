'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi, type SvProofRow } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **12 Proofs** (prototype nav 13).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'proofs', label: 'Proofs', icon: 'image' }` (:2512) ·
 *   `SV_PROTO_ROUTE` maps the doc key `"Vendor-Proofs"` → `proofs` (:2538) ·
 *   body = the embedded `SV_PROTO["Vendor-Proofs"]` document, mounted by
 *   `SV_screens.proofs` → `SV_protoHost('Vendor-Proofs')` (:5504).
 * Block for block:
 *   head  h1 "Proofs" + "Sample proofs sent to schools, their versions and
 *         every comment. Each new version needs a fresh approval (C36)."
 *         · actions right: "Generate sample proof" (b1)
 *   left  card "All proofs" — table
 *         Project (name + a sub line) | Version | Sent | School decision (chip)
 *         | Class checks
 *   right card "<project> · versions" — version rows (title + a sub line + chip)
 *         · buttons "Send reminder" (b2 sm) · "Bypass approval" (bd sm)
 *         · footnote "Bypass only where the school doesn't need to approve,
 *           with a recorded reason (14.6)."
 *   Row clicks are not in the markup: the embedded doc injects
 *   `tbody tr{cursor:pointer}` + a click that posts `{svDrill:{…}}` — here the
 *   shell's `window.SV_openDrill` (:367) is the same drawer.
 *
 * API — real controller routes, grepped in the backend (never the prototype's
 * mock `api.js`):
 *   GET    /vendor/proofs                     subVendorApi.proofs      (api.ts:620)
 *          vendor.controller.ts:136 · C53 join project → client
 *   POST   /projects/:projectId/proofs        subVendorApi.createProof (api.ts:629)
 *          templates.controller.ts:83 · templates.service.ts:279 — inserts
 *          `proofs(project_id, version, status='draft', watermarked_pdf_url)`,
 *          201; 404 PROJECT_NOT_FOUND when the project is not the caller's
 *   POST   /proofs/:proofId/review            subVendorApi.reviewProof (api.ts:646)
 *          templates.controller.ts:91 · templates.service.ts:292 — append-only
 *          (`proof_reviews` + `proofs.status`); 404 PROOF_NOT_FOUND,
 *          400 BAD_DECISION
 *   GET    /vendor/projects                   subVendorApi.projects    (api.ts:565) — project picker
 *
 * HONEST GAPS (named on screen, never faked):
 *   · "Class checks" (prototype "1 of 14") has no endpoint — every cell is `—`.
 *   · The prototype's "School decision" chip carries the school's reviewer
 *     ("With Dr. Kavita Rao"); `GET /vendor/proofs` selects no reviewer, so the
 *     chip keeps the prototype's shape as "With the school" / "Approved" and the
 *     drawer prints `—` for the reviewer. It lights up unchanged once the
 *     backend adds the column.
 *   · The right card's version sub-line in the prototype is a change note
 *     ("School name spelling corrected · blood group on the front"). No column
 *     stores it, so the line shows the real sent date + whether a watermarked
 *     PDF is attached — never an invented note.
 *   · "Send reminder" and "Bypass approval" (14.6) have NO backend route (grep:
 *     no vendor remind / bypass endpoint in any controller). They stay visible
 *     in the prototype's place, disabled-with-a-reason, and say so on click —
 *     a fake "reminder sent" is exactly what this console must not do.
 *   · The review controls are this screen's one deliberate ADDITION to the
 *     prototype's body: the prototype marks vendor approval read-only on the
 *     project workspace (`Approve proof` disabled, title "Read-only — approval
 *     is the school's / Main Vendor's", :2783), but the LIVE route
 *     `POST /proofs/:proofId/review` is guarded `@RequireScope('vendor')`, and
 *     the task wires it. The card says so instead of hiding the discrepancy.
 */

interface ProjectRow {
  id: string;
  client_id: string | null;
  client_name: string | null;
  name: string | null;
  product_kind: string | null;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
}

/** `window.SV_openDrill` — the shell's detail drawer (:367), the same panel the
 *  prototype's row click opens (`svDrill` postMessage). Screens 03/04/05/11/41
 *  use the same hook; the drawer's own close button and Esc are the shell's. */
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

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-569) — that lock means a PERMISSION block, not a data
 *  state, so a busy / not-yet-possible button stays enabled with a guard. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

/** Prototype "Sent" cell: "Today 08:30" / "18 Nov" (real `created_at`). */
function fmtSent(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const sameDay = d.toDateString() === new Date().toDateString();
  if (sameDay) {
    const hhmm = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
    return `Today ${hhmm}`;
  }
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function fmtFull(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Proof status → the prototype's chip colours (ok / warn / info / mute). The
 *  reviewer's name the prototype prints is not in the response → no name. */
function statusChip(s: string | null, date?: string | null, title?: string) {
  if (s === 'approved') return <span className="chip success" title={title}>{date ? `Approved ${date}` : 'Approved'}</span>;
  if (s === 'changes_requested') return <span className="chip warn" title={title}>Changes requested</span>;
  if (s === 'review') return <span className="chip info" title={title}>With the school</span>;
  if (s === 'draft') return <span className="chip" title={title}>Draft · not sent</span>;
  return <span className="chip" title={title}>—</span>;
}

function statusText(s: string | null, date?: string | null): string {
  if (s === 'approved') return date ? `Approved ${date}` : 'Approved';
  if (s === 'changes_requested') return 'Changes requested';
  if (s === 'review') return 'With the school';
  if (s === 'draft') return 'Draft · not sent';
  return '—';
}

/** The server's own error, verbatim: `HTTP 404 · PROOF_NOT_FOUND: …`. Never a
 *  generic "something went wrong" that hides which route refused. */
function errText(e: unknown, fallback: string): string {
  const err = e as { status?: number; code?: string; message?: string };
  if (!err || typeof err !== 'object') return fallback;
  const bits: string[] = [];
  if (err.status) bits.push(`HTTP ${err.status}`);
  if (err.code) bits.push(err.code);
  const head = bits.length ? bits.join(' · ') : '';
  const msg = err.message && err.message !== 'Request failed' ? err.message : '';
  if (!head) return msg || fallback;
  return msg ? `${head}: ${msg}` : `${head} — ${fallback}`;
}

export default function SvV2Screen12({
  onSheet,
}: {
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [rows, setRows] = useState<SvProofRow[]>([]);
  const [metaReason, setMetaReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);

  /* selection — the right-hand "versions" card follows it */
  const [selId, setSelId] = useState<string | null>(null);

  /* "Generate sample proof" panel (the prototype's top-right button) */
  const [createOpen, setCreateOpen] = useState(false);
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [projErr, setProjErr] = useState<string | null>(null);
  const [createProjectId, setCreateProjectId] = useState('');
  const [createVersion, setCreateVersion] = useState('1');
  const [createPdf, setCreatePdf] = useState('');

  /* the review remark (POST /proofs/:id/review → `remarks`) */
  const [remarks, setRemarks] = useState('');

  /* ------------------------------------------------------------ GET /vendor/proofs */
  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await subVendorApi.proofs(token);
      const data = Array.isArray(res.data) ? res.data : [];
      setRows(data);
      setMetaReason(res.meta?.reason ?? null);
      setSelId((cur) => (cur && data.some((r) => r.id === cur) ? cur : data[0]?.id ?? null));
    } catch (e) {
      setRows([]);
      setError(errText(e, 'GET /vendor/proofs failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load proofs.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ------------------------------------------------- GET /vendor/projects (picker) */
  const loadProjects = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setProjErr(null);
    try {
      const res = await subVendorApi.projects(token);
      const list = Array.isArray(res.data) ? res.data : [];
      setProjects(list);
      setCreateProjectId((cur) => (cur && list.some((p) => p.id === cur) ? cur : list[0]?.id ?? ''));
    } catch (e) {
      setProjects([]);
      setProjErr(errText(e, 'GET /vendor/projects failed'));
    }
  }, []);

  const openCreate = () => {
    setGap(null);
    setNote(null);
    setError(null);
    setCreateOpen(true);
    if (projects === null) void loadProjects();
  };

  /* --------------------------------------- POST /projects/:projectId/proofs */
  const doCreate = () => {
    const token = getToken();
    if (!token || busy) return;
    if (!createProjectId) {
      setError('Pick a project first — a proof always belongs to one project (POST /projects/:projectId/proofs).');
      return;
    }
    const version = Number(createVersion);
    if (!Number.isFinite(version) || version < 1) {
      setError('Version must be a whole number of 1 or more.');
      return;
    }
    const proj = projects?.find((p) => p.id === createProjectId);
    const pdf = createPdf.trim();
    const body: { version: number; watermarked_pdf_url?: string } = { version };
    if (pdf) body.watermarked_pdf_url = pdf;

    onSheet(
      'Generate sample proof',
      `${dash(proj?.name ?? proj?.client_name)} · v${version}`,
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          setNote(null);
          try {
            const res = await subVendorApi.createProof(token, createProjectId, body);
            setNote(
              `The server created proof ${res.data.id.slice(0, 8)}… at v${version} with status “${res.data.status}” ` +
                `(POST /projects/${createProjectId.slice(0, 8)}…/proofs).`,
            );
            setCreatePdf('');
            setCreateOpen(false);
            await load(token);
            setSelId(res.data.id);
          } catch (e) {
            const code = (e as { code?: string }).code;
            setError(
              code === 'PROJECT_NOT_FOUND'
                ? `${errText(e, 'POST /projects/:projectId/proofs failed')} — that project is not on this vendor account (or no longer exists). No proof was created.`
                : errText(e, 'POST /projects/:projectId/proofs failed'),
            );
          } finally {
            setBusy(false);
          }
        })();
      },
      `POST /projects/${createProjectId.slice(0, 8)}…/proofs with ${JSON.stringify(body)}. ` +
        'The server inserts a DRAFT proof (status "draft") and returns 201. A 404 PROJECT_NOT_FOUND means the project is ' +
        'not yours — nothing is created.',
      'Sending the proof to the server…',
    );
  };

  /* ------------------------------------------- POST /proofs/:proofId/review */
  const doReview = (p: SvProofRow, decision: 'approved' | 'changes_requested') => {
    const token = getToken();
    if (!token || busy) return;
    const body: { decision: 'approved' | 'changes_requested'; remarks?: string } = { decision };
    const remark = remarks.trim();
    if (remark) body.remarks = remark;

    onSheet(
      decision === 'approved' ? 'Approve proof' : 'Request changes',
      `${dash(p.project_name)} · v${p.version}`,
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          setNote(null);
          setGap(null);
          try {
            const res = await subVendorApi.reviewProof(token, p.id, body);
            setNote(
              `The server recorded “${res.data.status}” on proof ${res.data.proof_id.slice(0, 8)}… ` +
                `(POST /proofs/:proofId/review). Append-only — nothing is overwritten.`,
            );
            setRemarks('');
            await load(token);
            setSelId(p.id);
          } catch (e) {
            const code = (e as { code?: string }).code;
            setError(
              code === 'PROOF_NOT_FOUND'
                ? `${errText(e, 'POST /proofs/:proofId/review failed')} — the proof is not on this vendor account (or no longer exists). Nothing was recorded.`
                : code === 'BAD_DECISION'
                  ? `${errText(e, 'POST /proofs/:proofId/review failed')} — the server accepts only "approved" or "changes_requested".`
                  : errText(e, 'POST /proofs/:proofId/review failed'),
            );
          } finally {
            setBusy(false);
          }
        })();
      },
      `POST /proofs/${p.id.slice(0, 8)}…/review with ${JSON.stringify(body)}. Append-only: the decision is added and ` +
        'the proof status follows. 404 PROOF_NOT_FOUND / 400 BAD_DECISION come straight back to this screen.',
      'Sending the decision to the server…',
    );
  };

  /* ------------------------------------------------------------------ derived */
  const sel = useMemo(() => rows.find((r) => r.id === selId) ?? null, [rows, selId]);

  /** The right card is the prototype's "<project> · versions": every proof of the
   *  selected proof's project, newest version first. */
  const versions = useMemo(() => {
    if (!sel) return [];
    const group = sel.project_id ? rows.filter((r) => r.project_id === sel.project_id) : [sel];
    return [...group].sort((a, b) => b.version - a.version);
  }, [rows, sel]);

  const latestVersion = versions.length ? versions[0].version : null;

  const projectLabel = sel ? dash(sel.project_name ?? sel.client_name) : '—';

  /** Next free version for the picked project — a real suggestion from the list,
   *  never a guess: max(existing) + 1. */
  useEffect(() => {
    if (!createProjectId) return;
    const mine = rows.filter((r) => r.project_id === createProjectId);
    const next = mine.length ? Math.max(...mine.map((r) => r.version)) + 1 : 1;
    setCreateVersion(String(next));
  }, [createProjectId, rows]);

  /** Prototype row click → detail drawer (`svDrill` in the embedded doc). The
   *  reviewer, the class checks and the change note have no column, so they are
   *  `—` in the drawer instead of a made-up value. */
  const openDrill = (r: SvProofRow) => {
    setSelId(r.id);
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'proofs',
      entity: 'Proof',
      id: r.id,
      title: `${dash(r.project_name ?? r.client_name)} · v${r.version}`,
      heads: ['Project', 'School', 'Version', 'Status', 'Watermarked PDF', 'Created', 'Updated', 'School reviewer', 'Class checks'],
      cells: [
        dash(r.project_name),
        dash(r.client_name),
        `v${r.version}`,
        statusText(r.status),
        dash(r.watermarked_pdf_url),
        fmtFull(r.created_at),
        fmtFull(r.updated_at),
        '—',
        '—',
      ],
      chips: [statusText(r.status)],
    });
  };

  /** Both prototype controls in the versions card have no route: say the true
   *  thing instead of a toast that pretends something was sent. The gap banner
   *  owns the message, so a stale success note is cleared first — otherwise the
   *  click would look like it did nothing. */
  const gapReminder = () => {
    setNote(null);
    setError(null);
    setGap(
      'No backend route exists for a reminder yet (no vendor remind endpoint in any controller), so nothing was sent. ' +
        'The school sees the proof in its own sign-off queue — backend task for a real reminder.',
    );
  };
  const gapBypass = () => {
    setNote(null);
    setError(null);
    setGap(
      'No backend route exists for a bypass with a recorded reason (14.6), so nothing was bypassed. ' +
        'The proof keeps its real status.',
    );
  };

  const pdfLink = (url: string | null) =>
    url ? (
      <a href={url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
        {url}
      </a>
    ) : (
      <span title="watermarked_pdf_url is null in GET /vendor/proofs">—</span>
    );

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Proofs</h1>
          <p>Sample proofs sent to schools, their versions and every comment. Each new version needs a fresh approval (C36).</p>
        </div>
        <div className="head-actions">
          <button
            type="button"
            className="btn btn-primary"
            data-a11="1"
            aria-disabled={busy ? true : undefined}
            style={busy ? OFF : undefined}
            onClick={() => (busy ? setError('Wait for the current write to finish.') : openCreate())}
          >
            <Icon name="fileText" size={16} />
            Generate sample proof
          </button>
        </div>
      </div>

      {createOpen && (
        <section className="card" style={{ padding: 20, marginTop: 12 }} aria-label="Generate a sample proof">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
            <h2 className="card-title" style={{ margin: 0, fontSize: 18 }}>
              Generate a sample proof
            </h2>
            <button type="button" className="btn btn-sm btn-outline" data-a11="1" onClick={() => setCreateOpen(false)}>
              Close
            </button>
          </div>

          {projects === null ? (
            <div className="hint">Loading your projects (GET /vendor/projects)…</div>
          ) : projects.length === 0 ? (
            <div className="hint">
              GET /vendor/projects returned no project{projErr ? ` (${projErr})` : ''} — a proof is always created inside a
              project, so there is nothing to attach it to.
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
              <label className="field" style={{ minWidth: 280 }}>
                <span className="lbl">Project</span>
                <select value={createProjectId} onChange={(e) => setCreateProjectId(e.target.value)} aria-label="Project">
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {(p.name ?? p.client_name ?? p.id) + (p.client_name && p.name ? ` · ${p.client_name}` : '')}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field" style={{ minWidth: 120 }}>
                <span className="lbl">Version</span>
                <input
                  autoComplete="off"
                  value={createVersion}
                  onChange={(e) => setCreateVersion(e.target.value.replace(/[^0-9]/g, ''))}
                  aria-label="Version"
                  inputMode="numeric"
                />
              </label>
              <label className="field" style={{ minWidth: 320, flex: '1 1 320px' }}>
                <span className="lbl">Watermarked PDF URL (optional)</span>
                <input
                  autoComplete="off"
                  value={createPdf}
                  onChange={(e) => setCreatePdf(e.target.value)}
                  placeholder="https://…"
                  aria-label="Watermarked PDF URL"
                />
              </label>
              <button
                type="button"
                className="btn btn-primary"
                data-a11="1"
                aria-disabled={busy ? true : undefined}
                style={busy ? OFF : undefined}
                onClick={() => (busy ? setError('Wait for the current write to finish.') : doCreate())}
              >
                <Icon name="check" size={16} />
                Create draft proof
              </button>
            </div>
          )}
          <div className="hint" style={{ marginTop: 10 }}>
            POST /projects/:projectId/proofs writes a real draft proof (status “draft”, version as above). Leave the PDF
            empty and the row shows “—” until a file is attached.
          </div>
        </section>
      )}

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
      {gap && !error && !note && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{gap}</div>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start', marginTop: 18 }}>
        {/* ------------------------------------------------- left: all proofs */}
        <section className="card" style={{ flex: '999 1 560px', minWidth: 0, padding: 0, overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '18px 20px 12px' }}>
            <h2 className="card-title" style={{ margin: 0, fontSize: 18 }}>
              All proofs
            </h2>
            <span className="hint">
              {loading ? 'Loading…' : `${rows.length} proof${rows.length === 1 ? '' : 's'}`}
              {busy ? ' · working…' : ''}
            </span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Version</th>
                  <th>Sent</th>
                  <th>School decision</th>
                  <th>Class checks</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={5} className="cell-sub">
                      Loading proofs from GET /vendor/proofs…
                    </td>
                  </tr>
                )}
                {!loading && rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="cell-sub">
                      No proof exists for this vendor account{metaReason ? ` (${metaReason})` : ''}. Use{' '}
                      <b>Generate sample proof</b> to create the first draft.
                    </td>
                  </tr>
                )}
                {!loading &&
                  rows.map((r) => (
                    <tr
                      key={r.id}
                      tabIndex={0}
                      title={`Open detail: ${dash(r.project_name ?? r.client_name)} v${r.version}`}
                      onClick={() => openDrill(r)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                          e.preventDefault();
                          openDrill(r);
                        }
                      }}
                      style={{
                        cursor: 'pointer',
                        background: r.id === selId ? 'var(--surface-container-low)' : undefined,
                      }}
                    >
                      <td>
                        <div className="cell-main">{dash(r.project_name)}</div>
                        <div className="cell-sub">{dash('—')}</div>
                      </td>
                      <td className="num">v{r.version}</td>
                      <td className="cell-sub">{fmtSent(r.created_at)}</td>
                      <td>
                        {statusChip(
                          r.status,
                          r.status === 'approved' ? fmtSent(r.updated_at) : null,
                          'GET /vendor/proofs selects no reviewer — the prototype’s “With Dr. Kavita Rao” has no column',
                        )}
                      </td>
                      <td className="cell-sub" title="No endpoint returns class-level check counts (prototype: “1 of 14”)">
                        —
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ------------------------------------------------------ right column */}
        <div style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
              <h2 className="card-title" style={{ margin: 0, fontSize: 18 }}>
                {projectLabel} · versions
              </h2>
            </div>

            {!sel ? (
              <div className="hint">Pick a proof on the left — its versions appear here.</div>
            ) : (
              versions.map((v) => (
                <div className="x-row" key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    data-a11="1"
                    aria-label={`Open v${v.version}`}
                    title={`Open detail: v${v.version}`}
                    style={{ minHeight: 30, padding: '0 8px' }}
                    onClick={() => openDrill(v)}
                  >
                    v{v.version}
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="cell-main">
                      v{v.version} · sent {fmtSent(v.created_at)}
                    </div>
                    <div className="cell-sub">
                      {statusText(v.status)} · {v.watermarked_pdf_url ? 'watermarked PDF attached' : 'PDF —'}
                    </div>
                  </div>
                  {v.version === latestVersion ? <span className="chip info">Current</span> : statusChip(v.status)}
                </div>
              ))
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                data-a11="1"
                aria-disabled={!sel || busy ? true : undefined}
                style={!sel || busy ? OFF : undefined}
                onClick={() => (!sel || busy ? setGap('Pick a proof first.') : gapReminder())}
              >
                <Icon name="refresh" size={14} />
                Send reminder
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                data-a11="1"
                aria-disabled={!sel || busy ? true : undefined}
                style={{ ...(!sel || busy ? OFF : {}), color: 'var(--danger)', borderColor: 'var(--danger)' }}
                onClick={() => (!sel || busy ? setGap('Pick a proof first.') : gapBypass())}
              >
                <Icon name="shield" size={14} />
                Bypass approval
              </button>
            </div>
            <div className="hint" style={{ marginTop: 10 }}>
              Bypass only where the school doesn’t need to approve, with a recorded reason (14.6). Neither control has a
              backend route yet, so both report that instead of pretending.
            </div>
          </section>

          {/* Review — the one addition to the prototype's body (see the header note). */}
          <section className="card" style={{ padding: 20 }} aria-label="Record a proof decision">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
              <h2 className="card-title" style={{ margin: 0, fontSize: 18 }}>
                {sel ? `Decision · v${sel.version}` : 'Decision'}
              </h2>
              {sel && statusChip(sel.status)}
            </div>

            {!sel ? (
              <div className="hint">Pick a proof on the left to record a decision.</div>
            ) : (
              <>
                <div className="cell-sub" style={{ marginBottom: 10 }}>
                  {dash(sel.project_name)} · {dash(sel.client_name)} · v{sel.version} · created {fmtFull(sel.created_at)}
                </div>
                <div className="cell-sub" style={{ marginBottom: 10, wordBreak: 'break-all' }}>
                  Watermarked PDF: {pdfLink(sel.watermarked_pdf_url)}
                </div>
                <label className="field">
                  <span className="lbl">Remark (sent as remarks)</span>
                  <input
                    autoComplete="off"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g. School name is spelt Greenfeild…"
                    aria-label="Remark"
                  />
                </label>
                <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    data-a11="1"
                    aria-disabled={busy ? true : undefined}
                    style={busy ? OFF : undefined}
                    onClick={() => (busy ? setError('Wait for the current write to finish.') : doReview(sel, 'approved'))}
                  >
                    <Icon name="check" size={14} />
                    Approve proof
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-a11="1"
                    aria-disabled={busy ? true : undefined}
                    style={busy ? OFF : undefined}
                    onClick={() =>
                      busy ? setError('Wait for the current write to finish.') : doReview(sel, 'changes_requested')
                    }
                  >
                    <Icon name="x" size={14} />
                    Request changes
                  </button>
                </div>
                <div className="hint" style={{ marginTop: 10 }}>
                  POST /proofs/:proofId/review is append-only (a new row in <code>proof_reviews</code>, then the proof
                  status). The prototype marks vendor approval read-only on the project workspace (:2783) — this card
                  records the vendor-side decision the live route allows, and says so.
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
