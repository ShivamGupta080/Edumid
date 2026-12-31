// Re-verify Home FAB + test Data (T4) drill-downs.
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
    console.log('SHOT_BYTES:', f, fs.statSync(full).size);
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
    return this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim().substring(0,200),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0))()`);
  }
  async screenName() {
    const t = await this.semFull();
    const head = t.find(x => x.text && /^T\d+/.test(x.text) && x.y < 45 && x.y >= 0);
    return head ? head.text.split('\n')[0] : 'unknown';
  }
  async boxStart(label) {
    return this.eval(`(()=>{
      const want=${JSON.stringify(label)};
      const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim().startsWith(want));
      if(!n) return null;
      const r=n.getBoundingClientRect();
      return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
    })()`);
  }
}

(async () => {
  const ws = new WebSocket(await getWsUrl());
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable');
  // Home FAB re-verify
  await c.click(36, 411); await sleep(2000);
  console.log('ON:', await c.screenName());
  await c.click(320, 327); // FAB
  const fab = await c.semFull();
  const fabOpts = fab.filter(x => x.text && x.text.length < 60).map(x => x.text.replace(/\n/g,'|'));
  console.log('HOME_FAB:', JSON.stringify(fabOpts));
  R['home_fab_opts'] = fabOpts;
  await c.shot('home_fab_reverify.png');
  // Dismiss FAB (click Dismiss)
  const dim = await c.boxStart('Dismiss');
  if (dim) { await c.click(dim.x, dim.y); await sleep(1500); }
  // Test Data tab (T4) drill-downs
  await c.click(182, 411); await sleep(2000);
  console.log('DATA ON:', await c.screenName());
  const dtree = await c.semFull();
  console.log('DATA ELEMENTS:', JSON.stringify(dtree.filter(x => x.text && x.text.length < 60 && x.y > 45 && x.y < 360).map(x => ({t: x.text.replace(/\n/g,'|'), x: x.x, y: x.y, w: x.w, h: x.h}))));
  await c.shot('data_screen.png');
  // Click "Students | 95" section
  const stu = await c.boxStart('Students');
  console.log('STUDENTS_SECTION:', JSON.stringify(stu));
  if (stu) { await c.click(stu.x, stu.y); const n = await c.screenName(); R['data_students'] = {screen: n}; console.log('DATA_STUDENTS ->', n); await c.shot('data_students.png'); }
  fs.writeFileSync(path.join(OUT, 'audit_fab_data_results.json'), JSON.stringify(R, null, 2));
  console.log('RESULTS:', JSON.stringify(R));
  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
