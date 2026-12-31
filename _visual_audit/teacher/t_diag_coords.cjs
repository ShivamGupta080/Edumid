// Diagnose coordinate mapping: flutter-view size vs viewport, and element transforms.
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
}

(async () => {
  const ws = new WebSocket(await getWsUrl());
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable');
  const info = await c.eval(`(()=>{
    const fv = document.querySelector('flutter-view');
    const fvr = fv ? fv.getBoundingClientRect() : null;
    const sem = document.querySelector('flt-semantics');
    const semr = sem ? sem.getBoundingClientRect() : null;
    const vp = { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio };
    // Get the Student List chip
    const chip = [...document.querySelectorAll('flt-semantics')].find(e => (e.textContent||'').trim().startsWith('Student List'));
    const chipr = chip ? chip.getBoundingClientRect() : null;
    return JSON.stringify({
      vp, fv: fvr ? {w: Math.round(fvr.width), h: Math.round(fvr.height), x: Math.round(fvr.left), y: Math.round(fvr.top)} : null,
      sem: semr ? {w: Math.round(semr.width), h: Math.round(semr.height)} : null,
      chip: chipr ? {x: Math.round(chipr.left), y: Math.round(chipr.top), w: Math.round(chipr.width), h: Math.round(chipr.height)} : null,
      chipComputed: chip ? chip.getAttribute('style') : null
    });
  })()`);
  console.log('INFO:', info);
  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
