// Navigate to each teacher screen + dump labels, so I can write correct taps
const http = require('http');
const fs = require('fs');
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
  await evalx(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200);

  const click = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(100);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(2500);
  };
  const sems = async () => await evalx(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim().substring(0,100),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0))()`);
  const dump = async (label) => { const s = await sems(); console.log(`\n=== ${label} (${s.length} nodes) ===`); s.forEach((n,i)=>{ if(n.text && n.text.length<100) console.log(`[${i}] role=${n.role} x=${n.x} y=${n.y} w=${n.w} h=${n.h} :: ${n.text.replace(/\n/g,' | ')}`); }); };

  // Helper: find node by text prefix + tap it
  const tapByPrefix = async (prefix) => {
    const s = await sems();
    const n = s.find(x => x.text && x.text.startsWith(prefix));
    if (!n) { console.log('  NOT FOUND:', prefix); return false; }
    const cx = Math.round(n.x + n.w/2), cy = Math.round(n.y + n.h/2);
    console.log(`  tap "${prefix}" at (${cx},${cy})`);
    await click(cx, cy);
    return true;
  };

  // Home already loaded
  await dump('HOME');

  // Navigate to Classes tab
  console.log('\n### Tapping Classes tab ###');
  await tapByPrefix('Classes');
  await dump('CLASSES');

  // Open Class 6-A (find the class tile)
  console.log('\n### Tapping 6-A / Open Class ###');
  await tapByPrefix('Class 6-A');
  await dump('CLASS_6A');

  // Try "Open Class" button
  await tapByPrefix('Open Class');
  await dump('AFTER_OPEN_CLASS');

  ws.close(); process.exit(0);
}
main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });