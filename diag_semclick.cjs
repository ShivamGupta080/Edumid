// Click semantics node containers for fields + insertText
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

  const click = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(100);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(500);
  };

  // Clear all via JS first
  await evalx(`(()=>{for(const el of document.querySelectorAll('input')){const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;setter.call(el,'');el.dispatchEvent(new Event('input',{bubbles:true}));}return 1})()`); await sleep(300);

  // Field container centres: School code (195,415), Email (195,485), Password (195,545)
  const fields = [['School code', 195, 415, 'DEMO100'], ['Email', 195, 485, 'teacher3231@demo.edumid'], ['Password', 195, 545, 'EdumidDemo@123']];
  for (const [label, x, y, val] of fields) {
    await click(x, y);
    const active = await evalx(`(()=>{const a=document.activeElement;return a?{tag:a.tagName,label:a.getAttribute&&a.getAttribute('aria-label')||''}:null})()`);
    console.log(`click ${label} (${x},${y}) -> active=`, JSON.stringify(active));
    // select + insertText
    await evalx(`(()=>{const el=document.activeElement; if(el&&el.select)el.select(); return 1})()`);
    await send('Input.insertText', { text: val }); await sleep(400);
    const vals = await evalx(`(()=>[...document.querySelectorAll('input')].map(i=>({l:i.getAttribute('aria-label')||'',v:i.value})))()`);
    console.log(`after type ${label}:`, JSON.stringify(vals));
  }

  ws.close(); process.exit(0);
}
main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });