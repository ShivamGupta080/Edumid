// Test touch-drag scroll on More menu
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
  const getNodes = async () => await evalx(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {t:(e.textContent||'').trim().substring(0,35),y:Math.round(r.top+r.height/2)}}).filter(n=>n.t&&n.t.length>3&&n.y>100&&n.y<850))()`);

  // Touch drag up to scroll content down (reveal below-fold)
  const drag = async (x, y1, y2) => {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y1 }] });
    for (let i = 1; i <= 8; i++) { const yy = y1 + (y2 - y1) * i / 8; await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: yy }] }); await sleep(30); }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(1500);
  };
  console.log('BEFORE:', JSON.stringify(await getNodes()));
  await drag(195, 500, 250); // drag up -> scroll down
  console.log('AFTER drag up:', JSON.stringify(await getNodes()));

  ws.close(); process.exit(0);
}
main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });