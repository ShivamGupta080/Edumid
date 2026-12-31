// Audit T1 home: tap each button, record resulting screen, navigate back to Home.
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/teacher';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const R = {};

async function getWsUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const l = await (await fetch('http://127.0.0.1:9222/json')).json();
      const p = l.find(t => t.type === 'page' && t.url && t.url.startsWith('http://127.0.0.1:8184'));
      if (p && p.webSocketDebuggerUrl) return p.webSocketDebuggerUrl;
    } catch (_) {}
    await sleep(500);
  }
  throw new Error('no :8184 page on CDP');
}

class C {
  constructor(ws) { this.ws = ws; this.id = 0; this.p = new Map();
    ws.addEventListener('message', e => {
      const m = JSON.parse(e.data);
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
      setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); rej(new Error('to ' + m)); } }, 30000);
    });
  }
  async eval(x) {
    const r = await this.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  }
  async shot(f) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(OUT, { recursive: true });
    const full = path.join(OUT, f);
    fs.writeFileSync(full, Buffer.from(r.data, 'base64'));
    const st = fs.statSync(full);
    console.log('SHOT_BYTES:', f, st.size);
    return full;
  }
  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(60);
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(2500);
  }
  async semFull() {
    await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`);
    await sleep(1200);
    return this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim().substring(0,160),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0))()`);
  }
  async screenName() {
    const t = await this.semFull();
    const head = t.find(x => x.text && /^T\d+/.test(x.text) && x.y < 45 && x.y >= 0);
    return head ? head.text.split('\n')[0] : 'unknown';
  }
  async labelBox(label) {
    return this.eval(`(()=>{
      const want=${JSON.stringify(label)};
      const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim().startsWith(want));
      if(!n) return null;
      const r=n.getBoundingClientRect();
      return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
    })()`);
  }
  async goHome() { await this.click(36, 411); await sleep(1500); }
}

(async () => {
  const ws = new WebSocket(await getWsUrl());
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.goHome();
  console.log('START:', await c.screenName());

  // Test 1: Notification bell (icon at ~348,28)
  await c.click(348, 28);
  let name = await c.screenName();
  R['bell_notifications'] = { screen: name };
  console.log('BELL ->', name);
  await c.shot('audit_home_bell.png');
  await c.goHome();

  // Test 2: "2 Today's classes" stat (96, 363)
  await c.click(96, 363);
  name = await c.screenName();
  R['stat_todays_classes'] = { screen: name };
  console.log('STAT_CLASSES ->', name);
  await c.shot('audit_home_stat_classes.png');
  await c.goHome();

  // Test 3: "95 Assigned students" stat (268, 363)
  await c.click(268, 363);
  name = await c.screenName();
  R['stat_assigned_students'] = { screen: name };
  console.log('STAT_STUDENTS ->', name);
  await c.shot('audit_home_stat_students.png');
  await c.goHome();

  // Test 4: FAB (320, 327)
  await c.click(320, 327);
  name = await c.screenName();
  R['fab_quick_actions'] = { screen: name };
  console.log('FAB ->', name);
  await c.shot('audit_home_fab.png');
  await c.goHome();

  // Test 5: "0 Correction requests" (96, 562)
  await c.click(96, 562);
  name = await c.screenName();
  R['stat_corrections'] = { screen: name };
  console.log('STAT_CORR ->', name);
  await c.shot('audit_home_stat_corr.png');
  await c.goHome();

  // Test 6: "95 Missing photos" (268, 562)
  await c.click(268, 562);
  name = await c.screenName();
  R['stat_missing_photos'] = { screen: name };
  console.log('STAT_PHOTOS ->', name);
  await c.shot('audit_home_stat_photos.png');
  await c.goHome();

  fs.writeFileSync(path.join(OUT, 'audit_home_results.json'), JSON.stringify(R, null, 2));
  console.log('RESULTS:', JSON.stringify(R));
  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
