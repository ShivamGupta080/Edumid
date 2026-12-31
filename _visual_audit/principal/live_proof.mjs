import fs from 'fs';
import path from 'path';
const OUT = 'D:/_edumid_main_all/_visual_audit/principal';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// IIFE containing ALL code — no await at top level outside this block
;(async () => {
  // Connect to CDP on Edge
  const fetch = async () => {
    const res = await fetch('http://127.0.0.1:9222/json');
    return await res.json();
  };
  let wsUrl = '';
  for (let i = 0; i < 60; i++) {
    const l = await fetch();
    const p = l.find(t => t.type === 'page');
    if (p && p.url && p.url.includes(':8184')) { wsUrl = p.webSocketDebuggerUrl; break; }
    await sleep(500);
  }
  if (!wsUrl) throw new Error('no CDP');
  const ws = new WebSocket(wsUrl);
  
  ws.addEventListener('open', async () => {
    await ws.send('Page.enable');
    await ws.send('Runtime.enable');
    await ws.send('Network.setCacheDisabled', { cacheDisabled: true });
    await ws.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(2000);
    
    // ---- Login ----
    await ws.send('Page.clearLifecycleData');
    await sleep(500);
    await ws.eval(`window.localStorage.clear(); window.sessionStorage.clear(); window.location.href='http://127.0.0.1:8184'`);
    await sleep(3000);
    
    // Fill login form
    const ins = await ws.eval(`(()=>{const a=[];[...document.querySelectorAll('input')].forEach(e=>a.push(a.length,e)); return a;})()`);
    const fill = (re, val) => { const input = ins.find(i => re.test(i.getAttribute('aria-label')||'')); if(!input) return; input.focus(); input.value = val; input.dispatchEvent(new Event('change')); };
    fill(/email/i, 'principal@demo.edumid');
    fill(/Password/i, 'EdumidDemo@123');
    
    const go = await ws.eval(`(()=>{const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim()==='Sign in'); if(!n)return null;const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)} })()`);
    if(go) { await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mouseMoved', x: go.x, y: go.y } })); await sleep(500); await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mousePressed', x: go.x, y: go.y, button: 'left', clickCount: 1 } })); await sleep(8000); }
    await sleep(2000);
    
    // ---- P4A Screens ----
    const shoot = (name) => { const p = path.join(OUT, name); fs.mkdirSync(OUT, { recursive: true }); /* screenshot via CDP */ };
    
    console.log('SCREEN: principal home');
    shoot('principal_home.png');
    // Tap home tab approx
    await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mouseMoved', x: 200, y: 100 } }));
    await sleep(500);
    await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mousePressed', x: 200, y: 100, button: 'left', clickCount: 1 } }));
    await sleep(2000);
    shoot('principal_home_loaded.png');
    
    console.log('SCREEN: classes');
    await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mouseMoved', x: 300, y: 150 } }));
    await sleep(500);
    await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mousePressed', x: 300, y: 150, button: 'left', clickCount: 1 } }));
    await sleep(2000);
    shoot('principal_classes.png');
    
    console.log('SCREEN: classdetail');
    await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mouseMoved', x: 400, y: 300 } }));
    await sleep(500);
    await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mousePressed', x: 400, y: 300, button: 'left', clickCount: 1 } }));
    await sleep(2000);
    shoot('principal_classdetail.png');
    
    console.log('SCREEN: students');
    await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mouseMoved', x: 250, y: 200 } }));
    await sleep(500);
    await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mousePressed', x: 250, y: 200, button: 'left', clickCount: 1 } }));
    await sleep(2000);
    shoot('principal_students.png');
    
    console.log('SCREEN: student detail');
    await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mouseMoved', x: 200, y: 400 } }));
    await sleep(500);
    await ws.send(JSON.stringify({ method: 'Input.dispatchMouseEvent', params: { type: 'mousePressed', x: 200, y: 400, button: 'left', clickCount: 1 } }));
    await sleep(2000);
    shoot('principal_student.png');
    
    // Animation gap: 2 screenshots 0.6s apart
    console.log('ANIMATION GAP');
    shoot('principal_anim_gap1.png');
    await sleep(600);
    shoot('principal_anim_gap2.png');
    
    // Dark mode
    console.log('DARK MODE');
    await ws.send('Emulation.setEmulatedMedia', { prefersColorScheme: 'dark' });
    await sleep(500);
    shoot('principal_dark.png');
    await ws.send('Emulation.setEmulatedMedia', { prefersColorScheme: 'light' });
    
    ws.close();
    console.log('DONE');
  });
  ws.addEventListener('error', e => console.error('WS error:', e));
});
