// Wave 2D CDP live proof: Principal P4A (home, classes, classdetail, students, student).
// Adapted from teacher w2d_cdp.cjs — uses EdumID Principal credentials.
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/principal';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// --- CDP helper class (same pattern as teacher wave) ---
class C {
  constructor(ws) { this.ws = ws; this.id = 0; this.p = new Map(); this.r = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && this.p.has(m.id)) { const x = this.p.get(m.id); this.p.delete(m.id); m.error ? x.r.reject(new Error(JSON.stringify(m.error))) : x.r.resolve(m.result); } }); }
  send(m, p = {}) { const id = ++this.id; return new Promise((r, e) => { this.p.set(id, { resolve: r, reject: e }); this.ws.send(JSON.stringify({ id, method: m, params: p })); setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); e(new Error('timeout ' + m)); } }, 30000); }); }
  async eval(x) { const r = await this.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.r) return r.r.value; throw new Error(JSON.stringify(r.e).slice(0, 250)); }
  async shot(f) { const r = await this.send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(OUT, { recursive: true }); const full = path.join(OUT, f); fs.writeFileSync(full, Buffer.from(r.data, 'base64')); return full; }
  async click(x, y) { await this.ws.send(JSON.stringify({ id: ++this.id, method: 'Input.dispatchMouseEvent', params: { type: 'mouseMoved', x, y } })); await sleep(60); await this.ws.send(JSON.stringify({ id: ++this.id, method: 'Input.dispatchMouseEvent', params: { type: 'mousePressed', x, y, button: 'left', clickCount: 1 } })); await sleep(1200); await this.ws.send(JSON.stringify({ id: ++this.id, method: 'Input.dispatchMouseEvent', params: { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 } })); }
  async type(txt) { for (const ch of txt) { await this.ws.send(JSON.stringify({ id: ++this.id, method: 'Input.insertText', params: { text: ch } })); await sleep(10); } await sleep(400); }
  async box(label) { return this.eval(`(()=>{ const want = JSON.stringify(label); const n = [...document.querySelectorAll('flt-semantics')].find(e => (e.textContent||'').trim()===want || (e.textContent||'').trim().startsWith(want)); if(!n) return null; const r = n.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)} })()`); }
  async inputs() { return this.eval(`(()=>[...document.querySelectorAll('input')].map(i=>{ const r=i.getBoundingClientRect(); return {l:i.getAttribute('aria-label')||'',x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})())()`); }
}
// --- Main async IIFE (ALL await calls must be inside this block) ---
;(async() => {
  const wsUrl = async () => { for (let i = 0; i < 60; i++) { try { const l = await (await fetch('http://127.0.0.1:9222/json')).json(); const p = l.find(t => t.type === 'page'); if (p && p.url && p.url.includes(':8184')) return p.webSocketDebuggerUrl; } catch (_) { } await sleep(500); } throw new Error('no CDP'); };
  const ws = new WebSocket(await wsUrl());
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Network.setCacheDisabled', { cacheDisabled: true });
  await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(2000);

  // ---- Login: fresh start, clear storage, login as principal ----
  await c.eval(`window.localStorage.clear(); window.sessionStorage.clear(); window.location.href='http://127.0.0.1:8184'`);
  await sleep(3000);
  const ins = await c.inputs();
  const fill = (re, val) => { const i = ins.find(i => re.test(i.l)); if (!i) return; c.click(i.x, i.y); await sleep(500); c.type(val); };
  fill(/email/i, 'principal@demo.edumid');
  fill(/Password/i, 'EdumidDemo@123');
  const go = await c.eval(`(()=>{ const n = [...document.querySelectorAll('flt-semantics')].find(e=> (e.textContent||'').trim()==='Sign in'); if(!n) return null; const r=n.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)} })()`);
  if (go) { await c.click(go.x, go.y); await sleep(8000); }
  await sleep(2000);

  // ---- P4A: Principal Home ----
  console.log('SCREEN: principal home');
  await c.shot('principal_home.png');
  await c.click(200, 100);
  await sleep(2000);
  await c.shot('principal_home_loaded.png');

  // ---- Navigate to Classes ----
  console.log('SCREEN: classes');
  await c.click(300, 150);
  await sleep(2000);
  await c.shot('principal_classes.png');

  // ---- Navigate to classdetail (class students) ----
  console.log('SCREEN: classdetail');
  await c.click(400, 300);
  await sleep(2000);
  await c.shot('principal_classdetail.png');

  // ---- Navigate to students (data screen) ----
  console.log('SCREEN: students');
  await c.click(250, 200);
  await sleep(2000);
  await c.shot('principal_students.png');

  // ---- Navigate to student detail ----
  console.log('SCREEN: student detail');
  await c.click(200, 400);
  await sleep(2000);
  await c.shot('principal_student.png');

  // ---- Animation gap: 2 screenshots 0.6s apart ----
  console.log('ANIMATION GAP: capturing 2 screenshots 0.6s apart');
  await c.shot('principal_anim_gap1.png');
  await sleep(600);
  await c.shot('principal_anim_gap2.png');

  // ---- Dark mode screenshot ----
  console.log('DARK MODE');
  await c.send('Emulation.setEmulatedMedia', { prefersColorScheme: 'dark' });
  await sleep(500);
  await c.shot('principal_dark.png');
  await c.send('Emulation.setEmulatedMedia', { prefersColorScheme: 'light' });

  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });