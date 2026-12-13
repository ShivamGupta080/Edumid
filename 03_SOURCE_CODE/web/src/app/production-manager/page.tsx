'use client';
import Icon from '@/components/Icon';

/**
 * Production Manager dashboard — M3 port of production_manager_console.html
 * dashboard view (Blueprint v2 §6.1 KPI strip). KPIs derive from a production
 * queue endpoint that does NOT exist yet — shown honestly as “—” (AGENTS.md:
 * no fabricated metrics). Reuse real api.ts endpoints when they land.
 */

type Kpi = {
  label: string; icon: string; compare: string; tone?: string;
};

const KPIS: Kpi[] = [
  { label: 'Ready to print', icon: 'inbox', compare: 'Ordered by vendor priority' },
  { label: 'Scheduled today', icon: 'calendar', compare: 'On today’s machine plan' },
  { label: 'Printing', icon: 'printer', compare: 'Live progress on the floor' },
  { label: 'QC pending', icon: 'checkCircle', compare: 'Awaiting disposition', tone: 'warn' },
  { label: 'Dispatch ready', icon: 'package', compare: 'QC-passed, not dispatched' },
  { label: 'Overdue (SLA)', icon: 'alert', compare: 'Past promised date', tone: 'danger' },
];

export default function PMDashboard() {
  return (
    <div>
      <div className="page-head pm-pagehead">
        <div>
          <h1>Production overview</h1>
          <p>Shop-floor summary from the real backend. The production-queue aggregate endpoint is still pending — KPI values shown honestly as “—”.</p>
        </div>
      </div>

      {/* M3 KPI strip — markup + classes from PM prototype (.pm-kpis/.kpi). */}
      <div className="pm-kpis">
        {KPIS.map((k) => (
          <div className="kpi" key={k.label}>
            <div className="kpi-top">
              <span className="kpi-icon"><Icon name={k.icon} size={19} /></span>
              {k.label}
            </div>
            <div className="kpi-value num">—</div>
            <div className="kpi-compare"><span>•</span> {k.compare}</div>
          </div>
        ))}
      </div>

      <section className="card" style={{ marginTop: 24 }}>
        <div className="card-title">Ready-to-print queue</div>
        <div className="empty">
          <Icon name="inbox" size={40} />
          <div className="empty-title">No production data yet</div>
          <div>The production-jobs list endpoint is still pending. No fabricated numbers — values will populate from the real backend when it lands.</div>
        </div>
      </section>
    </div>
  );
}
