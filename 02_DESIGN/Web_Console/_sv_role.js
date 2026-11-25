/* ==========================================================================
   EdumID Web Console — Sub Vendor role app (namespaced SV_)
   Web-only · own-scope ONLY · single-user account at launch (C54/§14.13).
   - Cannot create Sub Vendors (BR-001) — no such action anywhere.
   - Never reads parent's direct clients or sibling Sub Vendors' data (BR-004).
   - Uses parent Main Vendor's reprint rates, read-only (C57).
   - Sees NO parent commercial/margin data (BR-094 inverse).
   - Submits refund requests; never self-approves (C70).
   Mock data only. No real student PII.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------ helpers ------------------------------ */
  function SV_es(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function SV_inr(n) {
    n = Number(n) || 0;
    return '₹' + n.toLocaleString('en-IN');
  }
  function SV_inrShort(n) {
    n = Number(n) || 0;
    if (n >= 10000000) return '₹' + (n / 10000000).toFixed(2) + ' Cr';
    if (n >= 100000) return '₹' + (n / 100000).toFixed(2) + ' L';
    if (n >= 1000) return '₹' + (n / 1000).toFixed(1) + 'K';
    return SV_inr(n);
  }
  function SV_num(n) { return (Number(n) || 0).toLocaleString('en-IN'); }
  function SV_chip(text, tone) {
    return '<span class="chip ' + (tone || '') + '"><span class="dot"></span>' + SV_es(text) + '</span>';
  }
  function SV_spark(vals, tone) {
    var w = 120, h = 34, mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals);
    var pts = vals.map(function (v, i) {
      var x = (i / (vals.length - 1)) * w;
      var y = h - ((v - mn) / ((mx - mn) || 1)) * (h - 6) - 3;
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    var col = tone === 'down' ? 'var(--danger)' : tone === 'warn' ? 'var(--warn)' : 'var(--primary)';
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + col + '" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function SV_kpi(label, icon, value, compare, upDown, spark, sparkTone) {
    return '<div class="kpi">' +
      '<div class="kpi-top"><span class="kpi-icon">' + ic(icon) + '</span>' + SV_es(label) + '</div>' +
      '<div class="kpi-value num">' + value + '</div>' +
      '<div class="kpi-compare"><span class="' + (upDown > 0 ? 'up' : upDown < 0 ? 'down' : '') + '">' +
      (upDown > 0 ? '▲' : upDown < 0 ? '▼' : '•') + '</span>' + SV_es(compare) + '</div>' +
      '<div class="kpi-spark">' + SV_spark(spark, sparkTone) + '</div>' +
      '</div>';
  }
  function SV_pageHead(title, sub, actions) {
    return '<div class="page-head sv-pagehead"><div><h1>' + SV_es(title) + '</h1><p>' + SV_es(sub) + '</p></div>' +
      '<div class="head-actions">' + (actions || '') + '</div></div>';
  }
  function SV_empty(icon, title, sub, cta) {
    return '<div class="empty">' + ic(icon) + '<div class="empty-title">' + SV_es(title) + '</div>' +
      '<div>' + SV_es(sub) + '</div>' + (cta || '') + '</div>';
  }
  function SV_banner(tone, strong, body) {
    return '<div class="banner ' + tone + '">' + ic(tone === 'danger' ? 'alert' : tone === 'warn' ? 'alertCircle' : 'info') +
      '<div><strong>' + SV_es(strong) + '</strong>' + SV_es(body) + '</div></div>';
  }
  /* Locked / withheld affordance — the Sub Vendor uniqueness marker. */
  function SV_locked(title, reason, actionLabel) {
    return '<div class="sv-locked"><div class="sv-locked-ic">' + ic('lock') + '</div>' +
      '<div><div style="font-weight:650">' + SV_es(title) + '</div>' +
      '<div class="cell-sub">' + SV_es(reason) + '</div></div>' +
      '<span class="spacer" style="margin-left:auto"></span>' +
      '<button class="btn btn-outline disabled" disabled>' + ic('lock') + SV_es(actionLabel || 'Locked') + '</button></div>';
  }
  function SV_singleNote() {
    return SV_banner('info', 'Single-user account', 'This Sub Vendor account is single-user at launch (C54, §14.13). There is no staff management — only you sign in and act.');
  }
  function SV_tableHead(cols) {
    return '<thead><tr>' + cols.map(function (c) { return '<th>' + SV_es(c) + '</th>'; }).join('') + '</tr></thead>';
  }
  function SV_confirmBar(kind, id, txt) {
    var pend = SV_state.pending[kind + ':' + id];
    if (!pend) return '';
    var danger = pend.danger;
    return '<div class="sv-confirm' + (danger ? ' danger' : '') + '">' + ic('alert') +
      '<span class="grow">' + SV_es(txt) + '</span>' +
      '<button class="btn btn-sm btn-text" data-act="cancel-' + kind + '" data-id="' + SV_es(id) + '">Undo</button>' +
      '<button class="btn btn-sm ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-act="do-' + kind + '" data-id="' + SV_es(id) + '">Confirm ' + SV_es(pend.label) + '</button></div>';
  }
  /* state-machine stepper for a project */
  function SV_stepper(stages, current) {
    var html = '<div class="sv-stepper">';
    stages.forEach(function (s, i) {
      var cls = i < current ? 'done' : i === current ? 'cur' : '';
      html += '<div class="sv-step ' + cls + '"><span class="sv-step-dot">' + (i < current ? ic('check') : (i + 1)) + '</span>' +
        '<span class="sv-step-label">' + SV_es(s) + '</span></div>';
      if (i < stages.length - 1) html += '<span class="sv-step-bar' + (i < current ? ' done' : '') + '"></span>';
    });
    return html + '</div>';
  }

  /* ------------------------------ mock data ------------------------------ */
  var SV_me = { id: 'mID1013', name: 'Krishna Data Services', parent: 'mID1012', parentName: 'Krishna Digital Xpress', city: 'Secunderabad, TS', user: 'Anand Kulkarni', role: 'Sub Vendor · single-user' };

  var SV_clients = [
    { id: 'C-3312', name: 'St. Anne’s High School', city: 'Hyderabad', gstin: '36ABCDE1234F1Z5', students: 1240, principal: 'Sr. Mary Thomas', status: 'Active', since: 'Jun 2025' },
    { id: 'C-3318', name: 'Nalanda Vidyalaya', city: 'Secunderabad', gstin: '36PQRSX6789K1Z2', students: 860, principal: 'R. Srinivas', status: 'Active', since: 'Sep 2025' },
    { id: 'C-3324', name: 'Little Flower Convent', city: 'Warangal', gstin: '36LMNOP4567Q1Z9', students: 640, principal: 'Sr. Grace', status: 'Onboarding', since: 'Nov 2026' }
  ];

  var SV_projects = [
    { id: 'P-8801', client: 'C-3312', clientName: 'St. Anne’s High School', stage: 3, stages: ['Draft', 'Data Collection', 'Design', 'Proof Sent', 'Proof Rework', 'Proof Approved', 'Ready for Print Order'], students: 1240, updated: '24 Nov 2026', note: 'Proof sent to Principal · awaiting response' },
    { id: 'P-8802', client: 'C-3318', clientName: 'Nalanda Vidyalaya', stage: 1, stages: ['Draft', 'Data Collection', 'Design', 'Proof Sent', 'Proof Rework', 'Proof Approved', 'Ready for Print Order'], students: 860, updated: '23 Nov 2026', note: 'Photo matching 92% complete' },
    { id: 'P-8803', client: 'C-3324', clientName: 'Little Flower Convent', stage: 0, stages: ['Draft', 'Data Collection', 'Design', 'Proof Sent', 'Proof Rework', 'Proof Approved', 'Ready for Print Order'], students: 640, updated: '21 Nov 2026', note: 'Awaiting signed order form' }
  ];

  var SV_aiQueue = [
    { id: 'B-5511', client: 'C-3312', cls: 'Class 6', matched: 212, total: 214, status: 'Needs Review', issue: '2 photos unmatched by Admission No → Roll No' },
    { id: 'B-5508', client: 'C-3312', cls: 'Class 7', matched: 198, total: 198, status: 'Success', issue: 'All matched, DPI 300 verified' },
    { id: 'B-5513', client: 'C-3318', cls: 'Class 3', matched: 0, total: 96, status: 'Processing', issue: 'Bulk import in progress (62%)' },
    { id: 'B-5502', client: 'C-3318', cls: 'Class 4', matched: 88, total: 90, status: 'Queued', issue: 'Waiting for photo-match worker' },
    { id: 'B-5499', client: 'C-3324', cls: 'Class 10', matched: 74, total: 74, status: 'Failed', issue: 'Corrupt archive — re-upload required' }
  ];

  var SV_quotes = [
    { id: 'Q-4102', client: 'St. Anne’s High School', items: 1240, amount: 272800, status: 'Accepted', sent: '18 Nov 2026', valid: '—' },
    { id: 'Q-4106', client: 'Nalanda Vidyalaya', items: 860, amount: 189200, status: 'Viewed', sent: '22 Nov 2026', valid: 'till 06 Dec 2026' },
    { id: 'Q-4109', client: 'Little Flower Convent', items: 640, amount: 140800, status: 'Draft', sent: '—', valid: '—' },
    { id: 'Q-4098', client: 'St. Anne’s High School', items: 1240, amount: 260400, status: 'Rejected', sent: '04 Nov 2026', valid: 'expired' }
  ];

  var SV_orders = [
    { id: 'PO-2201', client: 'St. Anne’s High School', quote: 'Q-4102', cards: 1240, amount: 272800, payment: 'Advance 50% received', status: 'Released' },
    { id: 'PO-2205', client: 'Nalanda Vidyalaya', quote: '—', cards: 860, amount: 189200, payment: 'Payment eligibility pending', status: 'Awaiting confirm' }
  ];

  var SV_rates = [
    { n: 'Standard ID card reprint', s: 'Per card, single side', d: '₹12' },
    { n: 'Premium ID card reprint', s: 'Per card, dual side + lamination', d: '₹25' },
    { n: 'Bulk reprint (≥ 100 cards)', s: 'Per card, volume discount', d: '₹9' },
    { n: 'Expedited reprint', s: 'Per card, 24-hour turnaround', d: '₹40' }
  ];

  var SV_ledger = [
    { id: 'TX-7710', date: '25 Nov 2026', desc: 'Payment received · St. Anne’s High School (PO-2201)', debit: 0, credit: 136400, bal: 210000 },
    { id: 'TX-7705', date: '22 Nov 2026', desc: 'Card stock purchase · vendor supply', debit: 48200, credit: 0, bal: 73600 },
    { id: 'TX-7698', date: '18 Nov 2026', desc: 'Credit top-up from parent mID1012', debit: 0, credit: 100000, bal: 121800 },
    { id: 'TX-7690', date: '12 Nov 2026', desc: 'Refund request R-9012 · pending (not self-approved)', debit: 0, credit: 0, bal: 21800 },
    { id: 'TX-7682', date: '05 Nov 2026', desc: 'Opening credit', debit: 0, credit: 21800, bal: 21800 }
  ];

  var SV_refunds = [
    { id: 'R-9012', client: 'Nalanda Vidyalaya', amount: 6400, reason: 'Duplicate payment on Q-4098', submitted: '12 Nov 2026', status: 'Pending' },
    { id: 'R-9007', client: 'St. Anne’s High School', amount: 1800, reason: '2 defective cards replaced', submitted: '30 Oct 2026', status: 'Approved by parent' }
  ];

  var SV_templates = [
    { n: 'KV Classic Blue', v: 'v3 · immutable', bound: 9 },
    { n: 'St. Anne’s Crest', v: 'v1 · immutable', bound: 7 },
    { n: 'Modern Gradient', v: 'v2 · immutable', bound: 11 }
  ];

  /* ------------------------------ routes ------------------------------ */
  var SV_routes = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Overview' },
    { id: 'clients', label: 'My Clients', icon: 'school', group: 'Operations', badge: 1, badgeTone: '' },
    { id: 'projects', label: 'Projects', icon: 'layers', group: 'Operations' },
    { id: 'data', label: 'Data & Photos', icon: 'database', group: 'Operations', badge: 2, badgeTone: 'warn' },
    { id: 'proof', label: 'Design & Proof', icon: 'image', group: 'Operations' },
    { id: 'quotes', label: 'Quotes', icon: 'receipt', group: 'Commercial', badge: 1, badgeTone: '' },
    { id: 'orders', label: 'Print Orders', icon: 'printer', group: 'Commercial', badge: 1, badgeTone: 'warn' },
    { id: 'rates', label: 'Reprint Rates', icon: 'percent', group: 'Finance' },
    { id: 'wallet', label: 'Wallet & Payments', icon: 'wallet', group: 'Finance' }
  ];

  var SV_state = { route: 'dashboard', pending: {}, qIdx: 0, oIdx: 0 };

  /* ------------------------------ sidebar ------------------------------ */
  function SV_renderNav() {
    var html = '', lastGroup = null;
    SV_routes.forEach(function (r) {
      if (r.group !== lastGroup) {
        if (lastGroup !== null) html += '</div>';
        html += '<div class="nav-group-title">' + SV_es(r.group) + '</div>';
        lastGroup = r.group;
      }
      var badge = r.badge ? '<span class="nav-badge ' + (r.badgeTone || '') + '">' + r.badge + '</span>' : '';
      html += '<button class="nav-item' + (SV_state.route === r.id ? ' active' : '') + '" data-nav="' + r.id + '">' +
        ic(r.icon) + '<span class="nav-label">' + SV_es(r.label) + '</span>' + badge + '</button>';
    });
    html += '</div>';
    document.getElementById('sv-nav').innerHTML = html;
  }

  /* ------------------------------ screens ------------------------------ */
  function SV_screenDashboard() {
    var pendingQ = SV_quotes.filter(function (q) { return q.status === 'Sent' || q.status === 'Viewed'; }).length;
    var acceptedQ = SV_quotes.filter(function (q) { return q.status === 'Accepted'; }).length;
    var openO = SV_orders.filter(function (o) { return o.status !== 'Released'; }).length;
    var kpis =
      SV_kpi('My clients', 'school', SV_num(SV_clients.length), 'Owned by me only (BR-004)', 0, [2, 2, 3, 3, 3, 3], '') +
      SV_kpi('Active projects', 'layers', SV_num(SV_projects.length), '1 in proof, 1 data, 1 draft', 1, [1, 1, 2, 2, 3, 3], '') +
      SV_kpi('Quotes pending', 'clock', SV_num(pendingQ), acceptedQ + ' accepted this month', 1, [1, 2, 1, 2, 1, 1], 'warn') +
      SV_kpi('Open print orders', 'printer', SV_num(openO), '1 awaiting payment eligibility', 0, [0, 1, 1, 2, 1, 1], 'warn') +
      SV_kpi('My revenue (Nov)', 'trendingUp', SV_inrShort(272800), 'vs ₹1.9 L last month', 1, [1.2, 1.5, 1.4, 1.8, 2.1, 2.7], '') +
      SV_kpi('Wallet credit', 'wallet', SV_inrShort(210000), '42% of ₹5 L limit (BR-093)', 0, [0.2, 0.5, 1.2, 1.2, 1.8, 2.1], '');
    var queue = [
      { t: '2 photos need review', m: 'B-5511 · St. Anne’s Class 6 · Admission No → Roll No unmatched', tone: 'warn', act: 'data' },
      { t: 'Proof awaiting Principal response', m: 'P-8801 · sent 22 Nov · follow up if no reply in 3 days', tone: 'info', act: 'proof' },
      { t: 'Print order PO-2205 not confirmed', m: 'Payment eligibility pending — verify before release', tone: 'warn', act: 'orders' },
      { t: 'AI batch B-5499 failed', m: 'Little Flower Class 10 · corrupt archive, re-upload', tone: 'danger', act: 'data' },
      { t: 'Refund R-9012 pending parent approval', m: '₹6,400 · you submit, parent mID1012 approves (C70)', tone: 'info', act: 'wallet' }
    ].map(function (a) {
      return '<div class="tl-item"><span class="tl-dot ' + (a.tone === 'danger' ? 'danger' : a.tone === 'warn' ? 'warn' : a.tone === 'success' ? 'success' : '') + '"></span>' +
        '<div class="tl-title">' + SV_es(a.t) + '</div><div class="tl-meta">' + SV_es(a.m) + '</div>' +
        '<button class="btn btn-sm btn-text" data-nav="' + a.act + '">Open</button></div>';
    }).join('');
    return SV_pageHead('Sub Vendor overview', SV_es(SV_me.name) + ' (' + SV_es(SV_me.id) + ') · own clients and projects only — no parent or sibling data (BR-004)') +
      SV_singleNote() +
      '<div class="sv-kpis" style="margin-top:20px">' + kpis + '</div>' +
      '<div class="grid-12">' +
      '<div class="card span-8"><div class="card-head"><div class="card-title">Attention queue</div>' +
      '<span class="card-action chip warn">5 items need you</span></div>' +
      '<div class="timeline">' + queue + '</div></div>' +
      '<div class="card span-4"><div class="card-head"><div class="card-title">What I can’t do here</div></div>' +
      '<div class="sv-stack" style="gap:12px">' +
      SV_locked('Add staff / team members', 'Single-user account (C54, §14.13) — no staff screen.', 'No staff') +
      SV_locked('Create a Sub Vendor', 'BR-001 — a Sub Vendor cannot create another Sub Vendor.', 'Blocked') +
      SV_locked('Edit reprint rates', 'Inherited read-only from parent mID1012 (C57).', 'Read-only') +
      SV_locked('Approve refunds', 'Submit only — parent approves (C70).', 'Submit only') +
      '</div></div></div>';
  }

  function SV_screenClients() {
    var rows = SV_clients.map(function (c, i) {
      return '<tr><td><div class="cell-main">' + SV_es(c.name) + '</div><div class="cell-sub">' + SV_es(c.city) + ' · Principal: ' + SV_es(c.principal) + '</div></td>' +
        '<td class="cell-sub num">' + SV_es(c.id) + '</td>' +
        '<td class="cell-sub num">' + SV_es(c.gstin) + '</td>' +
        '<td class="num">' + SV_num(c.students) + '</td>' +
        '<td>' + SV_chip(c.status, c.status === 'Active' ? 'success' : c.status === 'Onboarding' ? 'info' : 'warn') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-tonal" data-nav="projects">Projects</button>' +
        '<button class="btn btn-sm btn-primary" data-act="add-client">Add</button>' +
        '<button class="icon-btn" data-act="view-client" data-i="' + i + '" aria-label="View">' + ic('eye') + '</button></div></td></tr>';
    }).join('');
    return SV_pageHead('My clients', 'Schools owned by me (workflow 19.3, own scope) · each Principal gets a login with credentials by email + SMS.',
      '<button class="btn btn-primary" data-act="add-client">' + ic('userPlus') + 'Add client</button>') +
      SV_singleNote() +
      '<div class="sv-stack" style="margin-top:20px">' +
      SV_locked('Manage staff for this account', 'Single-user at launch (C54, §14.13). No staff management screen for Sub Vendor — contrast with Main Vendor.', 'No staff') +
      '<div class="sv-table-head"><h2>My clients</h2><span class="chip primary">' + SV_clients.length + ' owned by me</span>' +
      '<span class="spacer"></span><div class="filter-row"><span class="chip clickable">All</span><span class="chip clickable">Active</span><span class="chip clickable">Onboarding</span></div></div>' +
      '<div class="table-wrap"><table class="data">' + SV_tableHead(['School', 'ID', 'GSTIN', 'Students', 'Status', '']) + '<tbody>' + rows + '</tbody></table></div>' +
      SV_locked('View parent mID1012’s direct clients', 'BR-004 — a Sub Vendor can never read its parent’s own clients or sibling Sub Vendors’ data.', 'Hidden') +
      '</div>';
  }

  function SV_screenProjects() {
    var blocks = SV_projects.map(function (p) {
      return '<div class="card"><div class="card-head">' +
        '<div><div class="card-title">' + SV_es(p.clientName) + '</div><div class="card-sub">' + SV_es(p.id) + ' · ' + SV_num(p.students) + ' students · updated ' + SV_es(p.updated) + '</div></div>' +
        '<span class="card-action chip ' + (p.stage === 6 ? 'success' : p.stage === 3 ? 'info' : '') + '">' + SV_es(p.stages[p.stage]) + '</span></div>' +
        SV_stepper(p.stages, p.stage) +
        '<div class="cell-sub" style="margin-top:10px">' + SV_es(p.note) + '</div>' +
        '<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">' +
        (p.stage === 6 ? '<button class="btn btn-sm btn-primary" data-nav="orders">Create print order</button>'
          : '<button class="btn btn-sm btn-tonal" data-nav="proof">Continue proof</button>') +
        '<button class="btn btn-sm btn-outline" data-nav="data">Data & photos</button></div></div>';
    }).join('');
    return SV_pageHead('Projects', 'One ID-card project per client · state machine Draft → Data Collection → Design → Proof Sent → Proof Rework → Proof Approved → Ready for Print Order.') +
      '<div class="sv-stack">' + blocks + '</div>';
  }

  function SV_screenData() {
    var tone = { 'Success': 'success', 'Needs Review': 'warn', 'Processing': 'info', 'Queued': '', 'Failed': 'danger' };
    var rows = SV_aiQueue.map(function (b, i) {
      var pct = b.total ? Math.round(b.matched / b.total * 100) : 0;
      return '<tr><td><div class="cell-main">' + SV_es(b.cls) + '</div><div class="cell-sub">' + SV_es(b.client) + ' · batch ' + SV_es(b.id) + '</div></td>' +
        '<td class="num">' + SV_num(b.matched) + ' / ' + SV_num(b.total) + '</td>' +
        '<td style="min-width:120px"><div class="progress' + (b.status === 'Failed' ? ' warn' : b.status === 'Success' ? ' success' : '') + '"><span style="width:' + pct + '%"></span></div></td>' +
        '<td>' + SV_chip(b.status, tone[b.status] || '') + '</td>' +
        '<td class="cell-sub">' + SV_es(b.issue) + '</td>' +
        '<td><div class="row-actions">' +
        (b.status === 'Needs Review' ? '<button class="btn btn-sm btn-primary" data-act="approve-batch" data-i="' + i + '">Approve</button>' +
          '<button class="btn btn-sm btn-outline" data-act="reject-batch" data-i="' + i + '">Reject</button>' : '') +
        (b.status === 'Failed' || b.status === 'Needs Review' ? '<button class="btn btn-sm btn-outline" data-act="reprocess-batch" data-i="' + i + '">Reprocess</button>' : '') +
        '<button class="icon-btn" data-act="view-batch" data-i="' + i + '" aria-label="View">' + ic('eye') + '</button></div></td></tr>';
    }).join('');
    return SV_pageHead('Data & photos', 'Bulk import + photo matching (Admission No → Roll No) · AI queue for my projects only.') +
      '<div class="sv-stack">' +
      '<div class="grid-12">' +
      '<div class="card span-6"><div class="card-head"><div class="card-title">Bulk import</div></div>' +
      '<div class="filter-row">' +
      '<button class="btn btn-outline" data-act="import-students">' + ic('upload') + 'Import student data (CSV)</button>' +
      '<button class="btn btn-outline" data-act="import-photos">' + ic('camera') + 'Upload photo archive</button></div>' +
      '<div class="hint" style="margin-top:10px">Photos are matched to students by Admission No → Roll No. No real student PII is stored in this prototype.</div></div>' +
      '<div class="card span-6"><div class="card-head"><div class="card-title">AI photo-match queue</div>' +
      '<span class="card-action chip warn">2 need attention</span></div>' +
      '<div class="stat-list">' +
      '<div class="stat-row"><span class="stat-label">Success</span><span class="stat-val num">1 batch</span></div>' +
      '<div class="stat-row"><span class="stat-label">Needs review</span><span class="stat-val num">1 batch</span></div>' +
      '<div class="stat-row"><span class="stat-label">Processing / Queued</span><span class="stat-val num">2 batches</span></div>' +
      '<div class="stat-row"><span class="stat-label">Failed</span><span class="stat-val num">1 batch</span></div>' +
      '</div></div></div>' +
      '<div class="sv-table-head"><h2>Batches</h2><span class="spacer"></span><div class="filter-row"><span class="chip clickable">All</span><span class="chip clickable">Needs review</span><span class="chip clickable">Failed</span></div></div>' +
      '<div class="table-wrap"><table class="data">' + SV_tableHead(['Batch', 'Matched', 'Progress', 'AI status', 'Note', '']) + '<tbody>' + rows + '</tbody></table></div>' +
      SV_locked('Import data into a parent or sibling project', 'BR-004 — I only see my own clients’ data. No parent/sibling drill-in.', 'Hidden') +
      '</div>';
  }

  function SV_screenProof() {
    var tRows = SV_templates.map(function (t) {
      return '<div class="sv-tpl"><div><div class="r-name">' + SV_es(t.n) + '</div><div class="r-sub">' + SV_es(t.v) + ' · ' + SV_num(t.bound) + ' fields bound</div></div>' +
        '<div class="filter-row"><span class="chip success">Immutable</span>' +
        '<button class="btn btn-sm btn-tonal" data-act="select-tpl" data-n="' + SV_es(t.n) + '">Select</button>' +
        '<button class="btn btn-sm btn-outline disabled" disabled>' + ic('lock') + 'Edit version</button></div></div>';
    }).join('');
    return SV_pageHead('Design & proof', 'Bind fields to a template, set bleed + DPI, generate a sample proof and send it to the Principal for approval.') +
      '<div class="sv-stack">' +
      '<div class="grid-12">' +
      '<div class="card span-6"><div class="card-head"><div class="card-title">Template & fields</div></div>' +
      '<div class="field"><label>Template</label><select><option>KV Classic Blue (v3)</option><option>St. Anne’s Crest (v1)</option><option>Modern Gradient (v2)</option></select>' +
      '<div class="hint">Versions are immutable (BR-073). Editing creates a NEW version — existing proofs keep the version they were made from.</div></div>' +
      '<div class="field"><label>Bind fields</label><input placeholder="Name, Class, Section, Admission No, Roll No, Photo, QR…"></div>' +
      '<div class="form-row"><div class="field"><label>Bleed</label><select><option>3 mm</option><option>5 mm</option></select></div>' +
      '<div class="field"><label>DPI</label><select><option>300 DPI</option><option>600 DPI</option></select></div></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-tonal" data-act="sample-proof">' + ic('image') + 'Generate sample proof</button>' +
      '<button class="btn btn-primary" data-act="send-proof">' + ic('send') + 'Send to Principal</button></div></div>' +
      '<div class="card span-6"><div class="card-head"><div class="card-title">Proof response · P-8801</div><span class="card-action chip info">Awaiting response</span></div>' +
      '<div class="timeline">' +
      '<div class="tl-item"><span class="tl-dot success"></span><div class="tl-title">Sample proof generated</div><div class="tl-meta">KV Classic Blue v3 · 300 DPI · 22 Nov 2026</div></div>' +
      '<div class="tl-item"><span class="tl-dot"></span><div class="tl-title">Sent to Principal (Sr. Mary Thomas)</div><div class="tl-meta">Email + SMS notification · 22 Nov 2026</div></div>' +
      '<div class="tl-item"><span class="tl-dot warn"></span><div class="tl-title">Awaiting response</div><div class="tl-meta">Principal may approve or request rework</div></div>' +
      '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px"><button class="btn btn-sm btn-outline" data-act="record-rework">Record rework request</button>' +
      '<button class="btn btn-sm btn-outline" data-act="mark-approved">Mark proof approved</button></div></div>' +
      '</div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Templates (immutable versions)</div></div>' + tRows + '</div>' +
      '</div>';
  }

  function SV_screenQuotes() {
    var tone = { 'Draft': '', 'Sent': 'info', 'Viewed': 'info', 'Accepted': 'success', 'Rejected': 'danger', 'Expired': 'warn', 'Revised': 'primary', 'Converted': 'success' };
    var rows = SV_quotes.map(function (q, i) {
      return '<tr><td><div class="cell-main">' + SV_es(q.client) + '</div><div class="cell-sub num">' + SV_es(q.id) + '</div></td>' +
        '<td class="num">' + SV_num(q.items) + ' cards</td>' +
        '<td class="num">' + SV_inr(q.amount) + '</td>' +
        '<td>' + SV_chip(q.status, tone[q.status] || '') + '</td>' +
        '<td class="cell-sub">' + SV_es(q.sent) + (q.valid !== '—' ? '<br>valid ' + SV_es(q.valid) : '') + '</td>' +
        '<td><div class="row-actions">' +
        (q.status === 'Draft' ? '<button class="btn btn-sm btn-primary" data-act="open-quote" data-i="' + i + '">Build & send</button>' : '') +
        (q.status === 'Viewed' || q.status === 'Expired' || q.status === 'Rejected' ? '<button class="btn btn-sm btn-tonal" data-act="revise-quote" data-i="' + i + '">Revise</button>' : '') +
        (q.status === 'Accepted' ? '<button class="btn btn-sm btn-primary" data-act="convert-quote" data-i="' + i + '">Convert</button>' : '') +
        '<button class="icon-btn" data-act="view-quote" data-i="' + i + '" aria-label="View">' + ic('eye') + '</button></div></td></tr>';
    }).join('');
    return SV_pageHead('Quotes', 'Build and send quotes · Draft → Sent → Viewed → Accepted / Rejected / Expired → Revised → Converted.',
      '<button class="btn btn-primary" data-act="open-quote" data-i="2">' + ic('plus') + 'New quote</button>') +
      '<div class="sv-stack" style="margin-top:20px">' +
      '<div class="sv-table-head"><h2>My quotes</h2><span class="chip primary">' + SV_quotes.length + ' total</span>' +
      '<span class="spacer"></span><div class="filter-row"><span class="chip clickable">All</span><span class="chip clickable">Open</span><span class="chip clickable">Closed</span></div></div>' +
      '<div class="table-wrap"><table class="data">' + SV_tableHead(['Client', 'Cards', 'Amount', 'Status', 'Sent', '']) + '<tbody>' + rows + '</tbody></table></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">State machine</div></div>' +
      SV_stepper(['Draft', 'Sent', 'Viewed', 'Accepted', 'Converted'], 4) +
      '<div class="hint" style="margin-top:10px">A rejected or expired quote is revised (not deleted) so the trail is kept. Conversion creates a print order.</div></div>' +
      '</div>';
  }

  function SV_screenOrders() {
    var tone = { 'Released': 'success', 'Awaiting confirm': 'warn', 'In production': 'info' };
    var rows = SV_orders.map(function (o, i) {
      var canConfirm = o.status === 'Awaiting confirm';
      return '<tr><td><div class="cell-main">' + SV_es(o.client) + '</div><div class="cell-sub num">' + SV_es(o.id) + ' · from ' + SV_es(o.quote) + '</div></td>' +
        '<td class="num">' + SV_num(o.cards) + '</td>' +
        '<td class="num">' + SV_inr(o.amount) + '</td>' +
        '<td class="cell-sub">' + SV_es(o.payment) + '</td>' +
        '<td>' + SV_chip(o.status, tone[o.status] || '') + '</td>' +
        '<td><div class="row-actions">' +
        (canConfirm ? '<button class="btn btn-sm btn-primary" data-act="open-order" data-i="' + i + '">Verify & confirm</button>' : '') +
        '<button class="btn btn-sm btn-outline" data-act="view-order" data-i="' + i + '">View</button></div></td></tr>';
    }).join('');
    return SV_pageHead('Print orders', 'Created from an accepted quote · verify and confirm, check payment eligibility, then release to production. BR-075 — no silent edits after release.') +
      '<div class="sv-stack">' +
      '<div class="sv-table-head"><h2>My print orders</h2><span class="chip warn">1 awaiting confirm</span></div>' +
      '<div class="table-wrap"><table class="data">' + SV_tableHead(['Client', 'Cards', 'Amount', 'Payment', 'Status', '']) + '<tbody>' + rows + '</tbody></table></div>' +
      SV_banner('info', 'BR-075 — no silent edits', 'After a print order is released, changes are recorded as amendments with a reason and timestamp; the order is never silently edited.') +
      '</div>';
  }

  function SV_screenRates() {
    var rows = SV_rates.map(function (r) {
      return '<div class="sv-rate"><div><div class="r-name">' + SV_es(r.n) + '</div><div class="r-sub">' + SV_es(r.s) + '</div></div>' +
        '<div class="r-sub">Inherited rate (read-only)<br><strong class="num" style="font-size:15px;color:var(--on-surface)">' + SV_es(r.d) + '</strong></div>' +
        '<div class="filter-row"><span class="chip primary">' + ic('lock') + ' Locked</span>' +
        '<button class="btn btn-sm btn-outline disabled" disabled>' + ic('lock') + 'Edit</button></div></div>';
    }).join('');
    return SV_pageHead('Reprint rates', 'I quote reprints at my parent Main Vendor’s rates (C57). These are inherited and read-only for a Sub Vendor.') +
      '<div class="sv-stack">' +
      SV_banner('info', 'Rates inherited from parent ' + SV_me.parent + ' (' + SV_me.parentName + ')', 'A Sub Vendor cannot set its own reprint rates — it uses its Main Vendor’s rates read-only (C57). The school must be told the charge and reason before a billable reprint is confirmed.') +
      '<div class="card"><div class="card-head"><div class="card-title">Reprint rates · read-only</div>' +
      '<span class="card-action chip primary">Inherited · locked</span></div>' + rows +
      '<div style="margin-top:16px">' + SV_banner('success', 'Cost liability unchanged', 'Verified production defects and operational mistakes are never charged to the school (C57).') + '</div></div>' +
      '</div>';
  }

  function SV_screenWallet() {
    var ledgerRows = SV_ledger.map(function (t) {
      return '<tr><td class="cell-sub num">' + SV_es(t.id) + '</td><td class="cell-sub">' + SV_es(t.date) + '</td>' +
        '<td>' + SV_es(t.desc) + '</td>' +
        '<td class="num">' + (t.debit ? SV_inr(t.debit) : '—') + '</td>' +
        '<td class="num">' + (t.credit ? SV_inr(t.credit) : '—') + '</td>' +
        '<td class="num cell-main">' + SV_inr(t.bal) + '</td></tr>';
    }).join('');
    var refundRows = SV_refunds.map(function (r, i) {
      var pending = r.status === 'Pending';
      return '<tr><td><div class="cell-main">' + SV_es(r.client) + '</div><div class="cell-sub num">' + SV_es(r.id) + '</div></td>' +
        '<td class="num">' + SV_inr(r.amount) + '</td><td class="cell-sub">' + SV_es(r.reason) + '</td>' +
        '<td class="cell-sub">' + SV_es(r.submitted) + '</td>' +
        '<td>' + SV_chip(pending ? 'Pending parent approval' : r.status, pending ? 'warn' : 'success') + '</td>' +
        '<td><div class="row-actions">' +
        (pending ? '<button class="btn btn-sm btn-outline" data-act="view-refund" data-i="' + i + '">View</button>' +
          '<button class="btn btn-sm btn-outline disabled" disabled>' + ic('lock') + 'Approve</button>'
          : '<button class="btn btn-sm btn-outline" data-act="view-refund" data-i="' + i + '">View</button>') +
        '</div></td></tr>';
    }).join('');
    var pct = 42;
    return SV_pageHead('Wallet & payments', 'My own ledger and credit limit · I submit refund requests; the parent approves them (C70).',
      '<button class="btn btn-primary" data-act="open-refund">' + ic('undo') + 'Submit refund request</button>') +
      '<div class="sv-stack" style="margin-top:20px">' +
      '<div class="grid-12">' +
      '<div class="card span-6"><div class="card-head"><div class="card-title">Wallet & credit limit</div></div>' +
      '<div class="kpi" style="box-shadow:none;border:0;padding:0"><div class="kpi-value num">' + SV_inr(210000) + '</div>' +
      '<div class="kpi-compare">of ' + SV_inr(500000) + ' credit limit (BR-093)</div></div>' +
      '<div class="progress success" style="margin:14px 0"><span style="width:' + pct + '%"></span></div>' +
      '<div class="cell-sub num">' + pct + '% utilised · new orders auto-block at 100% (BR-093)</div>' +
      '<div class="stat-list" style="margin-top:14px">' +
      '<div class="stat-row"><span class="stat-label">Credit limit</span><span class="stat-val num">' + SV_inr(500000) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Available credit</span><span class="stat-val num">' + SV_inr(290000) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Held for pending refund</span><span class="stat-val num">' + SV_inr(6400) + '</span></div>' +
      '</div></div>' +
      '<div class="card span-6"><div class="card-head"><div class="card-title">Period close</div>' +
      '<span class="card-action chip primary">Enabled by parent</span></div>' +
      '<dl class="kv"><dt>Current period</dt><dd>November 2026 (open)</dd>' +
      '<dt>Last closed</dt><dd>October 2026 · read-only</dd>' +
      '<dt>Closes on</dt><dd>30 Nov 2026</dd></dl>' +
      '<div style="margin-top:14px">' + SV_banner('warn', 'Parent-controlled', 'Period close (C85) is enabled by my parent Main Vendor. Closed periods become read-only; corrections are adjustment entries, never deletion.') + '</div>' +
      '<button class="btn btn-outline" style="margin-top:14px" data-act="close-period">Close November 2026</button></div>' +
      '</div>' +
      '<div class="sv-table-head"><h2>Refund requests</h2><span class="chip warn">1 pending</span>' +
      '<span class="spacer"></span></div>' +
      '<div class="table-wrap"><table class="data">' + SV_tableHead(['Client', 'Amount', 'Reason', 'Submitted', 'Status', '']) + '<tbody>' + refundRows + '</tbody></table></div>' +
      SV_locked('Self-approve a refund', 'C70 — a Sub Vendor submits refund requests only; approval sits with the parent Main Vendor.', 'Submit only') +
      '<div class="sv-table-head"><h2>My ledger</h2><span class="chip primary">' + SV_ledger.length + ' entries</span></div>' +
      '<div class="table-wrap"><table class="data">' + SV_tableHead(['Txn', 'Date', 'Description', 'Debit', 'Credit', 'Balance']) + '<tbody>' + ledgerRows + '</tbody></table></div>' +
      '</div>';
  }

  var SV_screens = {
    dashboard: SV_screenDashboard,
    clients: SV_screenClients,
    projects: SV_screenProjects,
    data: SV_screenData,
    proof: SV_screenProof,
    quotes: SV_screenQuotes,
    orders: SV_screenOrders,
    rates: SV_screenRates,
    wallet: SV_screenWallet
  };

  /* ------------------------------ render ------------------------------ */
  function SV_render() {
    var r = SV_routes.filter(function (x) { return x.id === SV_state.route; })[0] || SV_routes[0];
    var idx = SV_routes.indexOf(r) + 1;
    var badge = document.getElementById('sv-badge');
    var title = document.getElementById('sv-title');
    if (badge) badge.textContent = 'SV' + idx;
    if (title) title.textContent = r.label;
    var view = document.getElementById('view');
    view.innerHTML = (SV_screens[r.id] || SV_screenDashboard)();
    window.W_closeNav();
  }

  /* ------------------------------ modals ------------------------------ */
  function SV_openAddClient() {
    document.getElementById('svClientBody').innerHTML =
      '<div class="sv-stack" style="gap:14px">' +
      SV_banner('info', 'Self-approved · Principal login created', 'I add my own clients and self-approve them (workflow 19.3). A Principal login is created and credentials go out by email + SMS.') +
      '<div class="form-row"><div class="field"><label>School name</label><input id="svClName" placeholder="e.g. St. Joseph’s High School"></div>' +
      '<div class="field"><label>City</label><input id="svClCity" placeholder="e.g. Hyderabad"></div></div>' +
      '<div class="form-row"><div class="field"><label>GSTIN</label><input id="svClGstin" placeholder="36ABCDE1234F1Z5">' +
      '<div class="hint">15 characters, validated before save.</div></div>' +
      '<div class="field"><label>Number of students</label><input id="svClStudents" type="number" placeholder="e.g. 900"></div></div>' +
      '<div class="form-row"><div class="field"><label>Principal name</label><input id="svClPrincipal" placeholder="e.g. Fr. Joseph"></div>' +
      '<div class="field"><label>Principal email</label><input id="svClEmail" placeholder="principal@school.in"></div></div>' +
      '<div class="field"><label>Principal mobile</label><input id="svClMobile" placeholder="+91 98765 43210">' +
      '<div class="hint">Credentials are sent to this email + mobile.</div></div>' +
      '</div>';
    window.W_openModal('svModalClient');
  }

  function SV_saveClient() {
    var gstin = (document.getElementById('svClGstin') || {}).value || '';
    var name = (document.getElementById('svClName') || {}).value || '';
    if (!name.trim()) { window.W_toast('Enter the school name'); return; }
    var ok = /^[0-9A-Z]{15}$/.test(gstin.trim().toUpperCase());
    if (!ok) { window.W_toast('Invalid GSTIN — must be 15 characters (e.g. 36ABCDE1234F1Z5)'); return; }
    SV_clients.push({
      id: 'C-33' + (30 + SV_clients.length),
      name: name.trim(), city: (document.getElementById('svClCity') || {}).value || '—',
      gstin: gstin.trim().toUpperCase(),
      students: Number((document.getElementById('svClStudents') || {}).value) || 0,
      principal: (document.getElementById('svClPrincipal') || {}).value || '—',
      status: 'Onboarding', since: 'Nov 2026'
    });
    window.W_closeModal('svModalClient');
    window.W_toast('Client added and self-approved · Principal login created, credentials sent by email + SMS');
    SV_state.route = 'clients';
    SV_renderNav(); SV_render();
  }

  function SV_openQuote(i) {
    var q = SV_quotes[i]; SV_state.qIdx = i;
    var opts = SV_clients.map(function (c) { return '<option>' + SV_es(c.name) + '</option>'; }).join('');
    document.getElementById('svQuoteBody').innerHTML =
      '<div class="sv-stack" style="gap:14px">' +
      SV_banner('info', 'Build & send', 'Quote flow: Draft → Sent → Viewed → Accepted / Rejected / Expired → Revised → Converted. Reprint lines use my parent’s inherited rates (C57).') +
      '<div class="field"><label>Client</label><select>' + opts + '</select></div>' +
      '<div class="form-row"><div class="field"><label>Cards / quantity</label><input id="svQQty" type="number" value="' + (q ? q.items : 500) + '"></div>' +
      '<div class="field"><label>Unit rate (inherited, read-only)</label><input value="₹12 · Standard reprint" disabled>' +
      '<div class="hint">Cannot be edited — inherited from parent mID1012 (C57).</div></div></div>' +
      '<div class="field"><label>Line items</label><textarea placeholder="Standard reprint × qty&#10;Premium dual-side (if any)"></textarea></div>' +
      '<dl class="kv"><dt>Subtotal</dt><dd class="num">' + SV_inr(q ? q.amount : 0) + '</dd>' +
      '<dt>GST @ 18%</dt><dd class="num">' + SV_inr(q ? Math.round(q.amount * 0.18) : 0) + '</dd>' +
      '<dt>Total</dt><dd class="num">' + SV_inr(q ? Math.round(q.amount * 1.18) : 0) + '</dd></dl>' +
      '</div>';
    window.W_openModal('svModalQuote');
  }

  function SV_sendQuote() {
    window.W_closeModal('svModalQuote');
    if (SV_quotes[SV_state.qIdx]) SV_quotes[SV_state.qIdx].status = 'Sent';
    window.W_toast('Quote sent to Principal · status Draft → Sent');
    SV_state.route = 'quotes';
    SV_renderNav(); SV_render();
  }

  function SV_openOrder(i) {
    var o = SV_orders[i]; SV_state.oIdx = i;
    document.getElementById('svOrderBody').innerHTML =
      '<div class="sv-stack" style="gap:14px">' +
      SV_banner('warn', 'Verify before you confirm', 'Confirming releases the order to production. After release there are no silent edits (BR-075) — changes are audited amendments.') +
      '<dl class="kv"><dt>Print order</dt><dd class="num">' + SV_es(o.id) + '</dd>' +
      '<dt>Client</dt><dd>' + SV_es(o.client) + '</dd>' +
      '<dt>Cards</dt><dd class="num">' + SV_num(o.cards) + '</dd>' +
      '<dt>Order value</dt><dd class="num">' + SV_inr(o.amount) + '</dd>' +
      '<dt>Payment eligibility</dt><dd>' + SV_chip('Advance 50% required', 'warn') + '</dd>' +
      '<dt>Release to</dt><dd>Production queue · my scope only</dd></dl>' +
      '<div class="field"><label>Type CONFIRM to release</label><input id="svOrdConfirm" placeholder="CONFIRM" autocomplete="off"></div>' +
      '</div>';
    window.W_openModal('svModalOrder');
  }

  function SV_confirmOrder() {
    var val = (document.getElementById('svOrdConfirm') || {}).value || '';
    if (val.trim().toUpperCase() !== 'CONFIRM') { window.W_toast('Type CONFIRM exactly to release this order'); return; }
    SV_orders[SV_state.oIdx].status = 'Released';
    SV_orders[SV_state.oIdx].payment = 'Advance 50% received';
    window.W_closeModal('svModalOrder');
    window.W_toast('Print order confirmed and released to production (BR-075)');
    SV_state.route = 'orders';
    SV_renderNav(); SV_render();
  }

  function SV_openRefund() {
    var opts = SV_clients.map(function (c) { return '<option>' + SV_es(c.name) + '</option>'; }).join('');
    document.getElementById('svRefundBody').innerHTML =
      '<div class="sv-stack" style="gap:14px">' +
      SV_banner('warn', 'Submit only — not self-approved', 'I submit the refund request; the parent Main Vendor approves or rejects it (C70). It shows as Pending until then.') +
      '<div class="field"><label>Client</label><select>' + opts + '</select></div>' +
      '<div class="form-row"><div class="field"><label>Amount (INR)</label><input id="svRfAmt" type="number" placeholder="e.g. 2500"></div>' +
      '<div class="field"><label>Reason</label><select><option>Duplicate payment</option><option>Defective cards</option><option>Undelivered order</option><option>Overcharge</option></select></div></div>' +
      '<div class="field"><label>Details</label><textarea placeholder="Visible to the parent approving the refund"></textarea></div>' +
      '</div>';
    window.W_openModal('svModalRefund');
  }

  function SV_submitRefund() {
    var amt = Number((document.getElementById('svRfAmt') || {}).value) || 0;
    if (!amt) { window.W_toast('Enter a refund amount'); return; }
    SV_refunds.unshift({ id: 'R-90' + (20 + SV_refunds.length), client: SV_clients[0].name, amount: amt, reason: 'Submitted by ' + SV_me.id, submitted: '25 Nov 2026', status: 'Pending' });
    window.W_closeModal('svModalRefund');
    window.W_toast('Refund request submitted · Pending parent approval (C70)');
    SV_state.route = 'wallet';
    SV_renderNav(); SV_render();
  }

  function SV_renderNotifs() {
    var items = [
      { t: 'Proof awaiting Principal response', m: 'P-8801 · sent 22 Nov', tone: 'info' },
      { t: 'AI batch B-5499 failed', m: 'Little Flower Class 10 · re-upload archive', tone: 'danger' },
      { t: '2 photos need review', m: 'B-5511 · Admission No → Roll No unmatched', tone: 'warn' },
      { t: 'Refund R-9012 pending', m: 'Parent mID1012 to approve (C70)', tone: 'info' }
    ];
    document.getElementById('svNotifsBody').innerHTML = items.map(function (n) {
      return '<div class="banner ' + n.tone + '" style="margin-bottom:10px">' + ic(n.tone === 'info' ? 'info' : 'alert') +
        '<div><strong>' + SV_es(n.t) + '</strong>' + SV_es(n.m) + '</div></div>';
    }).join('');
  }

  /* ------------------------------ actions ------------------------------ */
  function SV_act(action, el) {
    var id = el.getAttribute('data-id');
    var i = el.getAttribute('data-i');
    switch (action) {
      case 'add-client': SV_openAddClient(); break;
      case 'save-client': SV_saveClient(); break;
      case 'close-client': window.W_closeModal('svModalClient'); break;
      case 'open-quote': SV_openQuote(Number(i)); break;
      case 'send-quote': SV_sendQuote(); break;
      case 'close-quote': window.W_closeModal('svModalQuote'); break;
      case 'open-order': SV_openOrder(Number(i)); break;
      case 'confirm-order': SV_confirmOrder(); break;
      case 'close-order': window.W_closeModal('svModalOrder'); break;
      case 'open-refund': SV_openRefund(); break;
      case 'submit-refund': SV_submitRefund(); break;
      case 'close-refund': window.W_closeModal('svModalRefund'); break;
      case 'open-notifs': SV_renderNotifs(); window.W_openModal('svModalNotifs'); break;
      case 'close-notifs': window.W_closeModal('svModalNotifs'); break;
      case 'view-client': window.W_toast('Own client only — no parent or sibling data visible (BR-004)'); break;
      case 'view-batch': window.W_toast('Batch detail · matched by Admission No → Roll No'); break;
      case 'view-quote': window.W_toast('Quote detail · ' + (SV_quotes[Number(i)] || {}).id); break;
      case 'view-order': window.W_toast('Print order detail · ' + (SV_orders[Number(i)] || {}).id); break;
      case 'view-refund': window.W_toast('Refund request · pending parent approval (C70)'); break;
      case 'approve-batch':
        SV_aiQueue[Number(i)].status = 'Success';
        SV_aiQueue[Number(i)].issue = 'Approved by me · ready for design';
        window.W_toast('Batch approved · matched photos locked for design'); SV_render(); break;
      case 'reject-batch':
        SV_aiQueue[Number(i)].status = 'Failed';
        SV_aiQueue[Number(i)].issue = 'Rejected by me · re-upload required';
        window.W_toast('Batch rejected · re-upload the archive'); SV_render(); break;
      case 'reprocess-batch':
        SV_aiQueue[Number(i)].status = 'Processing';
        SV_aiQueue[Number(i)].issue = 'Re-queued for photo matching';
        window.W_toast('Batch re-queued for photo matching'); SV_render(); break;
      case 'import-students': window.W_toast('Bulk student data import started (CSV)'); break;
      case 'import-photos': window.W_toast('Photo archive upload started · matched by Admission No → Roll No'); break;
      case 'select-tpl': window.W_toast('Template selected · ' + id + ' (version immutable, BR-073)'); break;
      case 'sample-proof': window.W_toast('Sample proof generated at 300 DPI with bleed'); break;
      case 'send-proof': window.W_toast('Proof sent to Principal · email + SMS notification'); break;
      case 'record-rework': window.W_toast('Rework recorded · project P-8801 → Proof Rework'); SV_projects[0].stage = 4; SV_render(); break;
      case 'mark-approved': window.W_toast('Proof approved · P-8801 → Proof Approved'); SV_projects[0].stage = 5; SV_render(); break;
      case 'revise-quote': window.W_toast('Quote revised · original kept for the trail'); SV_quotes[Number(i)].status = 'Revised'; SV_render(); break;
      case 'convert-quote':
        SV_quotes[Number(i)].status = 'Converted';
        window.W_toast('Quote converted · print order created from accepted quote'); SV_render(); break;
      case 'close-period': window.W_toast('Period close requested · enabled by parent (C85), becomes read-only'); break;
      default: break;
    }
  }

  /* ------------------------------ wiring ------------------------------ */
  function SV_wire() {
    var menuBtn = document.querySelector('[data-act="toggle-nav"]');
    if (menuBtn) menuBtn.innerHTML = ic('menu');
    var themeBtn = document.querySelector('[data-act="toggle-theme"]');
    if (themeBtn) themeBtn.innerHTML = ic(document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon');
    var bellBtn = document.querySelector('[data-act="open-notifs"]');
    if (bellBtn) bellBtn.insertAdjacentHTML('afterbegin', ic('bell'));

    document.addEventListener('click', function (e) {
      var t = e.target;
      var nav = t.closest ? t.closest('[data-nav]') : null;
      if (nav) {
        SV_state.route = nav.getAttribute('data-nav');
        SV_renderNav(); SV_render(); return;
      }
      var actEl = t.closest ? t.closest('[data-act]') : null;
      if (actEl) {
        var act = actEl.getAttribute('data-act');
        if (act === 'toggle-theme') { window.W_toggleTheme(); return; }
        if (act === 'toggle-nav') {
          if (window.matchMedia('(max-width:820px)').matches) window.W_toggleNav();
          else window.W_toggleRail();
          return;
        }
        SV_act(act, actEl);
      }
    });

    // close-first guard: scrim click + Escape close any open modal
    Array.prototype.forEach.call(document.querySelectorAll('.modal-scrim'), function (sc) {
      sc.addEventListener('click', function (e) {
        if (e.target === sc) sc.classList.remove('open');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') window.W_closeModal();
    });
  }

  SV_wire();
  SV_renderNav();
  SV_render();
})();
