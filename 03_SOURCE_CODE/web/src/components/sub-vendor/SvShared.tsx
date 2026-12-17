'use client';

import Icon from '@/components/Icon';

/**
 * Sub Vendor console shared pieces — ported from sub_vendor_console.html
 * (SV_pageHead / SV_kpi / SV_locked / SV_banner / SV_empty / SV_filterNote).
 * Honest-rule: a `pending` KPI renders "—" (no fabricated metric); a
 * `FlagNote` names the missing backend endpoint rather than mocking data.
 */

export function SvPageHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-head">
      <div className="grow">
        <h1>{title}</h1>
        <p className="cell-sub">{sub}</p>
      </div>
      {action && <div className="head-actions">{action}</div>}
    </div>
  );
}

export function SvKpi({
  label,
  icon,
  value,
  compare,
  pending,
}: {
  label: string;
  icon: string;
  value: string;
  compare: string;
  pending?: boolean;
}) {
  return (
    <div className="kpi">
      <div className="kpi-top">
        <span className="kpi-icon"><Icon name={icon} size={19} /></span>
        {label}
      </div>
      <div className="kpi-value num" style={pending ? { color: 'var(--outline)' } : undefined}>
        {pending ? '—' : value}
      </div>
      <div className="kpi-compare"><span>•</span> {compare}</div>
    </div>
  );
}

/** A locked capability with the reason + who holds it (SV_locked). */
export function SvLocked({ title, reason, who }: { title: string; reason: string; who: string }) {
  return (
    <div className="sv-locked">
      <div className="r-name">
        <Icon name="lock" size={16} /> {title}
      </div>
      <div className="r-sub">{reason}</div>
      <span className="chip">{who}</span>
    </div>
  );
}

/** A short warning/info banner (SV_banner). */
export function SvBanner({ tone, title, body }: { tone: 'warn' | 'info' | 'success'; title: string; body: string }) {
  return (
    <div className={`banner ${tone}`}>
      <Icon name={tone === 'warn' ? 'alert' : tone === 'success' ? 'checkCircle' : 'info'} size={18} />
      <div className="grow">
        <strong>{title}</strong>
        <div className="cell-sub">{body}</div>
      </div>
    </div>
  );
}

/** Honest empty state + a note naming what is missing (never mock data). */
export function SvFlagged({
  icon = 'info',
  title,
  note,
}: {
  icon?: string;
  title: string;
  note: string;
}) {
  return (
    <div className="card">
      <div className="empty">
        <Icon name={icon} size={40} />
        <div className="empty-title">{title}</div>
        <div>{note}</div>
      </div>
    </div>
  );
}

/** A KPI-tile filter note (SV_filterNote). */
export function SvFilterNote({ filter, onClear }: { filter: string; onClear?: () => void }) {
  if (!filter) return null;
  return (
    <div className="sv-confirm">
      <Icon name="filter" size={16} />
      <span className="grow">
        Filtered from a dashboard KPI: <strong>{filter}</strong> · my own scope only
      </span>
      {onClear && (
        <button type="button" className="btn btn-sm btn-text" onClick={onClear}>
          Clear filter
        </button>
      )}
    </div>
  );
}

/** Sum the per-class roster counts returned by GET /clients/:id/students/roster-counts. */
export function sumRoster(
  rc: { data?: { student_count: string | number }[] } | null | undefined,
): number {
  return (rc?.data ?? []).reduce((a, r) => a + (Number(r.student_count) || 0), 0);
}

/** Run an async fn over items with bounded concurrency — never flood the DB pool. */
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, i: number) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** A status chip carrying a Material tone (SV_chip). */
export function SvChip({ tone, children }: { tone?: string; children: React.ReactNode }) {
  return <span className={`chip ${tone ?? ''}`.trim()}>{children}</span>;
}

/** Back affordance of an in-page drill (SV_backBtn). */
export function SvBack({ label, onBack }: { label: string; onBack: () => void }) {
  return (
    <button type="button" className="btn btn-sm btn-text sv-back" onClick={onBack}>
      <Icon name="arrowLeft" size={16} /> {label}
    </button>
  );
}

/** Detail head of a drilled record (SV_detailHead). */
export function SvDetailHead({
  icon,
  name,
  code,
  status,
  statusTone,
}: {
  icon: string;
  name: string;
  code: string;
  status: string;
  statusTone?: string;
}) {
  return (
    <div className="sv-detail-head">
      <span className="sv-detail-ic"><Icon name={icon} size={22} /></span>
      <div className="grow">
        <div className="sv-detail-name"><h1>{name}</h1></div>
        <div className="sv-detail-code">{code}</div>
      </div>
      <SvChip tone={statusTone}>{status}</SvChip>
    </div>
  );
}

/** Key/value rows (SV_kvRows) — every value is a real field or "—". */
export function SvKv({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="kv">
      {rows.map(([k, v], i) => (
        <div key={`${k}-${i}`} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Stage stepper (SV_stepper) — current stage highlighted, past stages done. */
export function SvStepper({ stages, current }: { stages: readonly string[]; current: number }) {
  return (
    <div className="sv-stepper">
      {stages.map((s, i) => (
        <div className={`sv-step${i === current ? ' cur' : i < current ? ' done' : ''}`} key={s}>
          <span className="sv-step-dot" />
          <span className="sv-step-label">{s}</span>
        </div>
      ))}
    </div>
  );
}

/** Two-step confirm bar (SV_confirmBar) — the prototype never writes on one click. */
export function SvConfirmBar({
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  busy,
}: {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  return (
    <div className="sv-confirm">
      <Icon name="alert" size={16} />
      <span className="grow">{message}</span>
      <button type="button" className="btn btn-sm btn-text" onClick={onCancel} disabled={busy}>Undo</button>
      <button type="button" className="btn btn-sm btn-primary" onClick={onConfirm} disabled={busy}>
        {busy ? 'Working…' : confirmLabel}
      </button>
    </div>
  );
}

/** A whole route rendered as an honest placeholder (no 404, no mock). */
export function SvPlaceholder({
  title,
  sub,
  icon = 'info',
  note,
  locked,
}: {
  title: string;
  sub: string;
  icon?: string;
  note: string;
  locked?: { title: string; reason: string; who: string }[];
}) {
  return (
    <div>
      <SvPageHead title={title} sub={sub} />
      <div className="sv-stack" style={{ marginTop: 20 }}>
        <SvFlagged icon={icon} title={`${title} not available for sub-vendor scope yet`} note={note} />
        {locked && (
          <div className="card">
            <div className="card-head"><div className="card-title">Role boundary</div></div>
            <div className="sv-stack" style={{ gap: 12, padding: '0 16px 16px' }}>
              {locked.map((l) => (
                <SvLocked key={l.title} title={l.title} reason={l.reason} who={l.who} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ helpers
 * Shared by the finance/commission/reprint/support/design/settings screens.
 * Honest-rule: a missing value renders "—", never a 0 and never a sample.
 * ---------------------------------------------------------------------- */

/** ₹ formatting for a real number; null/undefined/NaN renders "—". */
export function inr(n: number | string | null | undefined): string {
  if (n === null || n === undefined || n === '') return '—';
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  return `₹${v.toLocaleString('en-IN')}`;
}

/** Short date from an ISO timestamp; missing/invalid renders "—". */
export function svDate(ts: string | null | undefined): string {
  if (!ts) return '—';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * The real reason a call failed — HTTP status + server message. Used so a 403
 * (permission gap) and a 404 (route not deployed) are shown as they are, never
 * swallowed into an empty state.
 */
export function reasonOf(e: unknown): { status?: number; code?: string; message: string } {
  const err = e as { status?: number; code?: string; message?: string };
  return {
    status: err?.status,
    code: err?.code,
    message: err?.message || 'Request failed',
  };
}

/** A section heading + count chip (SV_tableHead). */
export function SvTableHead({
  title,
  chip,
  tone,
}: {
  title: string;
  chip?: React.ReactNode;
  tone?: string;
}) {
  return (
    <div className="sv-table-head">
      <h2>{title}</h2>
      {chip !== undefined && <span className={`chip ${tone ?? 'primary'}`.trim()}>{chip}</span>}
    </div>
  );
}

/** Prototype tabs (.tabs / .tab) — active tab is the current view. */
export function SvTabs<T extends string>({
  tabs,
  current,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  current: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="tabs sv-fin-tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === current}
          className={`tab${t.id === current ? ' active' : ''}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
