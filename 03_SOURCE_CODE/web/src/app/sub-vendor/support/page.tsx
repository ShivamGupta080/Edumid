'use client';

import { useEffect, useMemo, useState } from 'react';
import { svFinanceApi, type SvTicket } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  reasonOf,
  svDate,
} from '@/components/sub-vendor/SvShared';

/**
 * Support — port of sub_vendor_console.html SV_screenSupport, wired to the REAL
 * GET /vendor/tickets (vendor.controller.ts → VendorService.tickets, C37/C53:
 * complaints ASSIGNED to this vendor for a client it owns or services).
 *
 * NOTE the deployment state: this route is in the working tree and answers 200
 * on the local backend (127.0.0.1:3010) but is NOT deployed to Railway yet, so
 * the live console gets 404 — that is surfaced verbatim, never as "no tickets".
 *
 * SLA is computed from real fields only: `resolution_by` vs now (overdue) and
 * the same day (due today). No SLA field is invented.
 */

const STATUS_TONE: Record<string, string> = {
  open: 'warn',
  in_progress: 'info',
  pending: 'info',
  pending_user: 'warn',
  escalated: 'danger',
  resolved: 'success',
  closed: '',
};

type Filter = 'all' | 'overdue' | 'due' | string;

function slaOf(t: SvTicket) {
  if (!t.resolution_by) return { label: '—', tone: '' };
  const due = new Date(t.resolution_by);
  if (Number.isNaN(due.getTime())) return { label: '—', tone: '' };
  const now = new Date();
  if (t.resolved_at || t.closed_at) return { label: svDate(t.resolution_by), tone: '' };
  if (due.getTime() < now.getTime()) return { label: `Overdue · ${svDate(t.resolution_by)}`, tone: 'danger' };
  if (due.toDateString() === now.toDateString()) return { label: `Due today · ${svDate(t.resolution_by)}`, tone: 'warn' };
  return { label: svDate(t.resolution_by), tone: 'info' };
}

export default function SVSupportPage() {
  const [tickets, setTickets] = useState<SvTicket[]>([]);
  const [reason, setReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<{ status?: number; message: string } | null>(null);
  const [f, setF] = useState<Filter>('all');
  const [q, setQ] = useState('');

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setErr({ message: 'Not signed in.' });
      setLoading(false);
      return;
    }
    svFinanceApi
      .tickets(token)
      .then((r) => {
        setTickets(r.data ?? []);
        setReason(r.meta?.reason ?? null);
      })
      .catch((e) => setErr(reasonOf(e)))
      .finally(() => setLoading(false));
  }, []);

  const statuses = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach((t) => t.status && set.add(t.status));
    return Array.from(set).sort();
  }, [tickets]);

  const counts = useMemo(() => {
    const now = new Date();
    let overdue = 0;
    let due = 0;
    for (const t of tickets) {
      if (t.resolved_at || t.closed_at || !t.resolution_by) continue;
      const d = new Date(t.resolution_by);
      if (Number.isNaN(d.getTime())) continue;
      if (d.getTime() < now.getTime()) overdue += 1;
      else if (d.toDateString() === now.toDateString()) due += 1;
    }
    const byStatus: Record<string, number> = {};
    tickets.forEach((t) => {
      const k = t.status ?? 'unknown';
      byStatus[k] = (byStatus[k] ?? 0) + 1;
    });
    return { overdue, due, byStatus };
  }, [tickets]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const now = new Date();
    return tickets.filter((t) => {
      if (f === 'overdue') {
        if (t.resolved_at || t.closed_at || !t.resolution_by) return false;
        const d = new Date(t.resolution_by);
        if (Number.isNaN(d.getTime()) || d.getTime() >= now.getTime()) return false;
      } else if (f === 'due') {
        if (t.resolved_at || t.closed_at || !t.resolution_by) return false;
        const d = new Date(t.resolution_by);
        if (Number.isNaN(d.getTime()) || d.toDateString() !== now.toDateString()) return false;
      } else if (f !== 'all' && t.status !== f) {
        return false;
      }
      if (!needle) return true;
      const hay = [t.subject, t.client_name, t.status, t.priority, t.id, t.response_by, t.resolution_by]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [tickets, f, q]);

  const notDeployed = err?.status === 404;

  return (
    <div>
      <SvPageHead
        title="Support"
        sub="My own + scoped support tickets · I can reply and escalate in scope; assign / resolve / close are staff actions (locked)."
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        {err && (
          <div className={`banner ${notDeployed ? 'warn' : 'danger'}`}>
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>
                {notDeployed
                  ? 'GET /vendor/tickets is not deployed to the live backend yet (404)'
                  : 'GET /vendor/tickets failed'}
              </strong>
              <div className="cell-sub">
                {err.message}
                {notDeployed
                  ? ' — the route exists in the working tree and answers 200 on the local backend (127.0.0.1:3010); nothing is shown as “0 tickets” until it is deployed.'
                  : ''}
              </div>
            </div>
          </div>
        )}

        <div className="filter-row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className={`chip${f === 'all' ? ' primary' : ''}`} onClick={() => setF('all')}>
            All · {tickets.length}
          </button>
          {statuses.map((s) => (
            <button
              key={s}
              type="button"
              className={`chip${f === s ? ' primary' : ''}`}
              onClick={() => setF(s)}
            >
              {s.replace(/_/g, ' ')} · {counts.byStatus[s] ?? 0}
            </button>
          ))}
          <button type="button" className={`chip${f === 'due' ? ' primary' : ''}`} onClick={() => setF('due')}>
            <Icon name="clock" size={13} /> SLA due today · {counts.due}
          </button>
          <button type="button" className={`chip${f === 'overdue' ? ' primary' : ''}`} onClick={() => setF('overdue')}>
            <Icon name="alertCircle" size={13} /> Overdue · {counts.overdue}
          </button>
        </div>

        <div className="sv-ord-toolbar">
          <div className="sv-ord-search">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search ID, subject, client, priority…"
              aria-label="Search tickets"
              autoComplete="off"
            />
          </div>
          <span className="chip primary">{tickets.length} my tickets</span>
          {counts.overdue > 0 && <span className="chip danger">{counts.overdue} overdue</span>}
        </div>

        {loading ? (
          <div className="card">
            <div className="empty">
              <Icon name="messageSquare" size={40} />
              <div className="empty-title">Loading…</div>
            </div>
          </div>
        ) : list.length === 0 ? (
          <div className="card">
            <div className="empty">
              <Icon name="messageSquare" size={40} />
              <div className="empty-title">
                {err ? 'Tickets could not be read' : 'No tickets match'}
              </div>
              <div>
                {err
                  ? 'See the banner above — the endpoint did not return data, so no row is shown.'
                  : reason
                    ? `GET /vendor/tickets returned data:null · reason “${reason}”.`
                    : 'Adjust the filter or search.'}
              </div>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Client</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Owner</th>
                  <th>SLA</th>
                  <th>Reopened</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {list.map((t) => {
                  const sla = slaOf(t);
                  return (
                    <tr key={t.id}>
                      <td>
                        <div className="cell-main">{t.subject ?? '—'}</div>
                        <div className="cell-sub num">{t.id.slice(0, 8)}</div>
                      </td>
                      <td>{t.client_name ?? '—'}</td>
                      <td className="cell-sub">{t.priority ?? '—'}</td>
                      <td>
                        <SvChip tone={STATUS_TONE[t.status ?? '']}>
                          {(t.status ?? '—').replace(/_/g, ' ')}
                        </SvChip>
                      </td>
                      <td className="cell-sub">
                        {t.resolution_by ? `resolve by ${svDate(t.resolution_by)}` : t.response_by ? `respond by ${svDate(t.response_by)}` : '—'}
                      </td>
                      <td>
                        <SvChip tone={sla.tone}>{sla.label}</SvChip>
                      </td>
                      <td className="num cell-sub">{t.reopen_count}</td>
                      <td className="cell-sub num">{svDate(t.updated_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <SvBanner
          tone="info"
          title="Staff controls are locked for me"
          body="As a Sub Vendor I reply and escalate in scope. Assigning, resolving and closing are Support Executive / staff actions — there is no vendor-side create/assign/close route."
        />
        <SvLocked
          title="Create a ticket from this console"
          reason="Tickets are raised school-side (complaints routes are @RequireScope('client')); GET /vendor/tickets is a read of complaints assigned to me. No vendor-side create route exists."
          who="School raises the ticket"
        />
        <div className="hint">
          Source: GET /vendor/tickets — real rows only. SLA labels are computed from `resolution_by` / `resolved_at`
          (no SLA field is invented). Amounts are not part of this payload.
        </div>
      </div>
    </div>
  );
}
