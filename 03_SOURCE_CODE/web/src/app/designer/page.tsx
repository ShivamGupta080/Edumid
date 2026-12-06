import Icon from '@/components/Icon';

/**
 * Staff Designer dashboard — M3 port of staff_designer_console.html.
 * Honest "—" KPIs: pre-press aggregate endpoints are not implemented yet;
 * never fabricate numbers (AGENTS.md).
 */

const KPIS = [
  { icon: 'layers', label: 'Jobs in queue', value: '—' },
  { icon: 'layers', label: 'Templates', value: '—' },
  { icon: 'link', label: 'Bindings', value: '—' },
  { icon: 'history', label: 'Proofs', value: '—' },
  { icon: 'undo', label: 'Corrections', value: '—' },
  { icon: 'package', label: 'Export & handoff', value: '—' },
];

export default function DesignerPage() {
  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Design overview</h1>
          <p>Pre-Press — design jobs, templates, variable binding and proofs. Values show as “—” until the designer-scoped endpoints exist.</p>
        </div>
      </div>

      <div className="grid-12" style={{ marginTop: 20 }}>
        {KPIS.map((k) => (
          <div key={k.label} className="kpi">
            <div className="kpi-icon"><Icon name={k.icon} size={22} /></div>
            <div className="kpi-value">{k.value}</div>
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', fontWeight: 550 }}>{k.label}</div>
          </div>
        ))}
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <div className="card-head">
          <div className="card-title">Work queue</div>
        </div>
        <div className="empty">No designer-scoped queue endpoint yet — honest “—” until implemented.</div>
      </section>
    </div>
  );
}
