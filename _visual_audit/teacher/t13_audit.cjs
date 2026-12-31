// t13_audit.cjs — T13 FRESH live CDP audit for EdumID teacher app.
// Fresh tab, proven login recipe, scroll-into-view, real taps.
// Per tap: TARGET rect, API_CALLS_AFTER_TAP (method+url+status), SCREEN_CHANGED, press-state md5.
// NO prior-evidence substitution. If CDP fails mid-run: print exact error + STOP.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const OUT = 'D:/_edumid_main_all/_visual_audit/teacher';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- CDP client ----------
class C {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.p = new Map();
    this.netCalls = [];   // {method, url, status, reqId}
    this._pendingReqs = new Map(); // reqId -> {method, url}
    ws.addEventListener('message', e => {
      const m = JSON.parse(e.data);
      if (m.method === 'Network.requestWillBeSent') {
        const r = m.params.request;
        if (/\/api\/v1\//.test(r.url)) {
          this._pendingReqs.set(m.params.requestId, { method: r.method, url: r.url });
        }
      }
      if (m.method === 'Network.responseReceived') {
        const r = m.params.response;
        if (/\/api\/v1\//.test(r.url)) {
          const pre = this._pendingReqs.get(m.params.requestId) || {};
          this.netCalls.push({ method: pre.method || '?', url: r.url.replace('http://192.168.29.233:3000','').replace('http://127.0.0.1:3000',''), status: r.status });
          this._pendingReqs.delete(m.params.requestId);
        }
      }
      if (m.id && this.p.has(m.id)) {
        const x = this.p.get(m.id); this.p.delete(m.id);
        m.error ? x.reject(new Error(JSON.stringify(m.error))) : x.resolve(m.result);
      }
    });
  }
  send(m, p = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.p.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify({ id, method: m, params: p }));
      setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); rej(new Error('timeout ' + m)); } }, 40000);
    });
  }
  async eval(x) {
    const r = await this.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('EVAL_EXC: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  }
  async semFull() {
    await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`);
    await sleep(900);
    return this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim(),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0&&x.h>0))()`);
  }
  async screenName() {
    const t = await this.semFull();
    const head = t.find(x => x.text && /^T\d+/.test(x.text) && x.y < 45 && x.y >= 0);
    return head ? head.text.split('\n')[0] : 'unknown';
  }
  async shot(f) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const full = path.join(OUT, f);
    fs.writeFileSync(full, Buffer.from(r.data, 'base64'));
    return { file: f, bytes: fs.statSync(full).size };
  }
  // Click with press-state capture (clipped md5 of full screenshot before/during press)
  async clickPressState(x, y, tag) {
    const before = await this.send('Page.captureScreenshot', { format: 'png' });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(120);
    const during = await this.send('Page.captureScreenshot', { format: 'png' });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(2600);
    const md5 = (b) => crypto.createHash('md5').update(Buffer.from(b.data, 'base64')).digest('hex').slice(0, 10);
    const bm = md5(before), dm = md5(during);
    return { press_md5_before: bm, press_md5_during: dm, press_state_changed: bm !== dm };
  }
  // Scroll so a node's centre y is within [100,760]; returns node or null.
  async scrollIntoView(label) {
    let tree = await this.semFull();
    let node = tree.find(n => n.text && n.text.startsWith(label));
    for (let k = 0; k < 16; k++) {
      if (!node) return { found: false, node: null };
      const cy = node.y + node.h / 2;
      if (cy >= 100 && cy <= 760) return { found: true, node };
      const dy = cy > 760 ? 280 : -280;
      await this.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 195, y: 400, deltaX: 0, deltaY: dy });
      await sleep(700);
      tree = await this.semFull();
      node = tree.find(n => n.text && n.text.startsWith(label));
    }
    return { found: !!node, node, outOfReach: true };
  }
  async tapLabel(label, tag) {
    const sc = await this.scrollIntoView(label);
    if (!sc.found || !sc.node) return { tag, label, target: null, dead_tap: true, reason: 'element-not-found', api_calls: [], screen_changed: false, press: null };
    const n = sc.node;
    const tx = n.x + Math.round(n.w / 2), ty = n.y + Math.round(n.h / 2);
    const rect = { x: n.x, y: n.y, w: n.w, h: n.h, tapX: tx, tapY: ty, centreY: ty };
    const before = await this.screenName();
    const press = await this.clickPressState(tx, ty, tag);
    const after = await this.screenName();
    // capture screen after (full semantics short)
    const afterTree = await this.semFull();
    return {
      tag, label, target: rect, dead_tap: false, reason: 'tapped',
      api_calls: this.netCalls.slice(), screen_changed: before !== after,
      screen_before: before, screen_after: after, press,
      after_short: afterTree.filter(x => x.text && x.text.length < 70).map(x => x.text.replace(/\n/g, '|')).slice(0, 14)
    };
  }
  // Find a node in tree by regex, return node
  findNode(tree, re) { return tree.find(n => n.text && re.test(n.text)); }
}

// ---------- Login (proven recipe) ----------
async function login(c) {
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`);
  await sleep(1200);
  const by = (re) => c.eval(`(()=>{const n=[...document.querySelectorAll('flt-semantics')].find(i=>${re.toString()} && (i.textContent||'').trim());if(!n)return null;const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
  const clickAt = async (pt) => { if(!pt) return false; await c.send('Input.dispatchMouseEvent',{type:'mousePressed',x:pt.x,y:pt.y,button:'left',clickCount:1}); await c.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt.x,y:pt.y,button:'left',clickCount:1}); await sleep(400); return true; };
  const sc = await by(/School code/i);
  if (!sc) throw new Error('School code field not found — login screen missing?');
  await clickAt(sc);
  await c.eval(`(()=>{const el=document.activeElement;if(el&&el.select)el.select();return 1})()`);
  await c.send('Input.insertText', { text: 'DEMO100' }); await sleep(400);
  const em = await by(/mobile|email|identifier/i);
  await clickAt(em);
  await c.eval(`(()=>{const el=document.activeElement;if(el&&el.select)el.select();return 1})()`);
  await c.send('Input.insertText', { text: 'teacher3231@demo.edumid' }); await sleep(400);
  const pw = await by(/Password/i);
  await clickAt(pw);
  await c.eval(`(()=>{const el=document.activeElement;if(el&&el.select)el.select();return 1})()`);
  await c.send('Input.insertText', { text: 'EdumidDemo@123' }); await sleep(400);
  const go = await by(/^(Sign in|Sign In|Login)$/i);
  if (!go) throw new Error('Sign in button not found');
  await clickAt(go);
  await sleep(14000);
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`);
  await sleep(1200);
}

// ---------- Main ----------
(async () => {
  // FRESH tab
  const t = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
  if (!t.webSocketDebuggerUrl) throw new Error('No fresh tab ws url: ' + JSON.stringify(t).slice(0,200));
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Network.enable');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await c.send('Page.navigate', { url: 'http://127.0.0.1:8184/' });
  await sleep(12000);

  const results = {};
  const shots = [];

  // LOGIN
  console.log('BOOT screen:', await c.screenName());
  await login(c);
  const home = await c.screenName();
  console.log('LOGIN done, screen:', home);
  results.login = { screen: home };
  shots.push(await c.shot('t13_00_home_after_login.png'));

  // ----- P0-7 / P1-5: T9 verify — POST /teacher/students/:id/verify persistence -----
  // Navigate: More tab -> Verify Students
  try {
    // go to More tab (bottom nav ~ y411, x 291)
    await c.clickPressState(291, 411, 'more_tab'); await sleep(2000);
    // find Verify Students in More menu
    let sc = await c.scrollIntoView('Verify Students');
    if (sc.found && sc.node) {
      const r = await c.tapLabel('Verify Students', 'p07_verify_menu');
      results['P0-7_verify_open'] = r;
      shots.push(await c.shot('t13_01_verify_screen.png'));
      // Now on T9 verify screen. Test Prev / Next / Save / Review
      // Find the student card (PRIYANSHU SHAKYA pending). First read tree.
      let tree = await c.semFull();
      const studentCard = tree.find(n => /PRIYANSHU|SHAKYA|pending/i.test(n.text));
      if (studentCard) results['P0-7_student_present'] = { found: true, text: studentCard.text.slice(0,120) };
      else results['P0-7_student_present'] = { found: false, note: 'no pending student card found' };
      // Reset netCalls to measure only the tap effects
      c.netCalls = [];
      const save = await c.tapLabel('Save', 'p07_save');
      results['P0-7_save'] = save;
      // Check verify POST
      const verifyPost = save.api_calls.filter(x => /verify/i.test(x.url));
      results['P0-7_verify_post'] = verifyPost;
      // Prev
      c.netCalls = [];
      const prev = await c.tapLabel('Prev', 'p07_prev');
      results['P0-7_prev'] = prev;
      // Next
      c.netCalls = [];
      const next = await c.tapLabel('Next', 'p07_next');
      results['P0-7_next'] = next;
      // Review
      c.netCalls = [];
      const review = await c.tapLabel('Review', 'p07_review');
      results['P0-7_review'] = review;
      shots.push(await c.shot('t13_02_verify_after_actions.png'));
    } else {
      results['P0-7_verify_open'] = { dead_tap: true, reason: sc.found ? 'off-screen' : 'element-not-found' };
    }
  } catch(e) { results['P0-7'] = { error: e.message }; }

  // ----- P0-6: More menu — Support / Receive cards / Notifications -----
  try {
    // ensure on More screen
    await c.clickPressState(291, 411, 'more_tab'); await sleep(2000);
    for (const lbl of ['Support', 'Receive cards', 'Notifications']) {
      c.netCalls = [];
      const r = await c.tapLabel(lbl, 'p06_' + lbl.replace(/\s+/g,'_').toLowerCase());
      results['P0-6_' + lbl.replace(/\s+/g,'_').toLowerCase()] = r;
    }
    shots.push(await c.shot('t13_03_more_menu.png'));
  } catch(e) { results['P0-6'] = { error: e.message }; }

  // ----- P0-4 / P1-4: T2 classes — Class 6-B Take Attendance / Review Proof / Proof PDF -----
  try {
    // Classes tab (bottom nav ~ x109, y411)
    await c.clickPressState(109, 411, 'classes_tab'); await sleep(2500);
    results['P0-4_classes_screen'] = { screen: await c.screenName() };
    shots.push(await c.shot('t13_04_classes.png'));
    // Find 6-B tile and open class detail first
    // Look for a tile containing '6-B' or 'Class 6-B'
    let tree = await c.semFull();
    const classB = tree.find(n => /6[- ]B|Class 6 B/i.test(n.text) && n.w > 100 && n.h > 40);
    if (classB) {
      c.netCalls = [];
      // tap into 6-B
      const r = await c.tapLabel('6-B', 'p04_open_6b');
      results['P0-4_open_6b'] = r;
      shots.push(await c.shot('t13_05_class6b.png'));
      // Now test Take Attendance / Review Proof / Proof PDF buttons on this class
      // These are action chips — look for them in current tree
      for (const lbl of ['Take Attendance', 'Review Proof', 'Proof PDF']) {
        c.netCalls = [];
        const rr = await c.tapLabel(lbl, 'p04_' + lbl.replace(/\s+/g,'_').toLowerCase());
        results['P0-4_6b_' + lbl.replace(/\s+/g,'_').toLowerCase()] = rr;
      }
      shots.push(await c.shot('t13_06_class6b_actions.png'));
    } else {
      results['P0-4_open_6b'] = { dead_tap: true, reason: '6-B tile not found in classes tree' };
    }
  } catch(e) { results['P0-4'] = { error: e.message }; }

  // ----- P0-1 / P1-3: T3 classdetail — 5 status filters + Missing Fields Summary -----
  try {
    // go back to classes, open 6-A (which had 50 students), test filters
    await c.clickPressState(109, 411, 'classes_tab'); await sleep(2000);
    let tree = await c.semFull();
    // open 6-A
    const openA = await c.tapLabel('6-A', 'p01_open_6a');
    results['P0-1_open_6a'] = openA;
    shots.push(await c.shot('t13_07_class6a.png'));
    // Test 5 status filters
    const filters = ['All Students', 'Without Photo', 'Incomplete Data', 'Ready to Print', 'In Printing'];
    for (const f of filters) {
      c.netCalls = [];
      const rr = await c.tapLabel(f, 'p01_filter_' + f.replace(/\s+/g,'_').toLowerCase());
      results['P0-1_' + f.replace(/\s+/g,'_').toLowerCase()] = rr;
    }
    // Missing Fields Summary
    c.netCalls = [];
    const mf = await c.tapLabel('Missing Fields', 'p01_missing_fields');
    results['P0-1_missing_fields'] = mf;
    shots.push(await c.shot('t13_08_classdetail_filters.png'));
  } catch(e) { results['P0-1'] = { error: e.message }; }

  // ----- P0-2: T26 editprofile — classdetail -> Missing Fields -> Improve Now -----
  try {
    // Already on classdetail (6-A) from above. Tap Missing Fields Summary -> Improve Now
    c.netCalls = [];
    const mf = await c.tapLabel('Missing Fields', 'p02_missing_fields');
    results['P0-2_missing_fields'] = mf;
    // Look for Improve Now / dialog
    let tree = await c.semFull();
    const improve = tree.find(n => /Improve Now/i.test(n.text));
    if (improve) {
      c.netCalls = [];
      const r = await c.tapLabel('Improve Now', 'p02_improve_now');
      results['P0-2_improve_now'] = r;
      shots.push(await c.shot('t13_09_editprofile.png'));
    } else {
      results['P0-2_improve_now'] = { dead_tap: true, reason: 'Improve Now dialog not found after Missing Fields tap' };
    }
  } catch(e) { results['P0-2'] = { error: e.message }; }

  // ----- P0-5: T7 attendance — 6-A selector + per-student P/A/L rows -----
  try {
    // Navigate to Attendance: More -> Attendance? Or via classes. Use More tab -> Attendance if present
    await c.clickPressState(291, 411, 'more_tab'); await sleep(2000);
    const att = await c.tapLabel('Attendance', 'p05_attendance_open');
    results['P0-5_open'] = att;
    shots.push(await c.shot('t13_10_attendance.png'));
    // 6-A selector
    c.netCalls = [];
    const selA = await c.tapLabel('6-A', 'p05_selector_6a');
    results['P0-5_selector_6a'] = selA;
    // per-student P/A/L rows — test a few
    for (const lbl of ['P', 'A', 'L']) {
      c.netCalls = [];
      const rr = await c.tapLabel(lbl, 'p05_pal_' + lbl);
      results['P0-5_pal_' + lbl] = rr;
    }
    shots.push(await c.shot('t13_11_attendance_pal.png'));
  } catch(e) { results['P0-5'] = { error: e.message }; }

  // ----- P1-1: home/classes over-exposed semantics -----
  try {
    await c.clickPressState(36, 411, 'home_tab'); await sleep(2500);
    const tree = await c.semFull();
    // Look for the over-exposed merged header block
    const header = tree.find(n => /^T1 EdumID Teacher/.test(n.text));
    results['P1-1_home_header'] = header ? { found: true, rect: { x: header.x, y: header.y, w: header.w, h: header.h }, text: header.text.slice(0,80) } : { found: false };
    const emptyMsg = tree.find(n => /Only your assigned classes appear here/i.test(n.text));
    results['P1-1_empty_msg'] = emptyMsg ? { found: true, rect: { x: emptyMsg.x, y: emptyMsg.y, w: emptyMsg.w, h: emptyMsg.h } } : { found: false };
    shots.push(await c.shot('t13_12_home_semantics.png'));
  } catch(e) { results['P1-1'] = { error: e.message }; }

  // ----- P1-2: T5 students — empty vs 95 assigned -----
  try {
    // Navigate to students: Home stat "Assigned students 95" or via More
    await c.clickPressState(36, 411, 'home_tab'); await sleep(2000);
    const st = await c.tapLabel('Assigned students', 'p12_assigned_stat');
    results['P1-2_open'] = st;
    shots.push(await c.shot('t13_13_students.png'));
    // Check roster text
    const tree = await c.semFull();
    const empty = tree.find(n => /No students in class/i.test(n.text));
    const count95 = tree.find(n => /95/i.test(n.text));
    results['P1-2_roster'] = { empty_msg: empty ? empty.text.slice(0,80) : null, has95: !!count95 };
    // Sort & filter
    c.netCalls = [];
    const sf = await c.tapLabel('Sort', 'p12_sort');
    results['P1-2_sort'] = sf;
    shots.push(await c.shot('t13_14_students_sort.png'));
  } catch(e) { results['P1-2'] = { error: e.message }; }

  // Write evidence
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 't13_evidence.json'), JSON.stringify(results, null, 2));
  console.log('=== T13 EVIDENCE WRITTEN: t13_evidence.json ===');

  // Print summary
  const keys = Object.keys(results);
  for (const k of keys) {
    const v = results[k];
    if (v && v.dead_tap !== undefined) {
      console.log(`ITEM ${k}: dead=${v.dead_tap} reason=${v.reason} target=${JSON.stringify(v.target&&v.target.rect)} api=${v.api_calls.length} changed=${v.screen_changed}`);
    } else if (v && v.error) {
      console.log(`ITEM ${k}: ERROR ${v.error}`);
    }
  }

  // close tab
  await fetch('http://127.0.0.1:9222/json/close/' + t.id).catch(() => {});
  ws.close();
  process.exit(0);
})().catch(e => { console.error('CDP_FAIL_STOP:', e.message); process.exit(1); });
