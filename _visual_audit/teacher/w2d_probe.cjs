// Probe current CDP page state.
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
}
(async () => {
  const ws = new WebSocket(await wsUrl());
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 1600, deviceScaleFactor: 1, mobile: true });
  await sleep(1500);
  await c.eval(`(()=>{document.querySelectorAll('chatgpt-sidebar').forEach(e=>e.style.display='none');return 1})()`);
  const url = await c.eval('location.href');
  console.log('URL:', url);
  const title = await c.eval('document.title');
  console.log('TITLE:', title);
  for (let round = 0; round < 3; round++) {
    await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`);
    await sleep(1500);
    const t = await c.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>(e.textContent||'').trim()).filter(x=>x&&x.length<140).slice(0,30))()`);
    console.log('ROUND ' + round + ' SEM:', JSON.stringify(t));
    if (t && t.length) break;
  }
  console.log('SHOT:', await c.shot('probe_state.png'));
  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
