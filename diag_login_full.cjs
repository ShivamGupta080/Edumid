// Full login test: JS focus + insertText for all fields, then Sign in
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
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(2000);
  await evalx(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(2000);

  // Type into a field: JS focus then insertText
  const typeInto = async (label, val) => {
    const r = await evalx(`(()=>{const f=[...document.querySelectorAll('input')].find(i=>(i.getAttribute('aria-label')||'').includes(${JSON.stringify(label)}));if(!f)return 'nf';f.focus();return f.getAttribute('aria-label').substring(0,30)})()`);
    await sleep(300);
    await send('Input.insertText', { text: val }); await sleep(500);
    return r;
  };

  // Clear all first
  await evalx(`(()=>{for(const el of document.querySelectorAll('input')){const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;setter.call(el,'');el.dispatchEvent(new Event('input',{bubbles:true}));}return 1})()`); await sleep(300);

  console.log('type School code:', await typeInto('School code', 'DEMO100'));
  console.log('type Email:', await typeInto('Registered mobile or school email', 'teacher3231@demo.edumid'));
  console.log('type Password:', await typeInto('Password', 'EdumidDemo@123'));

  const vals = await evalx(`(()=>[...document.querySelectorAll('input')].map(i=>({l:(i.getAttribute('aria-label')||'').substring(0,20),v:i.value})))()`);
  console.log('VALUES:', JSON.stringify(vals));

  // Click Sign in
  const go = await evalx(`(()=>{const n=[...document.querySelectorAll('flt-semantics')].find(e=>/^(Sign in|Sign In|Login)$/i.test((e.textContent||'').trim()));if(!n)return null;const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
  console.log('Sign in at:', JSON.stringify(go));
  if (go) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: go.x, y: go.y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: go.x, y: go.y, button: 'left', clickCount: 1 });
    await sleep(100);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: go.x, y: go.y, button: 'left', clickCount: 1 });
    await sleep(14000);
    const sems = await evalx(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>(e.textContent||'').trim()).filter(x=>x&&x.length<120).slice(0,20))()`);
    console.log('AFTER SIGNIN:', JSON.stringify(sems));
  }

  ws.close(); process.exit(0);
}
main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });