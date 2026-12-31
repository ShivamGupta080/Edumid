// Diagnose login screen: dump full semantics + inputs + screenshot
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
  let wsUrl = null;
  for (let i = 0; i < 30; i++) {
    const data = await getCdpPageList();
    if (!data) { await sleep(500); continue; }
    const p = data.find(t => t.type === 'page' && t.url && t.url.startsWith('http://127.0.0.1:8184'));
    if (p && p.webSocketDebuggerUrl) { wsUrl = p.webSocketDebuggerUrl; break; }
    await sleep(500);
  }
  if (!wsUrl) throw new Error('no :8184 page');
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  let id = 0; const p = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { const x = p.get(m.id); p.delete(m.id); m.error ? x.reject(new Error(JSON.stringify(m.error))) : x.resolve(m.result); } });
  const send = (m, pr = {}) => { const i = ++id; return new Promise((res, rej) => { p.set(i, { resolve: res, reject: rej }); ws.send(JSON.stringify({ id: i, method: m, params: pr })); setTimeout(() => { if (p.has(i)) { p.delete(i); rej(new Error('timeout ' + m)); } }, 30000); }); };
  const evalx = async (x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) return { err: r.exceptionDetails.text }; return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(2000);

  // Re-enable semantics
  await evalx(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200);

  // Dump all flt-semantics with rects
  const sems = await evalx(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();const role=e.getAttribute('role');const tt=e.getAttribute('flt-tappable');return {role,tt,text:(e.textContent||'').trim().substring(0,120),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),tap:(e.getAttribute('aria-label')||'')}}).filter(x=>x.w>0))()`);
  console.log('=== SEMANTICS (' + (sems ? sems.length : 0) + ') ===');
  if (Array.isArray(sems)) sems.forEach((s, i) => console.log(`[${i}] role=${s.role} tap=${s.tap} x=${s.x} y=${s.y} w=${s.w} h=${s.h} :: ${s.text.substring(0, 80)}`));

  // Dump all inputs
  const inputs = await evalx(`(()=>[...document.querySelectorAll('input')].map(i=>{const r=i.getBoundingClientRect();return {l:i.getAttribute('aria-label')||'',type:i.getAttribute('type')||'',x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}}))()`);
  console.log('=== INPUTS (' + (inputs ? inputs.length : 0) + ') ===');
  if (Array.isArray(inputs)) inputs.forEach((s, i) => console.log(`[${i}] label=${s.l} type=${s.type} x=${s.x} y=${s.y}`));

  // Screenshot
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('D:/_edumid_main_all/_visual_audit/teacher/t15_login_screen.png', Buffer.from(shot.data, 'base64'));
  console.log('SCREENSHOT saved: t15_login_screen.png');

  ws.close(); process.exit(0);
}
main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });