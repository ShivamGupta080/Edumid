'use client';
import Icon from '@/components/Icon';

/**
 * Sub Vendor dashboard — M3 port of sub_vendor_console.html dashboard view.
 * KPIs derive from endpoints that are not yet surfaced for sub-vendor scope —
 * shown honestly as “—” (AGENTS.md: no fabricated metrics).
 */

const KPIS = [
  { label: 'My School', icon: 'school', compare: 'My School only (BR-004)' },
  { label: 'Active projects', icon: 'layers', compare: 'Projects in progress' },
  { label: 'Incomplete records', icon: 'userCheck', compare: 'Students / photos unmatched' },
  { label: 'Pending corrections', icon: 'alert', compare: 'AI batches needing review' },
  { label: 'Orders / production', icon: 'printer', compare: 'Orders in my scope' },
  { label: 'Delivery pending', icon: 'truck', compare: 'Not yet dispatched' },
];

export default function SVDashboard() {
  return (
    <div>
      <div className="page-head pm-pagehead">
        <div>
          <h1>Sub Vendor overview</h1>
          <p>Sub-vendor scope summary from the real backend. Sub-vendor aggregate endpoints are still pending — KPI values shown honestly as “—”.</p>
        </div>
      </div>

      {/* M3 KPI strip — markup + classes from SV prototype (.sv-kpis/.kpi). */}
      <div className="sv-kpis">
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
        <div className="card-title">Today board</div>
        <div className="empty">
          <Icon name="calendar" size={40} />
          <div className="empty-title">No sub-vendor data yet</div>
          <div>Sub-vendor scope endpoints are still pending. No fabricated numbers — values will populate from the real backend when they land.</div>
        </div>
      </section>
    </div>
  );
}
