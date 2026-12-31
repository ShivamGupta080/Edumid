// Check page state after reload: body text, canvas presence, boot status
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
  const evalx = async (x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) return { err: r.exceptionDetails.text }; return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable');

  console.log('URL:', await evalx('window.location.href'));
  console.log('body innerText head:', await evalx('(document.body.innerText||"").substring(0,200)'));
  console.log('canvas count:', await evalx('document.querySelectorAll("canvas").length'));
  console.log('flt-semantics count:', await evalx('document.querySelectorAll("flt-semantics").length'));
  console.log('flt-semantics-placeholder:', await evalx('!!document.querySelector("flt-semantics-placeholder")'));
  console.log('flutter-view:', await evalx('!!document.querySelector("flutter-view")'));
  console.log('body childCount:', await evalx('document.body.children.length'));
  console.log('body children tags:', await evalx('[...document.body.children].map(e=>e.tagName).join(",")'));
  // Check for splash
  console.log('html:', await evalx('document.documentElement.outerHTML.substring(0,300)'));

  ws.close(); process.exit(0);
}
main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });