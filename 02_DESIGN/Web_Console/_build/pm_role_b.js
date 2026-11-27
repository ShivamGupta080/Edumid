
  /* ------------------------------ state machine helpers ------------------------------ */
  function PM_visibleStages(job) {
    var list = [];
    PM_STAGES.forEach(function (s) {
      var st = job.states[s.id];
      if (st === 'skipped') return;
      if (s.optional && job.needs && job.needs[s.id] === false) return;
      list.push({ id: s.id, label: s.label, state: st || 'pending' });
    });
    return list;
  }
  function PM_curStage(job) {
    var v = PM_visibleStages(job);
    for (var i = 0; i < v.length; i++) if (v[i].state === 'current') return v[i];
    for (var j = 0; j < v.length; j++) if (v[j].state === 'pending') return v[j];
    return v[v.length - 1];
  }
  function PM_nextStage(job) {
    var v = PM_visibleStages(job);
    for (var i = 0; i < v.length; i++) if (v[i].state === 'pending') return v[i];
    return null;
  }
  function PM_overall(job) {
    if (job.states.delivered === 'current' || job.states.delivered === 'done') return 'Delivered';
    var c = PM_curStage(job);
    if (job.hold) return 'On Hold';
    if (c.id === 'ready') return 'Ready for Dispatch';
    if (c.id === 'dispatched') return 'In Transit';
    return 'In Production';
  }
  function PM_stageDone(stageId, job) { return job.states[stageId] === 'done'; }

  function PM_stepper(job) {
    var v = PM_visibleStages(job), html = '<div class="pm-stepper">';
    v.forEach(function (s) {
      var cls = s.state === 'done' ? ' done' : s.state === 'current' ? ' current' : (job.hold && s.state === 'pending' ? ' hold' : '');
      var mark = s.state === 'done' ? '✓' : s.state === 'current' ? '▶' : '·';
      var lg = job.log && job.log[s.id];
      var sub = s.state === 'done' && lg ? PM_es(lg.actor || '') : s.state === 'current' ? 'In progress' : s.state === 'pending' ? 'Pending' : '';
      html += '<div class="pm-step' + cls + '"><div class="pm-step-dot">' + mark + '</div>' +
        '<div class="pm-step-label">' + PM_es(s.label) + '</div>' + (sub ? '<div class="pm-step-sub">' + sub + '</div>' : '') + '</div>';
    });
    return html + '</div>';
  }

  function PM_actionButton(job) {
    var c = PM_curStage(job), n = PM_nextStage(job);
    if (job.hold) return '<button class="btn btn-outline pm-btn-lg" data-act="open-release" data-id="' + job.id + '">' + ic('play') + 'Release from hold</button>';
    if (c.id === 'queued') {
      return '<button class="btn btn-primary pm-btn-lg" data-act="open-start" data-id="' + job.id + '">' + ic('play') + 'Start printing</button>' +
        PM_lockNote('Operators cannot start printing (BR-083)', 'Only the Production Manager can move a queued job to Printing. Operators update their assigned stage only (C45).');
    }
    if (c.id === 'qc') {
      return '<button class="btn btn-primary pm-btn-lg" data-act="open-qc" data-id="' + job.id + '">' + ic('checkCircle') + 'Record QC result</button>';
    }
    if (c.id === 'ready') {
      return '<button class="btn btn-primary pm-btn-lg" data-act="open-dispatch" data-id="' + job.id + '">' + ic('truck') + 'Record dispatch</button>';
    }
    var label = 'Complete ' + c.label;
    var gated = c.id === 'packing' || c.id === 'lamination' || c.id === 'cutting' || c.id === 'assembly';
    if (c.id === 'dispatched') {
      return '<button class="btn btn-primary pm-btn-lg" data-act="confirm-deliver" data-id="' + job.id + '">' + ic('checkCircle') + 'Mark delivered</button>' +
        PM_banner('info', 'Delivered needs an earlier Dispatched (BR-079)', 'Direct delivery also records the receiver name plus a signature or photo (BR-080).');
    }
    if (c.id === 'delivered') {
      return '<span class="chip success pm-chip-lg"><span class="dot"></span>Delivered</span>';
    }
    var html = '<button class="btn btn-primary pm-btn-lg" data-act="advance" data-id="' + job.id + '">' + ic('check') + label + '</button>';
    if (gated) {
      html += PM_lockNote('Operators update their assigned stage only (C45, BR-078)', 'Each stage stores the actor, start, end and remarks. An unassigned operator cannot update this stage.');
    }
    return html;
  }

  function PM_jobBody(job) {
    var c = PM_curStage(job), lg = job.log[c.id];
    var qcNote = '';
    if (job.reprints > 0) qcNote = PM_banner('warn', 'Linked Reprint Sub-Batch (BR-077)', 'The ' + job.reprints + ' card(s) that failed QC form a linked Reprint Sub-Batch. Failing cards are reprinted; passing cards continue.');
    if (job.attempts > 1) qcNote += PM_banner('danger', 'Attempt ' + job.attempts + ' — repeated QC failure', 'The attempt count increments on each repeated failure at QC. This job needs attention before it moves on.');
    return '<div class="pm-job-body">' + PM_stepper(job) +
      '<div class="grid-12" style="margin-top:6px">' +
      '<div class="card span-6" style="box-shadow:none;background:var(--surface-container-lowest)"><dl class="kv">' +
      '<dt>Product</dt><dd>' + PM_es(job.product) + '</dd>' +
      '<dt>Quantity</dt><dd class="num">' + PM_num(job.qty) + ' cards</dd>' +
      '<dt>Packed</dt><dd class="num">' + PM_num(job.packed) + '</dd>' +
      '<dt>Dispatched</dt><dd class="num">' + PM_num(job.dispatched) + '</dd>' +
      '<dt>Vendor</dt><dd>' + PM_es(job.vendor) + '</dd>' +
      '<dt>Operator on stage</dt><dd>' + (job.operator ? PM_es(job.operator) : '<em>Unassigned</em>') + '</dd>' +
      '</dl></div>' +
      '<div class="card span-6" style="box-shadow:none;background:var(--surface-container-lowest)"><dl class="kv">' +
      '<dt>Current stage</dt><dd>' + PM_es(c.label) + '</dd>' +
      '<dt>Stage actor</dt><dd>' + (lg && lg.actor ? PM_es(lg.actor) : '<em>Not started</em>') + '</dd>' +
      '<dt>Start</dt><dd>' + (lg && lg.start ? PM_es(lg.start) : '—') + '</dd>' +
      '<dt>End</dt><dd>' + (lg && lg.end ? PM_es(lg.end) : '—') + '</dd>' +
      '<dt>Remarks</dt><dd>' + (lg && lg.remarks ? PM_es(lg.remarks) : '—') + '</dd>' +
      '<dt>Last update</dt><dd>' + PM_es(job.updated) + '</dd>' +
      '</dl>' + PM_actionButton(job) + '</div></div>' +
      (job.hold ? '<div style="margin-top:14px">' + PM_banner('danger', 'On hold — ' + PM_es(job.hold.reason), 'Placed by ' + PM_es(job.hold.by) + ' · vendor notification: ' + PM_es(job.hold.notified) + '. Approved data cannot be changed by the Production Manager (BR-082).') + '</div>' : '') +
      (qcNote ? '<div style="margin-top:14px">' + qcNote + '</div>' : '') +
      '</div>';
  }

  function PM_jobCard(job) {
    return '<div class="pm-job"><div class="pm-job-head">' +
      '<span class="pm-job-id">' + PM_es(job.id) + '</span>' +
      PM_chip(job.vendor, 'primary') +
      '<span class="card-sub">' + PM_es(job.client) + ' · ' + PM_es(job.product) + '</span>' +
      '<span class="spacer" style="margin-left:auto"></span>' +
      PM_chip(PM_overall(job), job.hold ? 'danger' : PM_overall(job) === 'Ready for Dispatch' ? 'success' : 'info') +
      '</div>' + PM_jobBody(job) + '</div>';
  }

  /* ------------------------------ routes ------------------------------ */
  var PM_routes = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Shop Floor' },
    { id: 'queue', label: 'Job Queue', icon: 'inbox', group: 'Shop Floor', badge: 2, badgeTone: 'info' },
    { id: 'active', label: 'Active Jobs', icon: 'printer', group: 'Shop Floor' },
    { id: 'qc', label: 'QC', icon: 'checkCircle', group: 'Shop Floor', badge: 1, badgeTone: 'warn' },
    { id: 'stages', label: 'Stages & Operators', icon: 'users', group: 'Shop Floor' },
    { id: 'dispatch', label: 'Dispatch', icon: 'truck', group: 'Shop Floor' },
    { id: 'holds', label: 'Holds & Exceptions', icon: 'flag', group: 'Exceptions', badge: 2, badgeTone: 'danger' },
    { id: 'machines', label: 'Machines', icon: 'server', group: 'Exceptions' }
  ];
  var PM_state = {
    route: 'dashboard', jobFilter: 'active', queueId: 'PO-3317', qcJobId: 'JC-4402',
    dispatchJobId: 'JC-4401', releaseId: 'H-101', qcPass: 'pass', qcDisp: 'rework', vendorFilter: 'all'
  };

  function PM_renderNav() {
    var html = '', lastGroup = null;
    PM_routes.forEach(function (r) {
      if (r.group !== lastGroup) {
        if (lastGroup !== null) html += '</div>';
        html += '<div class="nav-group-title">' + PM_es(r.group) + '</div>';
        lastGroup = r.group;
      }
      var badge = r.badge ? '<span class="nav-badge ' + (r.badgeTone || '') + '">' + PM_num(r.badge) + '</span>' : '';
      html += '<button class="nav-item' + (PM_state.route === r.id ? ' active' : '') + '" data-nav="' + r.id + '">' +
        ic(r.icon) + '<span class="nav-label">' + PM_es(r.label) + '</span>' + badge + '</button>';
    });
    html += '</div>';
    document.getElementById('pm-nav').innerHTML = html;
  }

  /* ------------------------------ screen: dashboard ------------------------------ */
  function PM_screenDashboard() {
    var counts = { queued: 0, printing: 0, qc: 0, hold: 0, ready: 0, dispatched: 0 };
    PM_jobs.forEach(function (j) {
      if (j.hold) { counts.hold++; }
      var c = PM_curStage(j).id;
      if (c === 'queued') counts.queued++;
      else if (c === 'printing') counts.printing++;
      else if (c === 'qc') counts.qc++;
      else if (c === 'ready') counts.ready++;
      else if (c === 'dispatched' || c === 'delivered') counts.dispatched++;
    });
    var kpis =
      PM_kpi('Jobs queued', 'inbox', PM_num(counts.queued), 'Awaiting Start printing', 0, [1, 1, 2, 1, 1, 1], '') +
      PM_kpi('Printing now', 'printer', PM_num(counts.printing), 'Across 2 presses', 1, [1, 2, 1, 2, 2, 2], '') +
      PM_kpi('In QC', 'checkCircle', PM_num(counts.qc), '1 awaiting disposition', 0, [0, 1, 1, 0, 1, 1], '') +
      PM_kpi('On hold', 'flag', PM_num(counts.hold), 'Vendor notified', -1, [0, 0, 1, 1, 2, 2], 'warn') +
      PM_kpi('Ready for dispatch', 'package', PM_num(counts.ready), 'QC-approved & packed', 1, [0, 1, 1, 1, 1, 1], '') +
      PM_kpi('Dispatched today', 'truck', PM_num(2), '1 courier · 1 partial', 1, [1, 2, 1, 0, 1, 2], '');
    var rows = PM_vendors.map(function (v) {
      var n = PM_jobs.filter(function (j) { return j.vendor === v.code; }).length;
      return '<tr><td><div class="cell-main">' + PM_es(v.name) + '</div><div class="cell-sub">' + PM_es(v.code) + ' · ' + PM_es(v.city) + '</div></td>' +
        '<td class="num">' + PM_num(n) + '</td>' +
        '<td>' + PM_chip('Assigned', 'success') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-tonal" data-nav="active">Open jobs</button></div></td></tr>';
    }).join('');
    var machines = PM_machines.map(function (m) {
      return '<div class="pm-machine"><div class="pm-card-head" style="margin-bottom:8px"><span class="m-name">' + PM_es(m.name) + '</span>' +
        '<span class="spacer" style="margin-left:auto"></span>' + PM_chip(m.status, m.tone) + '</div>' +
        '<div class="m-sub">' + PM_es(m.kind) + ' · ' + PM_es(m.id) + '</div>' +
        '<div class="m-job">Current job: <b>' + PM_es(m.job) + '</b></div>' +
        '<div class="progress' + (m.load >= 80 ? ' warn' : m.load === 0 ? '' : ' success') + '"><span style="width:' + m.load + '%"></span></div>' +
        '<div class="m-sub num" style="margin-top:6px">Load ' + PM_num(m.load) + '%</div></div>';
    }).join('');
    return PM_pageHead('Shop-floor dashboard', 'Assigned vendors only (BR-009) · no finance, margin or billing data on this console (C73). Tablet-first for gloved, fat-finger use.',
      '<button class="btn btn-tonal" data-nav="queue">' + ic('inbox') + 'Job queue (' + PM_num(2) + ')</button>') +
      '<div class="pm-stack">' +
      '<div class="pm-kpis">' + kpis + '</div>' +
      '<div class="grid-12">' +
      '<div class="card span-7"><div class="pm-card-head"><div class="card-title">My assigned vendors</div>' +
      '<span class="card-action chip primary">3 vendors</span></div>' +
      '<div class="table-wrap"><table class="data">' + PM_th('Vendor', 'Active jobs', 'Assignment', '') +
      '<tbody>' + rows + '</tbody></table></div>' +
      PM_banner('info', 'Assignment gates access (BR-009 / BR-010)', 'A PM with no vendor assignment sees no vendor data. Removing an assignment revokes access; active jobs must transfer first (C47).') +
      '</div>' +
      '<div class="card span-5"><div class="pm-card-head"><div class="card-title">Production by stage</div></div>' +
      '<div class="stat-list">' +
      '<div class="stat-row"><span class="stat-label">Queued for Print</span><span class="stat-val num">' + PM_num(counts.queued) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Printing</span><span class="stat-val num">' + PM_num(counts.printing) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">QC</span><span class="stat-val num">' + PM_num(counts.qc) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">On hold</span><span class="stat-val num">' + PM_num(counts.hold) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Ready for Dispatch</span><span class="stat-val num">' + PM_num(counts.ready) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Dispatched today</span><span class="stat-val num">' + PM_num(counts.dispatched) + '</span></div>' +
      '</div>' +
      PM_banner('success', 'QC-approved only', 'Dispatch quantities come from QC-approved, packed cards. Partial dispatch is tracked separately (C46).') +
      '</div></div>' +
      '<div><div class="pm-table-head"><h2>Machine / status board</h2><span class="spacer"></span><span class="chip info">Mock · live on tablet</span></div>' +
      '<div class="pm-machine-grid">' + machines + '</div></div>' +
      '</div>';
  }

  /* ------------------------------ screen: job queue ------------------------------ */
  function PM_screenQueue() {
    var rows = PM_orders.map(function (o, i) {
      var queued = !!o.job;
      var actions = queued
        ? '<button class="btn btn-sm btn-outline disabled" disabled>Queued</button>'
        : (o.released
          ? '<button class="btn btn-sm btn-primary" data-act="queue-verify" data-i="' + i + '">Verify &amp; queue</button>'
          : '<button class="btn btn-sm btn-outline disabled" disabled>Awaiting release</button>');
      return '<tr><td><div class="cell-main">' + PM_es(o.id) + '</div><div class="cell-sub">' + PM_es(o.client) + '</div></td>' +
        '<td>' + PM_chip(o.vendor, 'primary') + '</td>' +
        '<td class="cell-sub">' + PM_es(o.product) + '</td>' +
        '<td class="num">' + PM_num(o.qty) + '</td>' +
        '<td>' + (o.released ? PM_chip('Released', 'success') : PM_chip('Pending', 'warn')) + '</td>' +
        '<td class="cell-sub">' + PM_es(o.releasedAt) + '</td>' +
        '<td><div class="row-actions">' + actions + '<button class="icon-btn" data-act="more" aria-label="More">' + ic('more') + '</button></div></td></tr>';
    }).join('');
    return PM_pageHead('Job Queue', 'Incoming confirmed + released Print Orders (19.9) — verify, then queue for print. Printing cannot start without a confirmed, released order (BR-072).') +
      '<div class="pm-stack">' +
      '<div class="table-wrap"><table class="data">' + PM_th('Print order', 'Vendor', 'Product', 'Qty', 'Release', 'Released at', '') +
      '<tbody>' + rows + '</tbody></table></div>' +
      PM_banner('warn', 'Gate before production (BR-072)', 'A job card can only be queued from a confirmed, released Print Order. If release is missing, the row stays locked and cannot be queued.') +
      PM_lockNote('Operators cannot queue orders', 'Verifying and queuing a Print Order is a Production Manager action. Operators only update their assigned production stage (C45, BR-083).') +
      '</div>';
  }

  /* ------------------------------ screen: active jobs ------------------------------ */
  function PM_screenActive() {
    var f = PM_state.jobFilter;
    var list = PM_jobs.filter(function (j) {
      if (f === 'hold') return !!j.hold;
      if (f === 'reprint') return j.reprints > 0 || j.attempts > 1;
      if (f === 'delivered') return j.states.delivered === 'current' || j.states.delivered === 'done';
      return !j.hold && j.states.delivered !== 'current' && j.states.delivered !== 'done';
    });
    var cards = list.length
      ? list.map(PM_jobCard).join('')
      : PM_empty('package', 'No jobs in this view', 'Switch the filter above, or queue a released Print Order from the Job Queue.', '<button class="btn btn-primary" data-nav="queue">Open Job Queue</button>');
    return PM_pageHead('Active Jobs', 'Per-job production state machine — stages a product does not need are skipped automatically. Rework / Reprint / Scrap / Hold come from QC (19.9).',
      '<div class="segmented">' +
      ['active', 'hold', 'reprint', 'delivered'].map(function (k) {
        var l = k === 'active' ? 'In production' : k === 'hold' ? 'On hold' : k === 'reprint' ? 'Reprint / rework' : 'Delivered';
        return '<button class="' + (f === k ? 'active' : '') + '" data-act="job-filter" data-id="' + k + '">' + PM_es(l) + '</button>';
      }).join('') + '</div>') +
      '<div class="pm-stack">' + cards + '</div>';
  }

  /* ------------------------------ screen: QC ------------------------------ */
  function PM_screenQc() {
    var qcJobs = PM_jobs.filter(function (j) { return j.states.qc === 'current' || j.attempts > 0; });
    var rows = qcJobs.length ? qcJobs.map(function (j, i) {
      var res = j.attempts > 0 ? 'Fail → ' + (j.reprints > 0 ? 'Reprint' : 'Rework') : 'Awaiting QC';
      var tone = j.attempts > 0 ? 'danger' : 'warn';
      return '<tr><td><div class="cell-main">' + PM_es(j.id) + '</div><div class="cell-sub">' + PM_es(j.client) + '</div></td>' +
        '<td>' + PM_chip(j.vendor, 'primary') + '</td>' +
        '<td class="num">' + PM_num(j.qty) + '</td>' +
        '<td class="num">' + PM_num(j.attempts) + '</td>' +
        '<td>' + PM_chip(res, tone) + '</td>' +
        '<td>' + (j.states.qc === 'current'
          ? '<button class="btn btn-sm btn-primary" data-act="open-qc" data-id="' + j.id + '">Record QC</button>'
          : '<button class="btn btn-sm btn-outline" data-act="open-qc" data-id="' + j.id + '">Re-record</button>') +
        '</td></tr>';
    }).join('') : '';
    var table = qcJobs.length
      ? '<div class="table-wrap"><table class="data">' + PM_th('Job', 'Vendor', 'Qty', 'Attempts', 'QC result', '') +
        '<tbody>' + rows + '</tbody></table></div>'
      : PM_empty('checkCircle', 'Nothing awaiting QC', 'Jobs appear here when they reach the QC stage.');
    return PM_pageHead('Quality Control', 'Record pass / fail per stage (19.9, C31). Failed cards form a linked Reprint Sub-Batch; passing cards continue (BR-077). Attempt count rises on repeated failure.',
      '<button class="btn btn-primary" data-act="open-qc" data-id="' + PM_state.qcJobId + '">' + ic('checkCircle') + 'Record QC result</button>') +
      '<div class="pm-stack">' + table +
      PM_banner('danger', 'Data issues set a HOLD — you cannot change approved data (BR-082)', 'A design or data problem found during QC sets a HOLD flag and notifies the vendor. The Production Manager cannot edit approved student or template data; the vendor corrects it.') +
      '</div>';
  }

  /* ------------------------------ screen: stages & operators ------------------------------ */
  function PM_screenStages() {
    var actives = PM_jobs.filter(function (j) { return !j.hold && j.states.delivered !== 'current' && j.states.delivered !== 'done' && j.states.queued === 'done'; });
    var cards = actives.map(function (j) {
      var c = PM_curStage(j), lg = j.log[c.id];
      var assignedOps = PM_operators.filter(function (o) { return o.stages.indexOf(c.id) !== -1; });
      var opts = PM_operators.map(function (o) {
        return '<option' + (j.operator === o.name ? ' selected' : '') + '>' + PM_es(o.name) + '</option>';
      }).join('');
      var canWork = assignedOps.some(function (o) { return o.name === j.operator; });
      return '<div class="pm-stage"><div class="pm-stage-top">' +
        '<span class="pm-stage-name">' + PM_es(j.id) + ' · ' + PM_es(c.label) + '</span>' +
        '<span class="spacer" style="margin-left:auto"></span>' + PM_chip(j.vendor, 'primary') + '</div>' +
        '<div class="field" style="margin-bottom:6px"><label>Assign operator to this stage (C45)</label>' +
        '<select data-act="assign-op" data-id="' + j.id + '">' + opts + '</select></div>' +
        '<div class="pm-stage-meta">' +
        '<div>Actor<b>' + (lg && lg.actor ? PM_es(lg.actor) : '—') + '</b></div>' +
        '<div>Start / end<b>' + (lg && lg.start ? PM_es(lg.start) : '—') + ' / ' + (lg && lg.end ? PM_es(lg.end) : '—') + '</b></div>' +
        '<div style="grid-column:1/-1">Remarks<b>' + (lg && lg.remarks ? PM_es(lg.remarks) : '—') + '</b></div>' +
        '</div>' + (canWork
          ? '<div class="pm-qty-note">' + PM_es(j.operator) + ' is assigned to ' + PM_es(c.label) + ' — can update this stage.</div>'
          : PM_lockNote('Operator not assigned to ' + PM_es(c.label) + ' (C45)', 'An unassigned operator cannot update this stage. Assign an operator who covers it, or reassign the job.')) +
        '</div>';
    }).join('');
    var ops = PM_operators.map(function (o) {
      return '<tr><td><div class="cell-main">' + PM_es(o.name) + '</div><div class="cell-sub">' + PM_es(o.id) + '</div></td>' +
        '<td class="cell-sub">' + (o.stages.length ? o.stages.map(PM_es).join(', ') : '<em>None</em>') + '</td>' +
        '<td>' + PM_chip(o.status, o.status === 'On shift' ? 'success' : 'warn') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-outline" data-act="edit-op" data-id="' + o.id + '">Edit stages</button></div></td></tr>';
    }).join('');
    return PM_pageHead('Stages & Operators', 'Assign operators to production stages (C45). Each stage stores the actor, start, end and remarks (BR-078).') +
      '<div class="pm-stack">' +
      '<div><div class="pm-table-head"><h2>Active stage assignments</h2><span class="spacer"></span><span class="chip info">' + PM_num(actives.length) + ' jobs</span></div>' +
      '<div class="pm-stage-grid">' + cards + '</div></div>' +
      '<div><div class="pm-table-head"><h2>Operator roster</h2></div>' +
      '<div class="table-wrap"><table class="data">' + PM_th('Operator', 'Stages covered', 'Status', '') +
      '<tbody>' + ops + '</tbody></table></div></div>' +
      '</div>';
  }

  /* ------------------------------ screen: dispatch ------------------------------ */
  function PM_screenDispatch() {
    var ready = PM_jobs.filter(function (j) { return PM_curStage(j).id === 'ready'; });
    var rrows = ready.length ? ready.map(function (j) {
      return '<tr><td><div class="cell-main">' + PM_es(j.id) + '</div><div class="cell-sub">' + PM_es(j.client) + '</div></td>' +
        '<td>' + PM_chip(j.vendor, 'primary') + '</td>' +
        '<td class="num">' + PM_num(j.qty) + '</td>' +
        '<td class="num">' + PM_num(j.packed) + '</td>' +
        '<td>' + PM_chip('Ready', 'success') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-primary" data-act="open-dispatch" data-id="' + j.id + '">Record dispatch</button></div></td></tr>';
    }).join('') : '';
    var readyTable = ready.length
      ? '<div class="table-wrap"><table class="data">' + PM_th('Job', 'Vendor', 'Qty', 'Packed', 'State', '') +
        '<tbody>' + rrows + '</tbody></table></div>'
      : PM_empty('truck', 'Nothing ready for dispatch', 'Jobs appear here once they are QC-approved and fully packed.');
    var drows = PM_dispatches.map(function (d) {
      return '<tr><td><div class="cell-main">' + PM_es(d.id) + '</div><div class="cell-sub">' + PM_es(d.client) + '</div></td>' +
        '<td>' + PM_chip(d.vendor, 'primary') + '</td>' +
        '<td>' + PM_es(d.mode) + '</td>' +
        '<td class="cell-sub">' + PM_es(d.courier) + '<br>' + PM_es(d.tracking) + '</td>' +
        '<td class="num">' + PM_num(d.packages) + '</td>' +
        '<td class="num">' + PM_num(d.qty) + '</td>' +
        '<td>' + PM_chip(d.state, d.tone) + '</td>' +
        '<td><div class="row-actions"><button class="icon-btn" data-act="more" aria-label="More">' + ic('more') + '</button></div></td></tr>';
    }).join('');
    return PM_pageHead('Dispatch', 'Mark Ready for Dispatch only for QC-approved, packed quantities (C46). Partial dispatch is tracked separately; Delivered requires an earlier Dispatched (BR-079).') +
      '<div class="pm-stack">' +
      '<div><div class="pm-table-head"><h2>Ready for dispatch</h2></div>' + readyTable +
      PM_lockNote('Dispatch quantity = QC-approved, packed only', 'You cannot dispatch more than the packed quantity. The balance after a partial dispatch stays tracked on the job (C46).') +
      '</div>' +
      '<div><div class="pm-table-head"><h2>Dispatch records</h2><span class="spacer"></span><span class="chip info">' + PM_num(PM_dispatches.length) + ' records</span></div>' +
      '<div class="table-wrap"><table class="data">' + PM_th('Job', 'Vendor', 'Mode', 'Courier / tracking', 'Pkgs', 'Qty', 'State', '') +
      '<tbody>' + drows + '</tbody></table></div>' +
      PM_banner('info', 'Direct delivery (BR-080)', 'A direct handover records the receiver name plus a signature or photo as proof. Courier dispatch records the courier and tracking number.') +
      '</div></div>';
  }

  /* ------------------------------ screen: holds & exceptions ------------------------------ */
  function PM_screenHolds() {
    var rows = PM_holds.map(function (h, i) {
      var act = h.released
        ? PM_chip('Released', 'success')
        : '<button class="btn btn-sm btn-primary" data-act="open-release" data-id="' + h.id + '">Release from hold</button>';
      return '<tr><td><div class="cell-main">' + PM_es(h.id) + '</div><div class="cell-sub">' + PM_es(h.job) + '</div></td>' +
        '<td>' + PM_chip(h.vendor, 'primary') + '</td>' +
        '<td class="cell-sub">' + PM_es(h.reason) + '</td>' +
        '<td>' + PM_chip(h.notified, h.tone) + '</td>' +
        '<td class="cell-sub">' + PM_es(h.by) + '<br>' + PM_es(h.when) + '</td>' +
        '<td><div class="row-actions">' + act + '</div></td></tr>';
    }).join('');
    return PM_pageHead('Holds & Exceptions', 'Hold list with reason and vendor notification status. Release from hold only when the blocker is resolved — audited.') +
      '<div class="pm-stack">' +
      '<div class="table-wrap"><table class="data">' + PM_th('Hold', 'Vendor', 'Reason', 'Vendor notified', 'By', '') +
      '<tbody>' + rows + '</tbody></table></div>' +
      PM_banner('warn', 'Data-issue holds cannot be cleared by changing data (BR-082)', 'A hold raised for a design or data issue is released only after the vendor corrects the approved data. The Production Manager never edits approved data.') +
      '</div>';
  }

  /* ------------------------------ screen: machines ------------------------------ */
  function PM_screenMachines() {
    var cards = PM_machines.map(function (m) {
      return '<div class="pm-machine"><div class="pm-card-head" style="margin-bottom:8px"><span class="m-name">' + PM_es(m.name) + '</span>' +
        '<span class="spacer" style="margin-left:auto"></span>' + PM_chip(m.status, m.tone) + '</div>' +
        '<div class="m-sub">' + PM_es(m.kind) + ' · ' + PM_es(m.id) + '</div>' +
        '<div class="m-job">Current job: <b>' + PM_es(m.job) + '</b></div>' +
        '<div class="progress' + (m.load >= 80 ? ' warn' : m.load === 0 ? '' : ' success') + '"><span style="width:' + m.load + '%"></span></div>' +
        '<div class="m-sub num" style="margin-top:6px">Load ' + PM_num(m.load) + '%</div></div>';
    }).join('');
    return PM_pageHead('Machines', 'Optional tablet status board — machine status and load. Mock data.') +
      '<div class="pm-stack"><div class="pm-machine-grid">' + cards + '</div>' +
      PM_banner('info', 'Tablet board', 'Mounted on the shop floor, this board is read at a glance by operators. It shows machine state only — no order values or finance data (C73).') +
      '</div>';
  }

  var PM_screens = {
    dashboard: PM_screenDashboard,
    queue: PM_screenQueue,
    active: PM_screenActive,
    qc: PM_screenQc,
    stages: PM_screenStages,
    dispatch: PM_screenDispatch,
    holds: PM_screenHolds,
    machines: PM_screenMachines
  };
