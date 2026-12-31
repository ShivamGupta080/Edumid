// Use elementFromPoint to find what actually captures clicks at chip centers.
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
    const chips = ['Open Class','Student List','Take Attendance','Verify Data','Review Proof','Proof PDF'];
    const out = [];
    for (const lbl of chips) {
      const el = [...document.querySelectorAll('flt-semantics')].find(e => (e.textContent||'').trim().startsWith(lbl));
      if (!el) { out.push({lbl, found:false}); continue; }
      const r = el.getBoundingClientRect();
      const cx = Math.round(r.left + r.width/2), cy = Math.round(r.top + r.height/2);
      const at = document.elementFromPoint(cx, cy);
      const atText = at ? (at.textContent||'').trim().substring(0,30) : 'null';
      out.push({lbl, rect: {x:Math.round(r.left), y:Math.round(r.top), w:Math.round(r.width), h:Math.round(r.height)}, center: [cx, cy], elementAtCenter: at ? (at.getAttribute('role') || at.tagName) + ':' + atText : 'null'});
    }
    return JSON.stringify(out);
  })()`);
  console.log('HIT_TEST:', info);
  ws.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
