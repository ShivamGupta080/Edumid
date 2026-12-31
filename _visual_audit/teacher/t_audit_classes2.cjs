// Audit T2 Classes with scrolling: test class tile (Open Class) + filter chips.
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
  async scrollUp(dy) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 182, y: 200, deltaX: 0, deltaY: -dy });
    await sleep(1500);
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
  await c.click(109, 411); await sleep(2000); // Classes
  console.log('ON:', await c.screenName());
  // Test class tile (Class 6-B "Open Class" button)
  const tile = await c.boxStart('Class 6-B');
  console.log('TILE:', JSON.stringify(tile));
  if (tile) { await c.click(tile.x, tile.y); const n = await c.screenName(); R['class_tile_6b'] = { screen: n }; console.log('TILE ->', n); await c.shot('audit_classes_tile6b.png'); await c.click(109,411); await sleep(1500); }
  // Scroll down to reveal chips
  await c.scrollUp(200);
  let tree = await c.semFull();
  let chip = await c.boxStart('Student List');
  console.log('CHIP AFTER SCROLL (Student List):', JSON.stringify(chip));
  if (chip) { await c.click(chip.x, chip.y); const n = await c.screenName(); R['chip_student_list'] = { screen: n }; console.log('STUDENT_LIST ->', n); await c.shot('audit_classes_chip_sl.png'); await c.click(109,411); await sleep(1500); }
  tree = await c.semFull();
  chip = await c.boxStart('Take Attendance');
  if (chip) { await c.click(chip.x, chip.y); const n = await c.screenName(); R['chip_take_att'] = { screen: n }; console.log('TAKE_ATT ->', n); await c.shot('audit_classes_chip_ta.png'); await c.click(109,411); await sleep(1500); }
  chip = await c.boxStart('Verify Data');
  if (chip) { await c.click(chip.x, chip.y); const n = await c.screenName(); R['chip_verify_data'] = { screen: n }; console.log('VERIFY_DATA ->', n); await c.shot('audit_classes_chip_vd.png'); await c.click(109,411); await sleep(1500); }
  fs.writeFileSync(path.join(OUT, 'audit_classes_results2.json'), JSON.stringify(R, null, 2));
  console.log('RESULTS:', JSON.stringify(R));
  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
