// Audit T2 Classes: test filter chips + class tiles, record results.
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
  async goTab(x, y) { await this.click(x, y); await sleep(1500); }
}

(async () => {
  const ws = new WebSocket(await getWsUrl());
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.goTab(109, 411); // Classes tab
  console.log('ON:', await c.screenName());
  const tree = await c.semFull();
  const els = tree.filter(x => x.text && x.text.length < 60 && x.w > 40 && x.h > 20 && x.y > 45);
  console.log('CLASSES ELEMENTS:', JSON.stringify(els.map(x => ({t: x.text.replace(/\n/g,'|'), x: x.x, y: x.y, w: x.w, h: x.h}))));
  await c.shot('audit_classes.png');
  // Test "Open Class" chip
  const oc = await c.boxStart('Open Class');
  console.log('OPEN_CLASS:', JSON.stringify(oc));
  if (oc) { await c.click(oc.x, oc.y); const n = await c.screenName(); R['open_class'] = { screen: n }; console.log('OPEN_CLASS ->', n); await c.shot('audit_classes_openclass.png'); await c.goTab(109,411); }
  // Test "Student List" chip
  const sl = await c.boxStart('Student List');
  console.log('STUDENT_LIST:', JSON.stringify(sl));
  if (sl) { await c.click(sl.x, sl.y); const n = await c.screenName(); R['student_list'] = { screen: n }; console.log('STUDENT_LIST ->', n); await c.shot('audit_classes_studentlist.png'); await c.goTab(109,411); }
  // Test "Take Attendance" chip
  const ta = await c.boxStart('Take Attendance');
  if (ta) { await c.click(ta.x, ta.y); const n = await c.screenName(); R['take_attendance'] = { screen: n }; console.log('TAKE_ATT ->', n); await c.shot('audit_classes_takeatt.png'); await c.goTab(109,411); }
  fs.writeFileSync(path.join(OUT, 'audit_classes_results.json'), JSON.stringify(R, null, 2));
  console.log('RESULTS:', JSON.stringify(R));
  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
