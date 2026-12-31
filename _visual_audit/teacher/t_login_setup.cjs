// Setup v2: select Teacher role, fill fields, click exact Sign in button.
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/teacher';
const APP = 'http://127.0.0.1:8184/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
    for (const ch of txt) { await this.send('Input.insertText', { text: ch }); await sleep(8); }
    await sleep(300);
  }
  async sem(n = 60) {
    for (let k = 0; k < 3; k++) {
      try { await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); } catch (_) {}
      await sleep(1200);
      const t = await this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>(e.textContent||'').trim()).filter(x=>x&&x.length<140).slice(0,${n}))()`);
      if (t && t.length) return t;
    }
    return [];
  }
  async inputs() { return this.eval(`(()=>[...document.querySelectorAll('input')].map(i=>{const r=i.getBoundingClientRect();return {l:i.getAttribute('aria-label')||'',x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}}))()`); }
  async boxExact(label) {
    return this.eval(`(()=>{
      const want=${JSON.stringify(label)};
      const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim()===want);
      if(!n) return null;
      const r=n.getBoundingClientRect();
      return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
    })()`);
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
  await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`);
  await sleep(1500);
  let s = await c.sem();
  console.log('STATE:', JSON.stringify(s.slice(0, 8)));
  // Click "Sign in as" selector (the current role, e.g. Principal)
  const roleSel = await c.boxStart('Principal');
  console.log('ROLE_SEL:', JSON.stringify(roleSel));
  if (roleSel) { await c.click(roleSel.x, roleSel.y); await sleep(1500); }
  // Now find Teacher in the dropdown
  const teacher = await c.boxExact('Teacher');
  console.log('TEACHER_BOX:', JSON.stringify(teacher));
  if (teacher) { await c.click(teacher.x, teacher.y); await sleep(1500); }
  // Fill fields
  const ins = await c.inputs();
  console.log('INPUTS:', JSON.stringify(ins));
  const by = (re) => ins.find(i => re.test(i.l));
  const sc = by(/School code/i), id = by(/identifier|mobile|email/i), pw = by(/Password/i);
  for (const [box, val] of [[sc, 'DEMO100'], [id, 'teacher3231@demo.edumid'], [pw, 'EdumidDemo@123']]) {
    if (!box) continue;
    await c.click(box.x, box.y); await sleep(400);
    await c.send('Input.dispatchKeyEvent', { type: 'keyDown', modifiers: 2, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
    await c.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
    await c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
    await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
    await c.type(val);
  }
  // Click exact Sign in button (not "Sign in as" or "Sign in to...")
  const go = await c.boxExact('Sign in');
  console.log('SIGNIN_BOX:', JSON.stringify(go));
  if (go) { await c.click(go.x, go.y); await sleep(20000); }
  s = await c.sem();
  console.log('AFTER_LOGIN:', JSON.stringify(s.slice(0, 12)));
  const f = await c.shot('setup_after_login.png');
  console.log('SHOT:', f);
  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
