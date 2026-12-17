'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvBack,
  SvDetailHead,
  SvKv,
  SvStepper,
  sumRoster,
  mapLimit,
} from '@/components/sub-vendor/SvShared';

/**
 * Projects — port of sub_vendor_console.html SV_screenProjects (cards + stepper
 * + drill), wired to REAL vendor-scoped reads:
 *   GET /vendor/projects  · GET /vendor/quotes · GET /vendor/proofs
 *   GET /vendor/print-jobs · GET /clients + /clients/:id/students/roster-counts
 *
 * The stage is DERIVED from those real records (never invented): an order in
 * scope ⇒ Ready for Print Order, an approved proof ⇒ Proof Approved, a proof
 * with changes_requested ⇒ Proof Rework, any proof ⇒ Proof Sent, an active
 * project ⇒ Data Collection, otherwise Draft. projects.status only carries
 * draft|active|approved, so the stepper never claims a stage the data does not
 * support.
 */

interface Project {
  id: string;
  client_id: string | null;
  client_name: string | null;
  name: string | null;
  product_kind: string | null;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
}
interface Quote {
  id: string;
  project_id: string | null;
  status: string | null;
  total_amount: number | null;
  currency: string;
  version: number;
  created_at: string | null;
}
interface Proof {
  id: string;
  project_id: string | null;
  status: string | null;
  version: number;
  watermarked_pdf_url: string | null;
  created_at: string | null;
}
interface PrintJob {
  order_id: string;
  order_no: string | null;
  status: string | null;
  project_id: string | null;
  job_count: number;
}

const STAGES = [
  'Draft',
  'Data Collection',
  'Design',
  'Proof Sent',
  'Proof Rework',
  'Proof Approved',
  'Ready for Print Order',
] as const;

const STAGE_TONE = ['', 'info', 'info', 'info', 'warn', 'success', 'success'];

function fmt(ts: string | null) {
  if (!ts) return '—';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}

export default function SVProjectsPage() {
  const [rows, setRows] = useState<Project[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [studentsByClient, setStudentsByClient] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const [pj, q, pr, jb] = await Promise.all([
          subVendorApi.projects(token),
          subVendorApi.quotes(token).catch(() => ({ data: [] as Quote[] })),
          subVendorApi.proofs(token).catch(() => ({ data: [] as Proof[] })),
          subVendorApi.printJobs(token).catch(() => ({ data: [] as PrintJob[] })),
        ]);
        setRows(pj.data ?? []);
        setQuotes(q.data ?? []);
        setProofs(pr.data ?? []);
        setJobs(jb.data ?? []);
        setLoading(false);
        // Per-client roster size (bounded concurrency — never floods the pool).
        const cl = await subVendorApi.listClients(token);
        const ids = (cl.data ?? []).map((c) => c.id);
        const counts: Record<string, number> = {};
        await mapLimit(ids, 4, async (id) => {
          try {
            const rc = await subVendorApi.rosterCounts(token, id);
            counts[id] = sumRoster(rc);
          } catch {
            /* honest: no count → "—" */
          }
          return id;
        });
        setStudentsByClient(counts);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load projects');
        setLoading(false);
      }
    })();
  }, []);

  /** Real-record derived stage for one project. */
  const stageOf = useMemo(() => {
    return (p: Project): number => {
      if (jobs.some((j) => j.project_id === p.id)) return 6;
      const pr = proofs.filter((x) => x.project_id === p.id);
      if (pr.some((x) => x.status === 'approved')) return 5;
      if (pr.some((x) => x.status === 'changes_requested')) return 4;
      if (pr.length) return 3;
      if (p.status === 'active' || p.status === 'approved') return 1;
      return 0;
    };
  }, [jobs, proofs]);

  const detail = open ? rows.find((p) => p.id === open) ?? null : null;

  if (detail) {
    const stage = stageOf(detail);
    const pq = quotes.filter((q) => q.project_id === detail.id);
    const pp = proofs.filter((x) => x.project_id === detail.id);
    const pj = jobs.filter((j) => j.project_id === detail.id);
    return (
      <div>
        <SvBack label="Back to Projects" onBack={() => setOpen(null)} />
        <SvDetailHead
          icon="layers"
          name={detail.name ?? 'Project'}
          code={`${detail.id} · ${detail.client_name ?? '—'} · product ${detail.product_kind ?? '—'}`}
          status={STAGES[stage]}
          statusTone={STAGE_TONE[stage]}
        />
        <div className="sv-stack" style={{ marginTop: 20 }}>
          <SvStepper stages={STAGES} current={stage} />
          <div className="grid-12">
            <div className="card span-6">
              <div className="card-head"><div className="card-title">Project facts</div></div>
              <SvKv
                rows={[
                  ['Project', <span className="num" key="id">{detail.id}</span>],
                  ['Client', detail.client_name ?? '—'],
                  ['Product', detail.product_kind ?? '—'],
                  ['Status (DB)', <SvChip key="st" tone={detail.status === 'approved' ? 'success' : detail.status === 'active' ? 'info' : ''}>{detail.status ?? '—'}</SvChip>],
                  ['Students on roster', studentsByClient[detail.client_id ?? ''] != null ? String(studentsByClient[detail.client_id ?? '']) : '—'],
                  ['Created', <span className="num" key="cr">{fmt(detail.created_at)}</span>],
                  ['Updated', <span className="num" key="up">{fmt(detail.updated_at)}</span>],
                ]}
              />
            </div>
            <div className="card span-6">
              <div className="card-head"><div className="card-title">Linked records (real)</div></div>
              <SvKv
                rows={[
                  ['Quotes', pq.length ? `${pq.length} · latest v${Math.max(...pq.map((q) => q.version))} ${pq[0].status ?? '—'}` : '—'],
                  ['Proofs', pp.length ? `${pp.length} · ${pp.map((x) => `v${x.version} ${x.status ?? '—'}`).join(', ')}` : '—'],
                  ['Print orders', pj.length ? pj.map((j) => j.order_no ?? j.order_id).join(', ') : '—'],
                ]}
              />
              <div className="filter-row" style={{ marginTop: 14 }}>
                {stage === 6 ? (
                  <Link className="btn btn-sm btn-primary" href="/sub-vendor/orders">Create print order</Link>
                ) : (
                  <Link className="btn btn-sm btn-tonal" href="/sub-vendor/proof">Continue proof</Link>
                )}
                <Link className="btn btn-sm btn-outline" href="/sub-vendor/data">Data &amp; photos</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <SvPageHead
        title="Projects"
        sub="One ID-card project per client · state machine Draft → Data Collection → Design → Proof Sent → Proof Rework → Proof Approved → Ready for Print Order."
      />

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}

      {loading ? (
        <div className="card" style={{ marginTop: 20 }}><div className="empty"><Icon name="layers" size={40} /><div className="empty-title">Loading…</div></div></div>
      ) : rows.length === 0 ? (
        <div className="card" style={{ marginTop: 20 }}>
          <div className="empty">
            <Icon name="layers" size={40} />
            <div className="empty-title">No projects yet</div>
            <div>GET /vendor/projects returned an empty list for my vendor (owner OR servicing, C53).</div>
          </div>
        </div>
      ) : (
        <div className="sv-stack" style={{ marginTop: 20 }}>
          {rows.map((p) => {
            const stage = stageOf(p);
            const students = studentsByClient[p.client_id ?? ''];
            return (
              <div
                className="card sv-card-drill"
                key={p.id}
                role="button"
                tabIndex={0}
                aria-label={`Open project ${p.id}`}
                onClick={() => setOpen(p.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setOpen(p.id);
                }}
              >
                <div className="card-head">
                  <div>
                    <div className="card-title">{p.client_name ?? 'Project'}</div>
                    <div className="card-sub num">
                      {p.id} · {students != null ? `${students} students` : '— students'} · updated {fmt(p.updated_at)}
                    </div>
                  </div>
                  <span className={`card-action chip ${STAGE_TONE[stage]}`.trim()}>{STAGES[stage]}</span>
                </div>
                <SvStepper stages={STAGES} current={stage} />
                <div className="cell-sub" style={{ marginTop: 10 }}>
                  {p.name ?? '—'} · product {p.product_kind ?? '—'}
                </div>
                <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {stage === 6 ? (
                    <Link className="btn btn-sm btn-primary" href="/sub-vendor/orders" onClick={(e) => e.stopPropagation()}>
                      Create print order
                    </Link>
                  ) : (
                    <Link className="btn btn-sm btn-tonal" href="/sub-vendor/proof" onClick={(e) => e.stopPropagation()}>
                      Continue proof
                    </Link>
                  )}
                  <Link className="btn btn-sm btn-outline" href="/sub-vendor/data" onClick={(e) => e.stopPropagation()}>
                    Data &amp; photos
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <SvBanner
          tone="info"
          title="Own scope only (BR-004)"
          body="Only projects under clients I own or service are listed — no parent or sibling vendor data."
        />
      </div>
    </div>
  );
}
