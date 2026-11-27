
  /* ------------------------------ render ------------------------------ */
  function PM_render() {
    var r = PM_routes.filter(function (x) { return x.id === PM_state.route; })[0] || PM_routes[0];
    var idx = PM_routes.indexOf(r) + 1;
    var badge = document.getElementById('pm-badge');
    var title = document.getElementById('pm-title');
    if (badge) badge.textContent = 'PM' + idx;
    if (title) title.textContent = r.label;
    var view = document.getElementById('view');
    view.innerHTML = (PM_screens[r.id] || PM_screenDashboard)();
    window.W_closeNav();
  }

  /* ------------------------------ notifications ------------------------------ */
  function PM_renderNotifs() {
    var items = [
      { t: '2 Print Orders ready to queue', m: 'PO-3317 · PO-3318 released — verify then queue (19.9)', tone: 'info' },
      { t: '1 job awaiting QC disposition', m: 'JC-4402 at QC · record pass / fail (BR-077)', tone: 'warn' },
      { t: '1 job on data-issue hold', m: 'JC-4404 section mismatch · vendor notified, data locked (BR-082)', tone: 'danger' },
      { t: '1 job ready for dispatch', m: 'JC-4401 packed 1,840 · QC-approved, record dispatch (C46)', tone: 'success' }
    ];
    document.getElementById('pmNotifsBody').innerHTML = items.map(function (n) {
      return '<div class="banner ' + n.tone + '" style="margin-bottom:10px">' + ic(n.tone === 'info' ? 'info' : 'alert') +
        '<div><strong>' + PM_es(n.t) + '</strong>' + PM_es(n.m) + '</div></div>';
    }).join('');
  }

  /* ------------------------------ modal: start printing (BR-072 / BR-083) ------------------------------ */
  function PM_openStart(id) {
    var j = null;
    PM_jobs.forEach(function (x) { if (x.id === id) j = x; });
    if (!j) return;
    PM_state.startId = id;
    var order = null;
    PM_orders.forEach(function (o) { if (o.id === j.po) order = o; });
    var released = !!(order && order.released);
    var body = document.getElementById('pmStartBody');
    body.innerHTML =
      '<dl class="kv"><dt>Job card</dt><dd class="num">' + PM_es(j.id) + '</dd>' +
      '<dt>Print order</dt><dd class="num">' + PM_es(j.po) + (order ? ' · ' + PM_es(order.client) : '') + '</dd>' +
      '<dt>Product</dt><dd>' + PM_es(j.product) + '</dd>' +
      '<dt>Quantity</dt><dd class="num">' + PM_num(j.qty) + ' cards</dd>' +
      '<dt>Vendor</dt><dd>' + PM_es(j.vendor) + '</dd>' +
      '<dt>Assigned operator</dt><dd>' + (j.operator ? PM_es(j.operator) : '<em>None — assign in Stages</em>') + '</dd></dl>' +
      '<div style="margin-top:14px">' + (released
        ? PM_banner('success', 'Confirmed + released order present', 'This job was queued from a confirmed, released Print Order, so printing may start (BR-072).')
        : PM_banner('danger', 'Blocked — no confirmed, released order (BR-072)', 'Printing cannot start without a confirmed, released Print Order. Verify and queue it in the Job Queue first.')) + '</div>' +
      '<div style="margin-top:14px">' + PM_banner('danger', 'Production Manager only (BR-083)', 'Operators cannot start printing. Starting moves the job Queued for Print → Printing and stamps the press stage with your name.') + '</div>' +
      '<div class="field"><label>Type RELEASE to confirm</label><input id="pmStartConfirm" placeholder="RELEASE" autocomplete="off">' +
      '<div class="hint">Big gated action — typed confirmation, audited.</div></div>';
    var btn = document.getElementById('pmStartGo');
    if (btn) btn.disabled = !released;
    window.W_openModal('pmModalStart');
  }

  function PM_confirmStart() {
    var val = (document.getElementById('pmStartConfirm') || {}).value || '';
    var j = null;
    PM_jobs.forEach(function (x) { if (x.id === PM_state.startId) j = x; });
    if (!j) return;
    var order = null;
    PM_orders.forEach(function (o) { if (o.id === j.po) order = o; });
    if (!(order && order.released)) { window.W_toast('Blocked — no confirmed, released order (BR-072)'); return; }
    if (val.trim().toUpperCase() !== 'RELEASE') { window.W_toast('Type RELEASE exactly to confirm'); return; }
    j.states.queued = 'done';
    j.states.printing = 'current';
    j.operator = j.operator || 'Rakesh Pawar';
    j.log.printing = { actor: PM_ME.name, start: '25 Nov 11:40', end: '', remarks: 'Started by Production Manager (BR-083)' };
    j.updated = '25 Nov 11:40';
    window.W_closeModal('pmModalStart');
    window.W_toast('Printing started on ' + j.id + ' · Queued → Printing');
    PM_render();
  }

  /* ------------------------------ modal: QC disposition (19.9 / C31 / BR-077) ------------------------------ */
  function PM_openQc(id) {
    var j = null;
    PM_jobs.forEach(function (x) { if (x.id === id) j = x; });
    if (!j) { id = PM_state.qcJobId; PM_jobs.forEach(function (x) { if (x.id === id) j = x; }); }
    if (!j) return;
    PM_state.qcJobId = j.id;
    PM_state.qcPass = 'pass';
    PM_state.qcDisp = 'rework';
    var body = document.getElementById('pmQcBody');
    body.innerHTML =
      '<dl class="kv"><dt>Job</dt><dd class="num">' + PM_es(j.id) + '</dd>' +
      '<dt>Stage under QC</dt><dd>' + PM_es(j.states.qc === 'current' ? 'QC' : 'Re-record QC') + '</dd>' +
      '<dt>Vendor</dt><dd>' + PM_es(j.vendor) + '</dd>' +
      '<dt>Quantity</dt><dd class="num">' + PM_num(j.qty) + ' cards</dd>' +
      '<dt>Prior attempts</dt><dd class="num">' + PM_num(j.attempts) + '</dd></dl>' +
      '<div class="field" style="margin-top:14px"><label>QC result</label>' +
      '<div class="segmented" id="pmQcPassSeg">' +
      '<button class="active" data-act="qc-pass" data-id="pass">' + ic('check') + 'Pass</button>' +
      '<button data-act="qc-pass" data-id="fail">' + ic('xCircle') + 'Fail</button>' +
      '</div></div>' +
      '<div id="pmQcDispBox">' + PM_renderQcDisp(j) + '</div>';
    window.W_openModal('pmModalQc');
  }

  function PM_renderQcDisp(j) {
    if (PM_state.qcPass === 'pass') {
      return PM_banner('success', 'Pass', 'All cards at this stage pass. The job advances to the next stage it needs — stages the product does not need are skipped.') +
        '<div class="field"><label>Remarks</label><textarea placeholder="Optional — stored with the stage record (BR-078)"></textarea></div>';
    }
    return '<div class="field"><label>Disposition of failed cards (BR-077)</label>' +
      '<div class="segmented" id="pmQcDispSeg">' +
      [['rework', 'Rework'], ['reprint', 'Reprint'], ['scrap', 'Scrap'], ['hold', 'Hold']].map(function (p) {
        return '<button class="' + (PM_state.qcDisp === p[0] ? 'active' : '') + '" data-act="qc-disp" data-id="' + p[0] + '">' + PM_es(p[1]) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="form-row">' +
      '<div class="field"><label>Failing cards</label><input class="num" id="pmQcFail" value="4"></div>' +
      '<div class="field"><label>Stage</label><select id="pmQcStage">' +
      ['Printing', 'QC', 'Lamination', 'Cutting', 'Assembly', 'Packing'].map(function (s) {
        return '<option>' + PM_es(s) + '</option>';
      }).join('') + '</select></div></div>' +
      '<div class="field"><label>Reason</label><input id="pmQcReason" placeholder="e.g. Colour banding on reverse"></div>' +
      '<div id="pmQcDispNote">' + PM_dispNote() + '</div>';
  }

  function PM_dispNote() {
    var d = PM_state.qcDisp;
    if (d === 'rework') return PM_banner('warn', 'Rework', 'Failing cards go back to the previous production stage and are redone. Passing cards continue.');
    if (d === 'reprint') return PM_banner('warn', 'Reprint — linked Reprint Sub-Batch', 'Failing cards form a linked Reprint Sub-Batch and return to Printing. Attempt count increments on repeated failure.');
    if (d === 'scrap') return PM_banner('danger', 'Scrap', 'Failing cards are scrapped and the job quantity is reduced. Recorded against the stage.');
    return PM_banner('danger', 'Hold', 'The job is placed on hold. If the cause is a design or data issue, a HOLD flag is set and the vendor is notified — approved data cannot be changed by the Production Manager (BR-082).');
  }

  function PM_saveQc() {
    var j = null;
    PM_jobs.forEach(function (x) { if (x.id === PM_state.qcJobId) j = x; });
    if (!j) return;
    var pass = PM_state.qcPass === 'pass';
    var failBox = document.getElementById('pmQcFail');
    var failN = failBox ? (Number(failBox.value) || 0) : 0;
    if (pass) {
      j.states.qc = 'done';
      j.log.qc = { actor: 'Farida Khan', start: '25 Nov 11:50', end: '25 Nov 12:30', remarks: 'Pass' };
      var next = PM_nextStage(j);
      if (next) j.states[next.id] = 'current';
      j.updated = '25 Nov 12:30';
      window.W_closeModal('pmModalQc');
      window.W_toast('QC pass on ' + j.id + ' · moved to ' + (next ? next.label : 'next stage'));
    } else {
      var d = PM_state.qcDisp;
      j.attempts = (j.attempts || 0) + 1;
      j.states.qc = 'done';
      j.log.qc = { actor: 'Farida Khan', start: '25 Nov 11:50', end: '25 Nov 12:30', remarks: 'Fail — ' + PM_num(failN) + ' card(s), ' + d };
      if (d === 'rework') {
        var back = PM_REWORK_TARGET;
        var tgt = null;
        PM_visibleStages(j).forEach(function (s) { if (s.id === 'printing') tgt = s; });
        if (tgt) { j.states.printing = 'current'; }
        j.reworkCount = failN;
        j.updated = '25 Nov 12:30';
        window.W_closeModal('pmModalQc');
        window.W_toast('Rework recorded · ' + PM_num(failN) + ' card(s) back to Printing · attempt ' + j.attempts);
      } else if (d === 'reprint') {
        j.reprints = (j.reprints || 0) + failN;
        j.states.printing = 'current';
        j.updated = '25 Nov 12:30';
        window.W_closeModal('pmModalQc');
        window.W_toast('Reprint Sub-Batch of ' + PM_num(failN) + ' card(s) raised · attempt ' + j.attempts);
      } else if (d === 'scrap') {
        j.qty = Math.max(0, j.qty - failN);
        var nx = PM_nextStage(j);
        if (nx) j.states[nx.id] = 'current';
        j.updated = '25 Nov 12:30';
        window.W_closeModal('pmModalQc');
        window.W_toast(PM_num(failN) + ' card(s) scrapped · quantity reduced to ' + PM_num(j.qty));
      } else {
        j.hold = { reason: 'QC hold — ' + ((document.getElementById('pmQcReason') || {}).value || 'defect found'), by: 'Farida Khan', notified: 'Notified', tone: 'success' };
        PM_holds.unshift({ id: 'H-10' + (PM_holds.length + 1), job: j.id, vendor: j.vendor, reason: j.hold.reason, notified: 'Notified', tone: 'success', by: 'Farida Khan', when: '25 Nov 12:30' });
        j.updated = '25 Nov 12:30';
        window.W_closeModal('pmModalQc');
        window.W_toast('Hold set on ' + j.id + ' · vendor notified (BR-082)');
      }
    }
    PM_renderNav();
    PM_render();
  }

  /* ------------------------------ modal: dispatch (C46 / BR-079 / BR-080) ------------------------------ */
  function PM_openDispatch(id) {
    var j = null;
    PM_jobs.forEach(function (x) { if (x.id === id) j = x; });
    if (!j) return;
    PM_state.dispatchJobId = j.id;
    PM_state.dispMode = 'Courier';
    var body = document.getElementById('pmDispBody');
    var maxQ = Math.max(0, (j.packed || 0) - (j.dispatched || 0));
    body.innerHTML =
      '<dl class="kv"><dt>Job</dt><dd class="num">' + PM_es(j.id) + '</dd>' +
      '<dt>Client</dt><dd>' + PM_es(j.client) + '</dd>' +
      '<dt>Vendor</dt><dd>' + PM_es(j.vendor) + '</dd>' +
      '<dt>Packed</dt><dd class="num">' + PM_num(j.packed) + '</dd>' +
      '<dt>Already dispatched</dt><dd class="num">' + PM_num(j.dispatched || 0) + '</dd>' +
      '<dt>Dispatchable now</dt><dd class="num">' + PM_num(maxQ) + '</dd></dl>' +
      '<div style="margin-top:14px">' + PM_banner('success', 'QC-approved & packed', 'Only the QC-approved, packed quantity can be dispatched (C46). The balance after a partial dispatch stays tracked on the job.') + '</div>' +
      '<div class="field"><label>Dispatch mode</label>' +
      '<div class="segmented" id="pmDispModeSeg">' +
      '<button class="active" data-act="disp-mode" data-id="Courier">' + ic('truck') + 'Courier</button>' +
      '<button data-act="disp-mode" data-id="Direct">' + ic('userCheck') + 'Direct handover</button>' +
      '</div></div>' +
      '<div id="pmDispModeBox">' + PM_renderDispMode() + '</div>' +
      '<div class="form-row">' +
      '<div class="field"><label>Package count</label><input class="num" id="pmDispPkgs" value="1"></div>' +
      '<div class="field"><label>Quantity dispatched</label><input class="num" id="pmDispQty" value="' + maxQ + '"><div class="hint">Cannot exceed ' + PM_num(maxQ) + '.</div></div>' +
      '</div>';
    window.W_openModal('pmModalDispatch');
  }

  function PM_renderDispMode() {
    if (PM_state.dispMode === 'Courier') {
      return '<div class="form-row">' +
        '<div class="field"><label>Courier</label><select id="pmDispCourier"><option>Blue Dart</option><option>Delhivery</option><option>DTDC</option><option>India Post</option></select></div>' +
        '<div class="field"><label>Tracking number</label><input id="pmDispTracking" placeholder="e.g. BD-7712890442"></div></div>';
    }
    return '<div class="form-row">' +
      '<div class="field"><label>Receiver name (BR-080)</label><input id="pmDispReceiver" placeholder="e.g. Fr. Joseph Mathew"></div>' +
      '<div class="field"><label>Proof</label><select id="pmDispProof"><option>Signature + photo</option><option>Signature</option><option>Photo</option></select></div></div>' +
      PM_banner('info', 'Direct delivery proof (BR-080)', 'A direct handover requires the receiver name plus a signature or photo before it is recorded.');
  }

  function PM_saveDispatch() {
    var j = null;
    PM_jobs.forEach(function (x) { if (x.id === PM_state.dispatchJobId) j = x; });
    if (!j) return;
    var maxQ = Math.max(0, (j.packed || 0) - (j.dispatched || 0));
    var qtyEl = document.getElementById('pmDispQty');
    var qty = qtyEl ? (Number(qtyEl.value) || 0) : 0;
    if (qty <= 0 || qty > maxQ) { window.W_toast('Quantity must be between 1 and ' + PM_num(maxQ)); return; }
    var direct = PM_state.dispMode === 'Direct';
    var receiver = (document.getElementById('pmDispReceiver') || {}).value || '';
    if (direct && !receiver.trim()) { window.W_toast('Direct delivery needs a receiver name (BR-080)'); return; }
    var courier = direct ? '—' : ((document.getElementById('pmDispCourier') || {}).value || '—');
    var tracking = direct ? '—' : ((document.getElementById('pmDispTracking') || {}).value || 'Not recorded');
    j.dispatched = (j.dispatched || 0) + qty;
    var balance = (j.packed || 0) - j.dispatched;
    j.dispatch = {
      mode: direct ? 'Direct handover' : 'Courier', courier: courier, tracking: tracking,
      packages: Number((document.getElementById('pmDispPkgs') || {}).value) || 1, qty: qty,
      when: '25 Nov 12:40', partial: balance > 0, balance: balance,
      receiver: direct ? receiver : undefined,
      proof: direct ? ((document.getElementById('pmDispProof') || {}).value || '') : undefined
    };
    j.states.ready = 'done';
    j.states.dispatched = 'current';
    j.updated = '25 Nov 12:40';
    PM_dispatches.unshift({
      id: j.id, vendor: j.vendor, client: j.client, mode: direct ? 'Direct handover' : 'Courier',
      courier: courier, tracking: tracking, packages: j.dispatch.packages, qty: qty,
      state: balance > 0 ? 'Partial' : 'In transit', tone: balance > 0 ? 'warn' : 'info', when: '25 Nov 12:40'
    });
    window.W_closeModal('pmModalDispatch');
    window.W_toast((balance > 0 ? 'Partial dispatch recorded · balance ' + PM_num(balance) : 'Dispatch recorded · Ready for Dispatch → Dispatched'));
    PM_renderNav();
    PM_render();
  }

  /* ------------------------------ modal: release from hold ------------------------------ */
  function PM_openRelease(id) {
    var h = null;
    PM_holds.forEach(function (x) { if (x.id === id) h = x; });
    if (!h) return;
    PM_state.releaseId = h.id;
    document.getElementById('pmRelBody').innerHTML =
      '<dl class="kv"><dt>Hold</dt><dd class="num">' + PM_es(h.id) + '</dd>' +
      '<dt>Job</dt><dd class="num">' + PM_es(h.job) + '</dd>' +
      '<dt>Vendor</dt><dd>' + PM_es(h.vendor) + '</dd>' +
      '<dt>Reason</dt><dd>' + PM_es(h.reason) + '</dd>' +
      '<dt>Vendor notified</dt><dd>' + PM_es(h.notified) + '</dd></dl>' +
      '<div style="margin-top:14px">' + PM_banner('warn', 'Release only when resolved', 'Confirm the blocker is resolved. If the hold was for a design or data issue, the vendor must have corrected the approved data first (BR-082).') + '</div>' +
      '<div class="field"><label>Resolution note (audited)</label><textarea placeholder="What was resolved, and by whom"></textarea></div>';
    window.W_openModal('pmModalRelease');
  }

  function PM_confirmRelease() {
    var h = null;
    PM_holds.forEach(function (x) { if (x.id === PM_state.releaseId) h = x; });
    if (!h) return;
    h.released = true;
    PM_jobs.forEach(function (j) {
      if (j.id === h.job) {
        j.hold = null;
        var c = PM_curStage(j);
        if (c.state === 'done') {
          var n = PM_nextStage(j);
          if (n) j.states[n.id] = 'current';
        }
        j.updated = '25 Nov 12:45';
      }
    });
    window.W_closeModal('pmModalRelease');
    window.W_toast('Hold ' + h.id + ' released · job resumes production');
    PM_renderNav();
    PM_render();
  }

  /* ------------------------------ actions ------------------------------ */
  function PM_act(action, el) {
    var id = el.getAttribute('data-id');
    var i = el.getAttribute('data-i');
    switch (action) {
      case 'open-notifs': PM_renderNotifs(); window.W_openModal('pmModalNotifs'); break;
      case 'close-notifs': window.W_closeModal('pmModalNotifs'); break;
      case 'more': window.W_toast('Row actions · view / more'); break;
      case 'job-filter': PM_state.jobFilter = id; PM_render(); break;
      case 'queue-verify':
        var o = PM_orders[Number(i)];
        if (o) {
          if (!o.released) { window.W_toast('Blocked — order not released (BR-072)'); break; }
          if (o.job) { window.W_toast('Already queued as ' + o.job); break; }
          o.verified = true; o.verifiedAt = '25 Nov 11:35';
          o.job = 'JC-44' + (10 + Number(i));
          var vendor = o.vendor;
          PM_jobs.unshift({
            id: o.job, po: o.id, client: o.client, vendor: vendor, product: o.product, qty: o.qty,
            packed: 0, dispatched: 0,
            needs: { lamination: true, cutting: true, assembly: o.product.indexOf('lanyard') !== -1 },
            states: { queued: 'current', printing: 'pending', qc: 'pending', lamination: 'pending', cutting: 'pending', packing: 'pending', ready: 'pending', dispatched: 'pending', delivered: 'pending' },
            log: {}, hold: null, attempts: 0, reprints: 0, operator: '', updated: '25 Nov 11:35'
          });
          window.W_toast(o.id + ' verified & queued as ' + o.job + ' · ready for Start printing');
          PM_renderNav();
          PM_render();
        }
        break;
      case 'open-start': PM_openStart(id); break;
      case 'close-start': window.W_closeModal('pmModalStart'); break;
      case 'confirm-start': PM_confirmStart(); break;
      case 'open-qc': PM_openQc(id); break;
      case 'close-qc': window.W_closeModal('pmModalQc'); break;
      case 'qc-pass':
        PM_state.qcPass = id;
        var seg = document.getElementById('pmQcPassSeg');
        if (seg) Array.prototype.forEach.call(seg.querySelectorAll('button'), function (b) { b.classList.toggle('active', b.getAttribute('data-id') === id); });
        var box = document.getElementById('pmQcDispBox');
        if (box) box.innerHTML = PM_renderQcDisp(null);
        break;
      case 'qc-disp':
        PM_state.qcDisp = id;
        var seg2 = document.getElementById('pmQcDispSeg');
        if (seg2) Array.prototype.forEach.call(seg2.querySelectorAll('button'), function (b) { b.classList.toggle('active', b.getAttribute('data-id') === id); });
        var note = document.getElementById('pmQcDispNote');
        if (note) note.innerHTML = PM_dispNote();
        break;
      case 'save-qc': PM_saveQc(); break;
      case 'advance':
        var j = null;
        PM_jobs.forEach(function (x) { if (x.id === id) j = x; });
        if (j) {
          var c = PM_curStage(j);
          j.states[c.id] = 'done';
          if (!j.log[c.id]) j.log[c.id] = { actor: j.operator || 'R. Shinde', start: '25 Nov 11:00', end: '25 Nov 12:00', remarks: 'Completed' };
          var n = PM_nextStage(j);
          if (n) j.states[n.id] = 'current';
          j.updated = '25 Nov 12:00';
          window.W_toast(j.id + ' · ' + c.label + ' → ' + (n ? n.label : 'complete'));
          PM_renderNav();
          PM_render();
        }
        break;
      case 'confirm-deliver':
        var jd = null;
        PM_jobs.forEach(function (x) { if (x.id === id) jd = x; });
        if (jd) {
          if (!jd.dispatch) { window.W_toast('Delivered requires an earlier Dispatched (BR-079)'); break; }
          jd.states.dispatched = 'done';
          jd.states.delivered = 'done';
          jd.updated = '25 Nov 13:00';
          window.W_toast(jd.id + ' marked Delivered · earlier Dispatched recorded (BR-079)');
          PM_render();
        }
        break;
      case 'open-dispatch': PM_openDispatch(id); break;
      case 'close-dispatch': window.W_closeModal('pmModalDispatch'); break;
      case 'disp-mode':
        PM_state.dispMode = id;
        var ms = document.getElementById('pmDispModeSeg');
        if (ms) Array.prototype.forEach.call(ms.querySelectorAll('button'), function (b) { b.classList.toggle('active', b.getAttribute('data-id') === id); });
        var mb = document.getElementById('pmDispModeBox');
        if (mb) mb.innerHTML = PM_renderDispMode();
        break;
      case 'save-dispatch': PM_saveDispatch(); break;
      case 'open-release': PM_openRelease(id); break;
      case 'close-release': window.W_closeModal('pmModalRelease'); break;
      case 'confirm-release': PM_confirmRelease(); break;
      case 'assign-op':
        var jo = null;
        PM_jobs.forEach(function (x) { if (x.id === id) jo = x; });
        if (jo) {
          var val = el.value;
          jo.operator = val;
          var op = null;
          PM_operators.forEach(function (o) { if (o.name === val) op = o; });
          var c2 = PM_curStage(jo);
          var ok = op && op.stages.indexOf(c2.id) !== -1;
          window.W_toast(ok
            ? val + ' assigned to ' + c2.label + ' on ' + jo.id
            : val + ' assigned, but does not cover ' + c2.label + ' — cannot update this stage (C45)');
          PM_render();
        }
        break;
      case 'edit-op': window.W_toast('Edit the stages this operator covers (C45)'); break;
      default: break;
    }
  }

  /* ------------------------------ wiring ------------------------------ */
  function PM_wire() {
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
        PM_state.route = nav.getAttribute('data-nav');
        PM_renderNav(); PM_render(); return;
      }
      var actEl = t.closest ? t.closest('[data-act]') : null;
      if (!actEl) return;
      var act = actEl.getAttribute('data-act');
      if (act === 'toggle-theme') { window.W_toggleTheme(); return; }
      if (act === 'toggle-nav') {
        if (window.matchMedia('(max-width:820px)').matches) window.W_toggleNav();
        else window.W_toggleRail();
        return;
      }
      if (act === 'assign-op' || act === 'rate-input') return;
      PM_act(act, actEl);
    });

    Array.prototype.forEach.call(document.querySelectorAll('.modal-scrim'), function (sc) {
      sc.addEventListener('click', function (e) {
        if (e.target === sc) sc.classList.remove('open');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') window.W_closeModal();
    });
  }

  PM_wire();
  PM_renderNav();
  PM_render();
})();
