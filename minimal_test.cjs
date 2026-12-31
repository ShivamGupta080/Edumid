// Minimal CDP test: exact proof_w4c.cjs sequence
const http = require('http');
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getCdpPageList() {
  return new Promise((resolve) => {
    http.get('http://127.0.0.1:9222/json', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch(e) { resolve(null); } });
    }).on('error', e => { console.error('CDP JSON error:', e.message); resolve(null); });
  });
}

async function main() {
  // Get WS URL
  let wsUrl = null;
  for (let i = 0; i < 30; i++) {
    const data = await getCdpPageList();
    if (!data) { await sleep(500); continue; }
    const p = data.find(t => t.type === 'page' && t.url && t.url.startsWith('http://127.0.0.1:8184'));
    if (p && p.webSocketDebuggerUrl) { wsUrl = p.webSocketDebuggerUrl; break; }
    await sleep(500);
  }
  if (!wsUrl) throw new Error('no :8184 page on CDP');
  console.log('WS URL:', wsUrl);

  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  console.log('WS open');

  class C {
    constructor(ws) { this.ws = ws; this.id = 0; this.p = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && this.p.has(m.id)) { const x = this.p.get(m.id); this.p.delete(m.id); m.error ? x.reject(new Error(JSON.stringify(m.error))) : x.resolve(m.result); } }); }
    send(m, p = {}) {
      const id = ++this.id;
      return new Promise((res, rej) => { this.p.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method: m, params: p })); setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); rej(new Error('timeout ' + m)); } }, 30000); });
    }
    async eval(x) { const r = await this.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; }
    async shot(f) { const r = await this.send('Page.captureScreenshot', { format: 'png' }); const OUT = 'D:/_edumid_main_all/_visual_audit/teacher'; fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, f), Buffer.from(r.data, 'base64')); return f; }
    async click(x, y) { await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await sleep(60); await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); await sleep(2500); }
    async semFull() { await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200); return this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim().substring(0,200),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0))()`); }
    async screenName() { const t = await this.semFull(); const head = t.find(x => x.text && /^T\d+/.test(x.text) && x.y >= 0 && x.y < 45); return head ? head.text.split('\n')[0] : 'unknown'; }
    async labelBox(label) { return this.eval(`(()=>{const want=${JSON.stringify(label)};const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim().startsWith(want));if(!n) return null;const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)} })()`); }
    async goHome() { await this.click(36, 411); await sleep(1500); }
  }

  const c = new C(ws);

  // EXACT sequence from proof_w4c.cjs: clear storage + navigate in ONE eval
  await c.eval(`window.localStorage.clear(); window.sessionStorage.clear(); window.location.href='http://127.0.0.1:8184'`); console.log('Cleared+navigated');
  await sleep(3000); console.log('Waited 3s');

  // Now login step by step (same as proof_w4c.cjs)
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200);
  console.log('Re-enabled semantics placeholder');

  const by = (re) => [...document.querySelectorAll('flt-semantics')].find(i => re.test((i.textContent||'').trim()));
  const sc = by(/School code/i); if (!sc) throw new Error('School code field not found');
  const rc = sc.getBoundingClientRect();
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: Math.round(rc.x + rc.width/2), y: Math.round(rc.y + rc.height/2), button: 'left', clickCount: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: Math.round(rc.x + rc.width/2), y: Math.round(rc.y + rc.height/2), button: 'left', clickCount: 1 }); await sleep(400);
  await c.eval(`(()=>{const el=document.activeElement; if(el&&el.select)el.select(); return 1})()`);
  await c.send('Input.insertText', { text: 'DEMO100' }); await sleep(400);
  const em = by(/mobile|email|identifier/i); if (!em) throw new Error('Email field not found');
  const rem = em.getBoundingClientRect();
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: Math.round(rem.x + rem.width/2), y: Math.round(rem.y + rem.height/2), button: 'left', clickCount: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: Math.round(rem.x + rem.width/2), y: Math.round(rem.y + rem.height/2), button: 'left', clickCount: 1 }); await sleep(400);
  await c.eval(`(()=>{const el=document.activeElement; if(el&&el.select)el.select(); return 1})()`);
  await c.send('Input.insertText', { text: 'teacher3231@demo.edumid' }); await sleep(400);
  const pw = by(/Password/i); if (!pw) throw new Error('Password field not found');
  const rpw = pw.getBoundingClientRect();
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: Math.round(rpw.x + rpw.width/2), y: Math.round(rpw.y + rpw.height/2), button: 'left', clickCount: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: Math.round(rpw.x + rpw.width/2), y: Math.round(rpw.y + rpw.height/2), button: 'left', clickCount: 1 }); await sleep(400);
  await c.eval(`(()=>{const el=document.activeElement; if(el&&el.select)el.select(); return 1})()`);
  await c.send('Input.insertText', { text: 'EdumidDemo@123' }); await sleep(400);
  const go = await c.eval(`(()=>{const n=[...document.querySelectorAll('flt-semantics')].find(e=>/^(Sign in|Sign In|Login)$/i.test((e.textContent||'').trim()));if(!n)return null;const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
  if (!go) throw new Error('Sign in button not found');
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: go.x, y: go.y, button: 'left', clickCount: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: go.x, y: go.y, button: 'left', clickCount: 1 });
  await sleep(14000);
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200);
  console.log('LOGIN DONE, screen:', await c.screenName());

  // Semantics check
  const s = await c.semFull();
  console.log('Semantics tree size:', s.length);
  const head = await c.screenName();
  console.log('Screen name:', head);

  ws.close(); process.exit(0);
}

main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });