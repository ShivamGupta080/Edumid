// Try touch events + JS focus for School code / Password fields
const http = require('http');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function getCdpPageList() {
  return new Promise((resolve) => {
    http.get('http://127.0.0.1:9222/json', (res) => {
      let data = ''; res.on('data', c => data += c); res.on('end', () => { try { resolve(JSON.parse(data)); } catch(e) { resolve(null); } });
    }).on('error', e => resolve(null));
  });
}
async function main() {
  let wsUrl = null;
  for (let i = 0; i < 30; i++) {
    const data = await getCdpPageList(); if (!data) { await sleep(500); continue; }
    const p = data.find(t => t.type === 'page' && t.url && t.url.startsWith('http://127.0.0.1:8184'));
    if (p && p.webSocketDebuggerUrl) { wsUrl = p.webSocketDebuggerUrl; break; } await sleep(500);
  }
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  let id = 0; const p = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { const x = p.get(m.id); p.delete(m.id); m.error ? x.reject(new Error(JSON.stringify(m.error))) : x.resolve(m.result); } });
  const send = (m, pr = {}) => { const i = ++id; return new Promise((res, rej) => { p.set(i, { resolve: res, reject: rej }); ws.send(JSON.stringify({ id: i, method: m, params: pr })); setTimeout(() => { if (p.has(i)) { p.delete(i); rej(new Error('timeout ' + m)); } }, 30000); }); };
  const evalx = async (x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0,200)); return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(2000);
  await evalx(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(2000);

  const active = async () => await evalx(`(()=>{const a=document.activeElement;return a?{tag:a.tagName,label:(a.getAttribute&&a.getAttribute('aria-label')||'').substring(0,30)}:null})()`);

  // Approach A: JS focus on School code input
  console.log('--- JS focus() on School code ---');
  const r1 = await evalx(`(()=>{const f=[...document.querySelectorAll('input')].find(i=>(i.getAttribute('aria-label')||'').includes('School code'));if(!f)return 'nf';f.focus();return 'focused'})()`);
  await sleep(300);
  console.log('JS focus result:', r1, 'active:', JSON.stringify(await active()));

  // Approach B: touch events on School code input
  console.log('--- Touch events on School code (199,418) ---');
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 199, y: 418 }] });
  await sleep(100);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(500);
  console.log('active after touch:', JSON.stringify(await active()));

  // Approach C: touch on Password (199,548)
  console.log('--- Touch events on Password (199,548) ---');
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 199, y: 548 }] });
  await sleep(100);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(500);
  console.log('active after touch pw:', JSON.stringify(await active()));

  ws.close(); process.exit(0);
}
main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });