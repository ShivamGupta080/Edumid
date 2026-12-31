// Debug: check page state after navigation
const http = require('http');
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
  // Get WS URL — try the root page (Page 1) not the query page
  let wsUrl = null;
  let pageInfo = null;
  for (let i = 0; i < 30; i++) {
    const data = await getCdpPageList();
    if (!data) { await sleep(500); continue; }
    // Prefer the root URL (no query)
    const p = data.find(t => t.type === 'page' && t.url && t.url === 'http://127.0.0.1:8184/')
           || data.find(t => t.type === 'page' && t.url && t.url.startsWith('http://127.0.0.1:8184'));
    if (p && p.webSocketDebuggerUrl) { wsUrl = p.webSocketDebuggerUrl; pageInfo = p; break; }
    await sleep(500);
  }
  if (!wsUrl) throw new Error('no :8184 page on CDP');
  console.log('Connecting to page URL:', pageInfo.url);
  console.log('WS URL:', wsUrl);

  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  console.log('WS open');

  let id = 0; const p = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { const x = p.get(m.id); p.delete(m.id); m.error ? x.reject(new Error(JSON.stringify(m.error))) : x.resolve(m.result); } });
  const send = (m, pr = {}) => { const i = ++id; return new Promise((res, rej) => { p.set(i, { resolve: res, reject: rej }); ws.send(JSON.stringify({ id: i, method: m, params: pr })); setTimeout(() => { if (p.has(i)) { p.delete(i); rej(new Error('timeout ' + m)); } }, 30000); }); };
  const evalx = async (x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) return { err: r.exceptionDetails.text, desc: r.exceptionDetails.exception ? r.exceptionDetails.exception.description : null }; return r.result.value; };

  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  console.log('Domains enabled');

  // Get frame tree to understand the page structure
  const frameTree = await send('Page.getFrameTree');
  console.log('Frame tree:', JSON.stringify(frameTree.frameTree ? frameTree.frameTree.frame : null));

  // Try evaluating document in current context
  const docCheck = await evalx(`typeof document`);
  console.log('typeof document:', JSON.stringify(docCheck));

  // Try the document.location
  const locCheck = await evalx(`window.location.href`);
  console.log('window.location.href:', JSON.stringify(locCheck));

  ws.close(); process.exit(0);
}

main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });