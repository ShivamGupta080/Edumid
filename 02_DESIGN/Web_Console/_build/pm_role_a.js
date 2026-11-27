/* ==========================================================================
   EdumID Web Console — Production Manager role app (namespaced PM_)
   Shop-floor console · web OR TABLET (C73) · tablet-first, gloved-input friendly,
   still responsive to 390px. Scope: ASSIGNED vendors only. NO finance / margin /
   billing visibility (C73, BR-009). A PM with no vendor assignment sees no vendor
   data (BR-009); removing assignment revokes access (BR-010) and active jobs must
   transfer (C47). Mock data only.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------ helpers ------------------------------ */
  function PM_es(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function PM_num(n) { return (Number(n) || 0).toLocaleString('en-IN'); }
  function PM_chip(text, tone) {
    return '<span class="chip pm-chip-lg ' + (tone || '') + '"><span class="dot"></span>' + PM_es(text) + '</span>';
  }
  function PM_spark(vals, tone) {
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
  function PM_kpi(label, icon, value, compare, upDown, spark, sparkTone) {
    return '<div class="kpi">' +
      '<div class="kpi-top"><span class="kpi-icon">' + ic(icon) + '</span>' + PM_es(label) + '</div>' +
      '<div class="kpi-value num">' + value + '</div>' +
      '<div class="kpi-compare"><span class="' + (upDown > 0 ? 'up' : upDown < 0 ? 'down' : '') + '">' +
      (upDown > 0 ? '▲' : upDown < 0 ? '▼' : '•') + '</span>' + PM_es(compare) + '</div>' +
      '<div class="kpi-spark">' + PM_spark(spark, sparkTone) + '</div>' +
      '</div>';
  }
  function PM_pageHead(title, sub, actions) {
    return '<div class="page-head pm-pagehead"><div><h1>' + PM_es(title) + '</h1><p>' + PM_es(sub) + '</p></div>' +
      '<div class="head-actions">' + (actions || '') + '</div></div>';
  }
  function PM_empty(icon, title, sub, cta) {
    return '<div class="empty">' + ic(icon) + '<div class="empty-title">' + PM_es(title) + '</div>' +
      '<div>' + PM_es(sub) + '</div>' + (cta || '') + '</div>';
  }
  function PM_banner(tone, strong, body) {
    return '<div class="banner ' + tone + '">' + ic(tone === 'danger' ? 'alert' : tone === 'warn' ? 'alertCircle' : 'info') +
      '<div><strong>' + PM_es(strong) + '</strong>' + PM_es(body) + '</div></div>';
  }
  function PM_th() {
    var a = [];
    for (var i = 0; i < arguments.length; i++) a.push('<th>' + PM_es(arguments[i]) + '</th>');
    return '<thead><tr>' + a.join('') + '</tr></thead>';
  }
  function PM_lockNote(title, sub) {
    return '<div class="pm-lock"><span class="pm-lock-ic">' + ic('lock') + '</span><div>' +
      '<div class="pm-lock-t">' + PM_es(title) + '</div><div class="pm-lock-s">' + PM_es(sub) + '</div></div></div>';
  }

  /* ------------------------------ who am I ------------------------------ */
  var PM_ME = { name: 'R. Shinde', role: 'Production Manager', plant: 'Pune plant' };

  /* --------------------- vendors ASSIGNED to me (BR-009 / BR-010) --------------------- */
  var PM_vendors = [
    { code: 'mID1008', name: 'Shree Balaji Print Solutions', city: 'Pune, MH', assigned: true },
    { code: 'mID1012', name: 'Balaji Laminators', city: 'Pimpri, MH', assigned: true },
    { code: 'mID1019', name: 'Classic Card Works', city: 'Nashik, MH', assigned: true }
  ];

  /* ------------------------------ operators (C45) ------------------------------ */
  var PM_operators = [
    { id: 'OP-01', name: 'Rakesh Pawar', stages: ['Printing'], status: 'On shift' },
    { id: 'OP-02', name: 'Sunil Deshmukh', stages: ['Printing', 'Lamination'], status: 'On shift' },
    { id: 'OP-03', name: 'Farida Khan', stages: ['QC'], status: 'On shift' },
    { id: 'OP-04', name: 'Ganesh Jadhav', stages: ['Cutting', 'Assembly'], status: 'On shift' },
    { id: 'OP-05', name: 'Meera Joshi', stages: ['Packing'], status: 'On shift' },
    { id: 'OP-06', name: 'Anil Gaikwad', stages: [], status: 'Unassigned' }
  ];

  /* ------------------------------ machines (mock board) ------------------------------ */
  var PM_machines = [
    { id: 'M-01', name: 'Heidelberg SM 74', kind: 'Offset press', status: 'Running', tone: 'success', job: 'JC-4401', load: 72 },
    { id: 'M-02', name: 'Konica C3080', kind: 'Digital press', status: 'Running', tone: 'success', job: 'JC-4405', load: 48 },
    { id: 'M-03', name: 'Lamination L-200', kind: 'Thermal laminator', status: 'Idle', tone: 'info', job: '—', load: 0 },
    { id: 'M-04', name: 'Die-Cutter D-12', kind: 'Cutting & creasing', status: 'Maintenance', tone: 'warn', job: '—', load: 0 }
  ];

  /* --------------------- PRODUCTION STATE MACHINE (workflow 19.9) --------------------- */
  /* Ordered stages. Optional ones are skipped for a product that does not need them. */
  var PM_STAGES = [
    { id: 'queued', label: 'Queued for Print', optional: false },
    { id: 'printing', label: 'Printing', optional: false },
    { id: 'qc', label: 'QC', optional: false },
    { id: 'lamination', label: 'Lamination', optional: true },
    { id: 'cutting', label: 'Cutting', optional: true },
    { id: 'assembly', label: 'Assembly', optional: true },
    { id: 'packing', label: 'Packing', optional: false },
    { id: 'ready', label: 'Ready for Dispatch', optional: false },
    { id: 'dispatched', label: 'Dispatched', optional: false },
    { id: 'delivered', label: 'Delivered', optional: false }
  ];
  var PM_REWORK_TARGET = { lamination: 'printing', cutting: 'printing', assembly: 'printing', packing: 'printing' };

  /* ------------------------------ mock job cards ------------------------------ */
  /* stageState: done | current | pending | skipped */
  var PM_jobs = [
    {
      id: 'JC-4401', po: 'PO-3311', client: 'Kendriya Vidyalaya, Pune', vendor: 'mID1008',
      product: 'PVC ID card · dual-side', qty: 1840, packed: 1840, dispatched: 0,
      needs: { lamination: true, cutting: true, assembly: false },
      states: { queued: 'done', printing: 'done', qc: 'done', lamination: 'done', cutting: 'done', packing: 'done', ready: 'current' },
      log: {
        printing: { actor: 'Rakesh Pawar', start: '24 Nov 09:10', end: '24 Nov 13:40', remarks: 'Two plates, 300 DPI' },
        qc: { actor: 'Farida Khan', start: '24 Nov 14:05', end: '24 Nov 16:20', remarks: 'Pass — 4 cards reprint sub-batch' },
        packing: { actor: 'Meera Joshi', start: '25 Nov 08:30', end: '25 Nov 10:10', remarks: 'Packed in 6 boxes' }
      },
      hold: null, attempts: 0, reprints: 1, operator: 'Rakesh Pawar', updated: '25 Nov 10:10'
    },
    {
      id: 'JC-4402', po: 'PO-3312', client: 'St. Anne’s High School', vendor: 'mID1008',
      product: 'PVC ID card + lanyard', qty: 1240, packed: 0, dispatched: 0,
      needs: { lamination: true, cutting: true, assembly: true },
      states: { queued: 'done', printing: 'done', qc: 'current' },
      log: { printing: { actor: 'Sunil Deshmukh', start: '25 Nov 08:00', end: '25 Nov 11:15', remarks: 'Front + back, QR on reverse' } },
      hold: null, attempts: 1, reprints: 0, operator: 'Sunil Deshmukh', updated: '25 Nov 11:15'
    },
    {
      id: 'JC-4403', po: 'PO-3313', client: 'Delhi Public School, Bengaluru', vendor: 'mID1012',
      product: 'Laminated ID card', qty: 2360, packed: 0, dispatched: 0,
      needs: { lamination: true, cutting: true, assembly: false },
      states: { queued: 'done', printing: 'current' },
      log: { printing: { actor: 'Rakesh Pawar', start: '25 Nov 09:20', end: '', remarks: 'In progress — 2 of 4 plates' } },
      hold: null, attempts: 0, reprints: 0, operator: 'Rakesh Pawar', updated: '25 Nov 09:20'
    },
    {
      id: 'JC-4404', po: 'PO-3314', client: 'Sujal Foods Pvt Ltd', vendor: 'mID1012',
      product: 'Employee ID card', qty: 320, packed: 0, dispatched: 0,
      needs: { lamination: true, cutting: true, assembly: false },
      states: { queued: 'done', printing: 'current', qc: 'pending', lamination: 'pending', cutting: 'pending', packing: 'pending', ready: 'pending', dispatched: 'pending', delivered: 'pending' },
      log: {},
      hold: { reason: 'Awaiting vendor data correction — 3 duplicate staff rows', by: 'QC', notified: 'Pending', tone: 'warn' },
      attempts: 0, reprints: 0, operator: 'Rakesh Pawar', updated: '24 Nov 18:20'
    },
    {
      id: 'JC-4407', po: 'PO-3317', client: 'New Era English Medium School', vendor: 'mID1008',
      product: 'Student ID card', qty: 760, packed: 0, dispatched: 0,
      needs: { lamination: true, cutting: true, assembly: false },
      states: { queued: 'current', printing: 'pending', qc: 'pending', lamination: 'pending', cutting: 'pending', packing: 'pending', ready: 'pending', dispatched: 'pending', delivered: 'pending' },
      log: {},
      hold: null, attempts: 0, reprints: 0, operator: '', updated: '25 Nov 11:35'
    },
    {
      id: 'JC-4405', po: 'PO-3316', client: 'Chinmaya Vidyalaya, Chennai', vendor: 'mID1019',
      product: 'Student ID + lanyard set', qty: 1120, packed: 0, dispatched: 0,
      needs: { lamination: true, cutting: true, assembly: true },
      states: { queued: 'done', printing: 'current' },
      log: { printing: { actor: 'Sunil Deshmukh', start: '25 Nov 10:00', end: '', remarks: 'Digital press — running' } },
      hold: null, attempts: 0, reprints: 0, operator: 'Sunil Deshmukh', updated: '25 Nov 10:00'
    },
    {
      id: 'JC-4406', po: 'PO-3315', client: 'Atomic Energy Central School', vendor: 'mID1019',
      product: 'Staff ID card', qty: 240, packed: 0, dispatched: 0,
      needs: { lamination: false, cutting: true, assembly: false },
      states: { queued: 'done', printing: 'pending', qc: 'pending', lamination: 'pending', cutting: 'pending', packing: 'pending', ready: 'pending', dispatched: 'pending', delivered: 'pending' },
      log: {},
      hold: { reason: 'Awaiting vendor data correction — 3 duplicate staff rows', by: 'QC', notified: 'Pending', tone: 'warn' },
      attempts: 0, reprints: 0, operator: '', updated: '24 Nov 18:20'
    },
    {
      id: 'JC-4398', po: 'PO-3307', client: 'Kendriya Vidyalaya, Pune', vendor: 'mID1008',
      product: 'PVC ID card · dual-side', qty: 820, packed: 820, dispatched: 820,
      needs: { lamination: true, cutting: true, assembly: false },
      states: { queued: 'done', printing: 'done', qc: 'done', lamination: 'done', cutting: 'done', packing: 'done', ready: 'done', dispatched: 'done', delivered: 'current' },
      log: {
        printing: { actor: 'Rakesh Pawar', start: '22 Nov 09:00', end: '22 Nov 12:00', remarks: '' },
        qc: { actor: 'Farida Khan', start: '22 Nov 12:30', end: '22 Nov 13:10', remarks: 'Pass' },
        packing: { actor: 'Meera Joshi', start: '23 Nov 09:00', end: '23 Nov 10:00', remarks: '2 boxes' }
      },
      hold: null, attempts: 0, reprints: 0, operator: 'Rakesh Pawar', updated: '25 Nov 08:40',
      dispatch: { mode: 'Courier', courier: 'Blue Dart', tracking: 'BD-7712890442', packages: 2, qty: 820, when: '25 Nov 08:40' }
    },
    {
      id: 'JC-4399', po: 'PO-3309', client: 'Delhi Public School, Bengaluru', vendor: 'mID1012',
      product: 'Laminated ID card', qty: 600, packed: 600, dispatched: 360,
      needs: { lamination: true, cutting: true, assembly: false },
      states: { queued: 'done', printing: 'done', qc: 'done', lamination: 'done', cutting: 'done', packing: 'done', ready: 'done', dispatched: 'done', delivered: 'pending' },
      log: {
        printing: { actor: 'Sunil Deshmukh', start: '23 Nov 08:30', end: '23 Nov 11:00', remarks: '' },
        qc: { actor: 'Farida Khan', start: '23 Nov 11:20', end: '23 Nov 12:00', remarks: 'Pass — 12 scrap' },
        packing: { actor: 'Meera Joshi', start: '24 Nov 09:00', end: '24 Nov 10:30', remarks: 'Partial packing' }
      },
      hold: null, attempts: 0, reprints: 0, operator: 'Sunil Deshmukh', updated: '24 Nov 16:10',
      dispatch: { mode: 'Courier', courier: 'Delhivery', tracking: 'DL-4410028871', packages: 3, qty: 360, when: '24 Nov 16:10', partial: true, balance: 240 }
    }
  ];

  /* --------------------- incoming confirmed + released Print Orders (19.9) --------------------- */
  var PM_orders = [
    { id: 'PO-3317', client: 'New Era English Medium School', vendor: 'mID1008', product: 'Student ID card', qty: 760, released: true, verified: false, releasedAt: '25 Nov 09:40' },
    { id: 'PO-3318', client: 'Sujal Foods Pvt Ltd', vendor: 'mID1012', product: 'Employee ID card', qty: 120, released: true, verified: false, releasedAt: '25 Nov 10:25' },
    { id: 'PO-3309', client: 'Delhi Public School, Bengaluru', vendor: 'mID1012', product: 'Laminated ID card', qty: 600, released: true, verified: true, verifiedAt: '23 Nov 08:10', job: 'JC-4399' }
  ];

  /* ------------------------------ holds & exceptions ------------------------------ */
  var PM_holds = [
    { id: 'H-101', job: 'JC-4404', vendor: 'mID1012', reason: 'Design/data issue found in QC — section column mismatch', notified: 'Notified', tone: 'success', by: 'Farida Khan', when: '25 Nov 07:45' },
    { id: 'H-100', job: 'JC-4406', vendor: 'mID1019', reason: 'Awaiting vendor data correction — 3 duplicate staff rows', notified: 'Pending', tone: 'warn', by: 'QC', when: '24 Nov 18:20' },
    { id: 'H-098', job: 'JC-4395', vendor: 'mID1008', reason: 'Material shortage — PVC sheets, released after restock', notified: 'Notified', tone: 'success', by: 'R. Shinde', when: '22 Nov 11:00', released: true }
  ];

  /* ------------------------------ dispatch records ------------------------------ */
  var PM_dispatches = [
    { id: 'JC-4398', vendor: 'mID1008', client: 'Kendriya Vidyalaya, Pune', mode: 'Courier', courier: 'Blue Dart', tracking: 'BD-7712890442', packages: 2, qty: 820, state: 'In transit', tone: 'info', when: '25 Nov 08:40' },
    { id: 'JC-4399', vendor: 'mID1012', client: 'Delhi Public School, Bengaluru', mode: 'Courier', courier: 'Delhivery', tracking: 'DL-4410028871', packages: 3, qty: 360, state: 'Partial', tone: 'warn', when: '24 Nov 16:10' },
    { id: 'JC-4392', vendor: 'mID1008', client: 'St. Anne’s High School', mode: 'Direct handover', courier: '—', tracking: '—', packages: 1, qty: 180, state: 'Delivered', tone: 'success', when: '21 Nov 15:00', receiver: 'Fr. Joseph Mathew', proof: 'Signature + photo' }
  ];
