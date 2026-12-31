// W2D Products live proof: login -> home -> Product Gallery tile -> products screen.
const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function wsUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const l = await (await fetch('http://127.0.0.1:9222/json')).json();
      const p = l.find(t => t.type === 'page');
      if (p && p.webSocketDebuggerUrl) return p.webSocketDebuggerUrl;
    } catch (_) { }
    await sleep(500);
  }
  throw new Error('no CDP');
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
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 250));
    return r.result.value;
  }
  async shot(f) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync('D:/_edumid_main_all/_visual_audit/teacher', { recursive: true });
    const full = 'D:/_edumid_main_all/_visual_audit/teacher/' + f;
    fs.writeFileSync(full, Buffer.from(r.data, 'base64'));
    return full;
  }
  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(60);
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(1200);
  }
  async type(txt) {
    for (const ch of txt) { await this.send('Input.insertText', { text: ch }); await sleep(10); }
    await sleep(400);
  }
  async sem() {
    for (let k = 0; k < 3; k++) {
      await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`);
      await sleep(1200);
      const t = await this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>(e.textContent||'').trim()).filter(x=>x&&x.length<120).slice(0,26))()`);
      if (t && t.length) return t;
    }
    return [];
  }
  async box(label) {
    return this.eval(`(()=>{
      const want=${JSON.stringify(label)};
      const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim()===want||(e.textContent||'').trim().startsWith(want));
      if(!n)return null;
      const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
    })()`);
  }
  async inputs(){return this.eval(`(()=>[...document.querySelectorAll('input')].map(i=>{const r=i.getBoundingClientRect();return {l:i.getAttribute('aria-label')||'',x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}}))()`); }
}
(async () => {
  const ws = new WebSocket(await wsUrl());
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Network.setCacheDisabled', { cacheDisabled: true });
  await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 1600, deviceScaleFactor: 1, mobile: true });
  await sleep(2000);
  await c.eval(`(()=>{document.querySelectorAll('chatgpt-sidebar').forEach(e=>e.style.display='none');return 1})()`);
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1500);
  const H = await c.eval('innerHeight');
  let s = await c.sem();
  if (s.join('|').includes('Sign in as')) {
    const ins = await c.inputs(); const by = (re) => ins.find(i => re.test(i.l));
    const sc = by(/School code/i), id = by(/mobile|email/i), pw = by(/Password/i);
    for (const [box, val] of [[sc, 'DEMO100'], [id, 'teacher3231@demo.edumid'], [pw, 'EdumidDemo@123']]) {
      if (!box) continue;
      await c.click(box.x, box.y); await sleep(500);
      await c.send('Input.dispatchKeyEvent', { type: 'keyDown', modifiers: 2, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
      await c.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
      await c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
      await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
      await c.type(val);
    }
    const go = await c.eval(`(()=>{const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim()==='Sign in');if(!n)return null;const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})`);
    if (go) { await c.click(go.x, go.y); await sleep(16000); }
    s = await c.sem();
  }
  console.log('HOME:', JSON.stringify(s));
  const pg = await c.box('Product Gallery');
  console.log('PRODUCTS_BOX:', JSON.stringify(pg));
  if (pg) { await c.click(pg.x, pg.y); await sleep(5000);
    const ps = await c.sem();
    console.log('PRODUCTS_SEM:', JSON.stringify(ps));
    console.log('SHOT:', await c.shot('w2d_products.png'));
  }
  await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
