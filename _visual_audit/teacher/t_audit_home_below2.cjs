// Navigate Home, drag-scroll, test Verify/Products/Recognition below-fold items.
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
  async drag(x, y0, y1) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: y0 });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y: y0, button: 'left', clickCount: 1 });
    await sleep(100);
    for (let i = 1; i <= 10; i++) {
      const y = y0 + (y1 - y0) * i / 10;
      await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await sleep(40);
    }
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y: y1, button: 'left', clickCount: 1 });
    await sleep(1800);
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
  async goHome() { await this.click(36, 411); await sleep(2000); }
}

(async () => {
  const ws = new WebSocket(await getWsUrl());
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.goHome();
  console.log('ON:', await c.screenName());
  // Drag-scroll down on home content (from y=350 to y=150)
  await c.drag(182, 350, 150);
  let t = await c.semFull();
  let items = t.filter(x => x.text && x.text.length < 60 && x.y > 45 && x.y < 360).map(x => ({t: x.text.replace(/\n/g,'|'), y: x.y, x: x.x}));
  console.log('AFTER SCROLL:', JSON.stringify(items));
  await c.shot('home_scrolled2.png');
  // Test Verify Students
  let vs = await c.boxStart('Verify Students');
  console.log('VERIFY:', JSON.stringify(vs));
  if (vs) { await c.click(vs.x, vs.y); const n = await c.screenName(); R['verify_students'] = {screen: n}; console.log('VERIFY ->', n); await c.shot('home_verify.png'); await c.goHome(); }
  // Re-scroll and test Product Gallery
  await c.drag(182, 350, 150);
  let pg = await c.boxStart('Product Gallery');
  console.log('PRODUCTS:', JSON.stringify(pg));
  if (pg) { await c.click(pg.x, pg.y); const n = await c.screenName(); R['product_gallery'] = {screen: n}; console.log('PRODUCTS ->', n); await c.shot('home_products.png'); await c.goHome(); }
  // Re-scroll and test Recognition
  await c.drag(182, 350, 150);
  let rg = await c.boxStart('Recognition');
  console.log('RECOGNITION:', JSON.stringify(rg));
  if (rg) { await c.click(rg.x, rg.y); const n = await c.screenName(); R['recognition'] = {screen: n}; console.log('RECOGNITION ->', n); await c.shot('home_recognition.png'); }
  fs.writeFileSync(path.join(OUT, 'audit_home_below2.json'), JSON.stringify(R, null, 2));
  console.log('RESULTS:', JSON.stringify(R));
  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
