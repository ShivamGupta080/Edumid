'use client';

/**
 * Staff role-switcher console views — the four personas' DASHBOARD screens,
 * ported faithfully from the OWNER-APPROVED prototype
 * 02_DESIGN/Web_Console/staff_console.html (STF_scrDesignerDash,
 * STF_scrAcctDash, STF_scrDataDash, STF_scrOpDash + the STF_dash scaffold,
 * STF_kpiStrip, STF_scopeCard).
 *
 * Hard rule (AGENTS.md): no fabricated / mock data. The prototype's mock rows
 * (JOB-26118, TPL-0412, IMP-2026-0230, STG-90425, ₹ figures, sparklines,
 * "▲ +18% vs prev day" compare lines) are intentionally NOT reproduced — they
 * would be invented. Probed against the LIVE backend with a staff token, the
 * only reachable data source is GET /public/catalog (shared EDUM_CATALOG);
 * every persona-scoped list (projects, proofs, corrections, invoices, refunds,
 * imports, photo batches, mapping profiles, stages, output, tickets) is 403 /
 * 404 for the staff role today. So each KPI shows a real derived value where
 * the catalogue genuinely provides one and an honest "—" otherwise, each list
 * block renders the prototype's `.empty` state with a truthful reason, and the
 * locked / withheld affordances (operator Start-print BR-083, scope card) are
 * reproduced exactly. When the backend exposes staff-scoped lists, the only
 * change needed is wiring the staffApi hooks — the structure stays.
 */

import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { getToken } from '@/lib/session';
import { staffApi } from '@/lib/api';
import { useStaff, type PersonaKey } from './console-context';

type CatalogItem = Awaited<ReturnType<typeof staffApi.catalogue>>['data'][number];

/* ------------------------------- constants ------------------------------- */

/** Persona metadata (subset needed on the dashboards) — mirrors layout.tsx. */
const PERSONA_NAME: Record<PersonaKey, string> = {
  designer: 'Designer / Pre-Press',
  accountant: 'Accountant / Billing Clerk',
  dataclerk: 'Data Clerk',
  operator: 'Machine Operator',
};
const PERSONA_SCOPE: Record<PersonaKey, string> = {
  designer: 'Assigned projects · web only',
  accountant: 'Assigned billing · web only',
  dataclerk: 'Bulk data + photo matching · web only',
  operator: 'Assigned batches · web / tablet',
};
const PERSONA_ORDER: PersonaKey[] = ['designer', 'accountant', 'dataclerk', 'operator'];

/* ------------------------------- helpers ------------------------------- */

function inr(n: number) {
  return '₹' + n.toLocaleString('en-IN');
}

/** The prototype's muted em-dash placeholder — an honest "no data". */
function Dash() {
  return <span className="cell-sub">—</span>;
}

function PageHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
    </div>
  );
}

/** The prototype's `.empty` block with a truthful reason. */
function Empty({ icon, title, hint }: { icon: string; title: string; hint: string }) {
  return (
    <div className="empty">
      <Icon name={icon} size={44} />
      <div className="empty-title">{title}</div>
      <div>{hint}</div>
    </div>
  );
}

const NO_STAFF_ENDPOINT =
  'The backend does not expose a staff-scoped list for this seat yet, so there is nothing to list. Nothing is simulated here — records appear once the staff-scope API is available.';

function NoEndpoint({ icon, title }: { icon: string; title: string }) {
  return <Empty icon={icon} title={`${title} — no staff-scope data yet`} hint={NO_STAFF_ENDPOINT} />;
}

/** Status chip (prototype STF_chip). Only used for statuses we can actually read. */
function Chip({ kind, label }: { kind: string; label: string }) {
  return (
    <span className={`chip ${kind}`}>
      <span className="dot"></span>
      {label}
    </span>
  );
}

/** Prototype STF_lockBtn — a withheld, disabled affordance with its reason. */
function LockBtn({ label, reason }: { label: string; reason: string }) {
  return (
    <button className="btn btn-sm btn-outline" disabled title={reason}>
      <Icon name="lock" size={16} />
      {label}
    </button>
  );
}

/** Honest note where the prototype shows a sparkline / "▲ vs prev day" trend
 *  (both fabricated in the mock) — we state the absence instead of inventing. */
function NoTrend() {
  return <div className="kpi-spark cell-sub">No staff-scope time-series endpoint</div>;
}

/** Shared KPI tile (prototype STF_kpi). `locked` renders a non-clickable tile. */
function Kpi({
  label,
  value,
  icon,
  nav,
  locked,
  onOpen,
}: {
  label: string;
  value: number | string | null;
  icon: string;
  nav?: string;
  locked?: boolean;
  onOpen?: () => void;
}) {
  const inner = (
    <>
      <div className="kpi-top">
        <div className="kpi-icon">
          <Icon name={icon} size={19} />
        </div>
        <span>{label}</span>
        {nav && !locked ? (
          <span className="kpi-go">
            <Icon name="arrowRight" size={16} />
          </span>
        ) : null}
      </div>
      <div className="kpi-value">{value == null ? <Dash /> : value}</div>
      <div className="kpi-compare"></div>
      <NoTrend />
    </>
  );
  if (nav && !locked) {
    return (
      <button
        type="button"
        className="kpi"
        onClick={onOpen}
        aria-label={`${label}: ${value == null ? 'no data' : value}. Open ${nav}`}
        title={`Open ${nav}`}
      >
        {inner}
      </button>
    );
  }
  return <div className="kpi">{inner}</div>;
}

function KpiStrip({ children }: { children: React.ReactNode }) {
  return <div className="grid-12" style={{ gap: '20px' }}>{children}</div>;
}

/* ------------------------------- data hooks ------------------------------- */

function useCatalog() {
  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let alive = true;
    staffApi
      .catalogue(token)
      .then((r) => alive && setItems(r.data ?? []))
      .catch((e) => alive && setError(e?.message || 'Failed to load catalogue'));
    return () => {
      alive = false;
    };
  }, []);
  return { items, error };
}

function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);
  return now;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/* ------------------------------- scope card ------------------------------- */

/** Prototype STF_scopeCard — what this seat can see, and what is withheld. */
function ScopeCard({ persona }: { persona: PersonaKey }) {
  return (
    <div className="card">
      <div className="card-head">
        <div>
          <div className="card-title">Your scope, and what is withheld</div>
          <div className="card-sub">
            Viewing as {PERSONA_NAME[persona]} · {PERSONA_SCOPE[persona]}
          </div>
        </div>
      </div>
      <div className="stf-scope-list">
        {PERSONA_ORDER.filter((k) => k !== persona).map((k) => (
          <div className="stf-scope-row" key={k}>
            <span className="p-ico">
              <Icon name={k === 'designer' ? 'layers' : k === 'accountant' ? 'wallet' : k === 'dataclerk' ? 'database' : 'printer'} size={16} />
            </span>
            <span className="s-name">{PERSONA_NAME[k]}</span>
            <span className="stf-ico-btn" title={`Switch via "View as"`} aria-label={`Switch to ${PERSONA_NAME[k]}`}>
              <Icon name="lock" size={16} />
            </span>
            <span className="s-reason">
              Withheld — {PERSONA_SCOPE[k]}. Use “View as” to switch persona (C73: each staff member sees only their own screens).
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------- DESIGNER ------------------------------- */

function DesignerDash() {
  const catalog = useCatalog();
  const now = useNow();
  // Real derived value: the shared catalogue is the artwork product library this
  // seat designs against. Operational counts (assigned projects / proofs /
  // corrections) have no staff-scoped endpoint — honest "—".
  const items = catalog.items;
  const catalogCount = items ? items.length : null;

  const dueLabel = now
    ? `period ${MONTHS[now.getMonth()]} ${now.getFullYear()}`
    : '—';

  return (
    <>
      <PageHead
        title="Designer / Pre-Press"
        sub="Consolidated staff console — you are viewing as Designer / Pre-Press. Only your own screens are listed in the sidebar (C73)."
      />
      <KpiStrip>
        <Kpi label="Assigned projects" value={null} icon="clipboard" nav="queue" />
        <Kpi label="Artwork tasks" value={null} icon="edit" nav="queue" />
        <Kpi label="Proof files to prepare" value={null} icon="fileText" nav="proofs" />
        <Kpi label="Correction tasks" value={null} icon="undo" />
        <Kpi label="Proofs awaiting Principal" value={null} icon="send" />
      </KpiStrip>

      <div className="grid-12" style={{ marginTop: '24px' }}>
        <div className="card span-8">
          <div className="card-head">
            <div>
              <div className="card-title">Artwork tasks — by deadline &amp; priority</div>
              <div className="card-sub">Assigned projects only — other designers’ jobs are not listed (C73)</div>
            </div>
            <button className="btn btn-sm btn-text card-action">View all</button>
          </div>
          <NoEndpoint icon="clipboard" title="Assigned artwork queue" />
        </div>
        <div className="card span-4">
          <div className="card-head">
            <div>
              <div className="card-title">Corrections from review</div>
              <div className="card-sub">Resolve and resubmit as a new version</div>
            </div>
          </div>
          <Empty
            icon="checkCircle"
            title="No open corrections"
            hint="Reviewer comments appear here once a staff-scoped corrections endpoint is available."
          />
        </div>

        <div className="card span-4" style={{ marginTop: '20px' }}>
          <div className="card-head">
            <div>
              <div className="card-title">Template library</div>
              <div className="card-sub">Shared artwork products this seat designs against</div>
            </div>
          </div>
          {catalog.error ? (
            <Empty icon="alert" title="Catalogue unavailable" hint={catalog.error} />
          ) : !items ? (
            <div className="cell-sub">Loading…</div>
          ) : (
            <div className="stat-list">
              <div className="stat-row">
                <span className="stat-label">Catalogue products</span>
                <span className="stat-val num">{catalogCount}</span>
              </div>
              {items.slice(0, 4).map((c) => (
                <div className="stat-row" key={c.id}>
                  <span className="stat-label">{c.name}</span>
                  <span className="stat-val num">{c.rate ? inr(c.rate) : <Dash />}</span>
                  <div className="cell-sub">{c.category} · {c.sku}</div>
                </div>
              ))}
            </div>
          )}
          <div className="banner info" style={{ marginTop: '16px' }}>
            <Icon name="info" size={20} />
            <div>
              <strong>Approved = immutable (BR-073)</strong>
              A material change needs a new version — the approved version is never edited.
            </div>
          </div>
        </div>

        <div className="card span-8" style={{ marginTop: '20px' }}>
          <div className="card-head">
            <div>
              <div className="card-title">Pre-press flow</div>
              <div className="card-sub">Steps 19.7 — template, binding, bleed / DPI, sample proof</div>
            </div>
          </div>
          <div className="banner info">
            <Icon name="info" size={20} />
            <div>
              <strong>Template select → variable bind → bleed / DPI → sample proof v1 → Principal approval</strong>
              You only ever see your own assigned projects in this seat.
            </div>
          </div>
          <div className="stf-kv-mini" style={{ marginTop: '12px' }}>
            <dt>Proofs awaiting Principal</dt>
            <dd className="num"><Dash /></dd>
            <dt>Current billing period</dt>
            <dd className="num">{dueLabel}</dd>
          </div>
        </div>

        <div className="span-12" style={{ marginTop: '20px' }}>
          <ScopeCard persona="designer" />
        </div>
      </div>
    </>
  );
}

/* ------------------------------ ACCOUNTANT ------------------------------ */

function AccountantDash() {
  const catalog = useCatalog();
  const now = useNow();
  const items = catalog.items;
  // Real derived value: the shared catalogue is the price list this seat bills
  // against. Invoice / refund / ledger figures have no staff-scoped endpoint.
  const billable = items ? items.filter((c) => typeof c.rate === 'number') : null;
  const period = now ? `${MONTHS[now.getMonth()]} ${now.getFullYear()}` : '—';

  return (
    <>
      <PageHead
        title="Accountant / Billing Clerk"
        sub="Consolidated staff console — you are viewing as Accountant / Billing Clerk. Only your own screens are listed in the sidebar (C73)."
      />
      <KpiStrip>
        <Kpi label="Outstanding" value={null} icon="receipt" nav="invoices" />
        <Kpi label="Received (YTD)" value={null} icon="creditCard" nav="invoices" />
        <Kpi label="Refunds pending" value={null} icon="undo" nav="refunds" />
        <Kpi label="Partial 50/50 invoices" value={null} icon="percent" nav="invoices" />
        <Kpi label="Current period" value={period} icon="calendar" nav="periods" />
        <Kpi label="Client ledgers" value={null} icon="users" nav="periods" />
      </KpiStrip>

      <div className="grid-12" style={{ marginTop: '24px' }}>
        <div className="card span-8">
          <div className="card-head">
            <div>
              <div className="card-title">Open invoices (assigned billing)</div>
              <div className="card-sub">
                Issued invoices are never silently overwritten — corrections use credit notes / adjustment entries (C85)
              </div>
            </div>
            <button className="btn btn-sm btn-text card-action">View all</button>
          </div>
          <NoEndpoint icon="receipt" title="Invoice ledger" />
        </div>

        <div className="card span-4">
          <div className="card-head">
            <div>
              <div className="card-title">Period {period}</div>
              <div className="card-sub">Open — closing is irreversible (C85)</div>
            </div>
          </div>
          <dl className="stf-kv-mini">
            <dt>Invoiced</dt>
            <dd className="num"><Dash /></dd>
            <dt>Received</dt>
            <dd className="num"><Dash /></dd>
            <dt>Refunds</dt>
            <dd className="num"><Dash /></dd>
          </dl>
          <div className="banner warn" style={{ marginTop: '16px' }}>
            <Icon name="alert" size={20} />
            <div>
              <strong>Period close needs confirmation</strong>
              Once closed the period is read-only; corrections go through an adjustment entry only (C85).
            </div>
          </div>
          <div style={{ marginTop: '14px' }}>
            {/* Closing is a guarded, irreversible write — no staff-scope write
                endpoint is wired, so the action stays withheld rather than faked. */}
            <LockBtn label="Close period (guarded)" reason="Period close is irreversible (C85) and is not enabled without a staff-scope write endpoint." />
          </div>
        </div>

        <div className="card span-12" style={{ marginTop: '20px' }}>
          <div className="card-head">
            <div>
              <div className="card-title">Billable catalogue (live)</div>
              <div className="card-sub">Shared EDUM_CATALOG price list — margins are never shown to the client (BR-095)</div>
            </div>
          </div>
          {catalog.error ? (
            <Empty icon="alert" title="Catalogue unavailable" hint={catalog.error} />
          ) : !billable ? (
            <div className="cell-sub">Loading…</div>
          ) : (
            <div className="stat-list">
              {billable.slice(0, 8).map((c) => (
                <div className="stat-row" key={c.id}>
                  <span className="stat-label">{c.name}</span>
                  <span className="stat-val num">{typeof c.rate === 'number' ? inr(c.rate) : <Dash />}</span>
                  <div className="cell-sub">{c.category} · {c.sku}{c.unit ? ` · per ${c.unit}` : ''}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="span-12" style={{ marginTop: '20px' }}>
          <ScopeCard persona="accountant" />
        </div>
      </div>
    </>
  );
}

/* ------------------------------ DATA CLERK ------------------------------ */

function DataclerkDash() {
  return (
    <>
      <PageHead
        title="Data Clerk"
        sub="Consolidated staff console — you are viewing as Data Clerk. Only your own screens are listed in the sidebar (C73)."
      />
      <KpiStrip>
        <Kpi label="Imports running" value={null} icon="upload" nav="import" />
        <Kpi label="Rows accepted (24h)" value={null} icon="checkCircle" nav="batches" />
        <Kpi label="Rows rejected (24h)" value={null} icon="download" nav="batches" />
        <Kpi label="Photos matched" value={null} icon="image" nav="photos" />
        <Kpi label="AI needs review" value={null} icon="alert" nav="photos" />
        <Kpi label="Mapping profiles" value={null} icon="sliders" nav="profiles" />
      </KpiStrip>

      <div className="grid-12" style={{ marginTop: '24px' }}>
        <div className="card span-6">
          <div className="card-head">
            <div>
              <div className="card-title">Import batches (19.4)</div>
              <div className="card-sub">Chunked background jobs with progress + idempotency</div>
            </div>
            <button className="btn btn-sm btn-text card-action">New import</button>
          </div>
          <NoEndpoint icon="database" title="Import batches" />
        </div>

        <div className="card span-6">
          <div className="card-head">
            <div>
              <div className="card-title">Photo matching (19.5)</div>
              <div className="card-sub">Admission No → Roll No · AI queue states</div>
            </div>
            <button className="btn btn-sm btn-text card-action">Open</button>
          </div>
          <NoEndpoint icon="image" title="Photo batches" />
        </div>

        <div className="span-12" style={{ marginTop: '20px' }}>
          <ScopeCard persona="dataclerk" />
        </div>
      </div>
    </>
  );
}

/* ---------------------------- FIELD OPERATOR ---------------------------- */

function NnlCol({ cls, title, empty }: { cls: string; title: string; empty: boolean }) {
  return (
    <div className={`stf-nnl-col ${cls}`}>
      <div className="nnl-h">{title} · 0</div>
      {empty ? <div className="nnl-s">— none —</div> : null}
    </div>
  );
}

function OperatorDash() {
  return (
    <>
      <PageHead
        title="Machine Operator"
        sub="Consolidated staff console — you are viewing as Machine Operator. Only your own screens are listed in the sidebar (C73)."
      />
      <KpiStrip>
        <Kpi label="Assigned tasks" value={null} icon="factory" nav="stages" />
        <Kpi label="In progress" value={null} icon="play" nav="stages" />
        <Kpi label="Completed today" value={null} icon="checkCircle" nav="output" />
        <Kpi label="Open issues" value={null} icon="alert" nav="stages" />
        <Kpi label="Start print" value="Locked" icon="lock" locked />
      </KpiStrip>

      <div className="grid-12" style={{ marginTop: '24px' }}>
        <div className="card span-12">
          <div className="card-head">
            <div>
              <div className="card-title">My tasks — Now / Next / Later</div>
              <div className="card-sub">
                Assigned by the Production Manager · max three actions per screen · type ≥ 18 px for task data (Ch16)
              </div>
            </div>
            <button className="btn btn-sm btn-text card-action">View all tasks</button>
          </div>
          <div className="stf-nnl">
            <NnlCol cls="now" title="Now" empty />
            <NnlCol cls="" title="Next" empty />
            <NnlCol cls="" title="Later" empty />
          </div>
        </div>

        <div className="card span-4">
          <div className="card-head">
            <div>
              <div className="card-title">Print control</div>
              <div className="card-sub">Production floor machine operator</div>
            </div>
          </div>
          <div className="banner warn">
            <Icon name="lock" size={20} />
            <div>
              <strong>Start print is withheld</strong>
              Only the Production Manager starts printing — the operator assists (BR-083).
            </div>
          </div>
          <div style={{ marginTop: '14px' }}>
            <LockBtn label="Start printing" reason="Only the Production Manager starts printing (BR-083)" />
          </div>
          <div className="card-head" style={{ marginTop: '18px' }}>
            <div>
              <div className="card-title">Above your authority</div>
              <div className="card-sub">Withheld — request only</div>
            </div>
          </div>
          <div className="filter-row" style={{ marginTop: '10px' }}>
            <LockBtn label="Approve reprint" reason="Reprint approval sits with the Vendor / Admin on the reprint request (Ch30)" />
          </div>
          <div className="filter-row" style={{ marginTop: '8px' }}>
            <LockBtn label="Set task priority" reason="Priority is set by the Production Manager — the operator records issues only (Ch16)" />
          </div>
          <div className="banner info" style={{ marginTop: '16px' }}>
            <Icon name="info" size={20} />
            <div>
              <strong>Offline tolerant (Ch30 #21)</strong>
              On shop-floor Wi-Fi, quantity entries queue and sync when the network returns — duplicate entries are blocked.
            </div>
          </div>
        </div>

        <div className="span-12" style={{ marginTop: '20px' }}>
          <ScopeCard persona="operator" />
        </div>
      </div>
    </>
  );
}

/* ------------------------------- switch ------------------------------- */

export default function StaffPage() {
  const { persona } = useStaff();
  if (persona === 'accountant') return <AccountantDash key="accountant" />;
  if (persona === 'dataclerk') return <DataclerkDash key="dataclerk" />;
  if (persona === 'operator') return <OperatorDash key="operator" />;
  return <DesignerDash key="designer" />;
}
