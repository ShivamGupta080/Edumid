// Diagnose: reload fresh + T13 login recipe (real click mouseMoved+Pressed+Released -> select -> insertText)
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
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(2000);

  // Reload fresh
  await send('Page.reload', { ignoreCache: true });
  await sleep(9000);
  const doc = await evalx('typeof document');
  console.log('typeof document after reload:', doc);

  // Dump inputs fresh
  const getInputs = async () => await evalx(`(()=>[...document.querySelectorAll('input')].map(i=>{const r=i.getBoundingClientRect();return {l:i.getAttribute('aria-label')||'',x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}}))()`);
  let inputs = await getInputs();
  console.log('FRESH INPUTS:', JSON.stringify(inputs));

  // T13 recipe: real click (mouseMoved+Pressed+Released) -> select() -> insertText
  const realClick = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(100);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(500);
  };
  for (const [label, val] of [['School code','DEMO100'],['Registered mobile or school email','teacher3231@demo.edumid'],['Password','EdumidDemo@123']]) {
    inputs = await getInputs();
    const f = inputs.find(i => i.l.includes(label.substring(0, 8)) || (label==='School code'? i.l.includes('School code'):false));
    if (!f) { console.log('NOT FOUND:', label); continue; }
    await realClick(f.x, f.y);
    const active = await evalx(`(()=>{const a=document.activeElement;return a?{tag:a.tagName,label:a.getAttribute&&a.getAttribute('aria-label')||''}:null})()`);
    console.log(`click ${label} (${f.x},${f.y}) -> active=`, JSON.stringify(active));
    await evalx(`(()=>{const el=document.activeElement; if(el&&el.select)el.select(); return 1})()`);
    await send('Input.insertText', { text: val }); await sleep(400);
    const vals = await evalx(`(()=>[...document.querySelectorAll('input')].map(i=>({l:i.getAttribute('aria-label')||'',v:i.value})))()`);
    console.log(`after type ${label}:`, JSON.stringify(vals));
  }

  // Click Sign in
  const go = await evalx(`(()=>{const n=[...document.querySelectorAll('flt-semantics')].find(e=>/^(Sign in|Sign In|Login)$/i.test((e.textContent||'').trim()));if(!n)return null;const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
  console.log('Sign in at:', JSON.stringify(go));
  if (go) {
    await realClick(go.x, go.y);
    await sleep(14000);
    const sems = await evalx(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>(e.textContent||'').trim()).filter(x=>x&&x.length<140).slice(0,20))()`);
    console.log('AFTER SIGNIN sems:', JSON.stringify(sems));
  }

  ws.close(); process.exit(0);
}
main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });