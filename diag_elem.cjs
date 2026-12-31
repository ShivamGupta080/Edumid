// Diagnose: elementFromPoint at field coords + click semantics container + insertText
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

  // Check current inputs
  const inputs = await evalx(`(()=>[...document.querySelectorAll('input')].map(i=>{const r=i.getBoundingClientRect();const vis=i.offsetParent!==null;return {l:i.getAttribute('aria-label')||'',type:i.getAttribute('type')||'',x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),vis,dis:i.style.display||''}}))()`);
  console.log('INPUTS:', JSON.stringify(inputs));

  // elementFromPoint at each input centre
  for (const inp of inputs) {
    const el = await evalx(`(()=>{const e=document.elementFromPoint(${inp.x},${inp.y});return e?{tag:e.tagName,label:e.getAttribute&&e.getAttribute('aria-label')||'',cls:(e.className||'').substring(0,40)}:null})()`);
    console.log(`elementFromPoint(${inp.x},${inp.y}) [${inp.l}]:`, JSON.stringify(el));
  }

  // Check all semantics nodes with rects in login area
  const sems = await evalx(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();const role=e.getAttribute('role');return {role,text:(e.textContent||'').trim().substring(0,40),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),tag:e.tagName}}).filter(x=>x.w>0&&x.y>150&&x.y<700))()`);
  console.log('SEM NODES (login area):');
  sems.forEach((s,i)=>{ if(s.text||s.role) console.log(`[${i}] tag=${s.tag} role=${s.role} x=${s.x} y=${s.y} w=${s.w} h=${s.h} :: ${s.text}`); });

  ws.close(); process.exit(0);
}
main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });