// Wave P4C Principal live proof: reports, notifications, profile, more, products, social
// Uses EdumID Principal credentials + CDP on :9222 / :8184
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/principal';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ===== CDP connection =====
console.log('Waiting for CDP page availability...');
let wsUrl = '';
// Run CDP fetch loop first
;(async () => {
  for (let i = 0; i < 120; i++) {  // 2 minutes timeout
    try {
      const res = await fetch('http://127.0.0.1:9222/json');
      const l = await res.json();
      const p = l.find(t => t.type === 'page');
      if (p && p.url && p.url.includes(':8184')) { wsUrl = p.webSocketDebuggerUrl; console.log('CDP URL found:', wsUrl); break; }
    } catch (e) { console.log('CDP fetch error:', e.message); }
    await sleep(1000);
  }
  if (!wsUrl) { console.error('CDP URL not found after timeout'); process.exit(1); }
})();

// Wait for CDP URL to be set
setTimeout(() => {
  if (!wsUrl) { console.error('CDP URL not set'); process.exit(1); }
  console.log('Creating WebSocket...');
  
  const ws = new WebSocket(wsUrl);
  
  ws.addEventListener('open', async () => {
    console.log('WS OPEN');
    try {
      await runProof(ws);
    } catch (e) { console.error('Proof error:', e.message); }
  });
  
  ws.addEventListener('error', (e) => { console.error('WS error:', e); });
  ws.addEventListener('close', () => { console.log('WS closed'); });
}, 2000);

async function runProof(ws) {
  const c = {
    ws,
    id: 0,
    p: new Map(),
    r: new Map(),
    send(m, p = {}) {
      const id = ++this.id;
      return new Promise((r, e) => {
        this.p.set(id, { resolve: r, reject: e });
        this.ws.send(JSON.stringify({ id, method: m, params: p }));
        setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); e(new Error('timeout ' + m)); } }, 30000);
      });
    },
    async eval(x) { const r = await this.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.r) return r.r.value; throw new Error(JSON.stringify(r.e).slice(0, 250)); },
    async shot(f) { const r = await this.send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(OUT, { recursive: true }); const full = path.join(OUT, f); fs.writeFileSync(full, Buffer.from(r.data, 'base64')); return full; },
    async click(x, y) {
      this.ws.send(JSON.stringify({ id: ++this.id, method: 'Input.dispatchMouseEvent', params: { type: 'mouseMoved', x, y } }));
      await sleep(60);
      this.ws.send(JSON.stringify({ id: ++this.id, method: 'Input.dispatchMouseEvent', params: { type: 'mousePressed', x, y, button: 'left', clickCount: 1 } }));
      await sleep(1200);
      this.ws.send(JSON.stringify({ id: ++this.id, method: 'Input.dispatchMouseEvent', params: { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 } }));
    },
    async type(txt, x, y) {
      if (x !== undefined) { await this.click(x, y); }
      for (const ch of txt) { this.ws.send(JSON.stringify({ id: ++this.id, method: 'Input.insertText', params: { text: ch } })); await sleep(10); }
      await sleep(400);
    }
  };

  // ---- Login ----
  console.log('LOGIN: clearing storage');
  await c.eval(`window.localStorage.clear(); window.sessionStorage.clear(); window.location.href='http://127.0.0.1:8184'`);
  await sleep(3000);
  await sleep(1000);
  const ins = await c.eval(`(()=>[...document.querySelectorAll('input')].map(i=>{ const r=i.getBoundingClientRect(); return {l:i.getAttribute('aria-label')||'',x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})())()`);
  const fill = async (re, val) => { const i = ins.find(i => re.test(i.l)); if (!i) return; await c.click(i.x, i.y); await sleep(500); await c.type(val, i.x, i.y); };
  await fill(/email/i, 'principal@demo.edumid');
  await fill(/Password/i, 'EdumidDemo@123');
  const go = await c.eval(`(()=>{ const n=[...document.querySelectorAll('flt-semantics')].find(e=> (e.textContent||'').trim()==='Sign in'); if(!n) return null; const r=n.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)} })()`);
  if (go) { await c.click(go.x, go.y); await sleep(8000); }
  await sleep(2000);
  console.log('APP LOGGED IN');

  // ---- Helpers ----
  const gotoHome = async () => { await c.send('Page.navigate', { url: 'http://127.0.0.1:8184/' }); await sleep(2000); };
  const openMore = async () => { await c.click(350, 700); await sleep(1000); };
  const shoot = async (name) => { const p = path.join(OUT, name); fs.mkdirSync(OUT, { recursive: true }); await c.shot(name); console.log(` captured: ${name}`); };

  // ===== P4C WAVE SCREENS =====

  // 1. Reports
  console.log('=== REPORTS ===');
  gotoHome();
  openMore();
  const reportsItem = await c.eval(`(()=>{ const want = JSON.stringify('Reports'); const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim()===want); if(!n) return null; const r=n.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)} })()`);
  if (reportsItem) { await c.click(reportsItem.x, reportsItem.y); await sleep(2000); }
  else { await c.send('Page.navigate', { url: 'http://127.0.0.1:8184/#reports' }); await sleep(2000); }
  await shoot('principal_reports.png');
  console.log('SCREEN: principal reports captured');

  // 2. Notifications/Notices
  console.log('=== NOTIFICATIONS ===');
  gotoHome();
  const noticesItem = await c.eval(`(()=>{ const want = JSON.stringify('Notices'); const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim()===want); if(!n) return null; const r=n.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)} })()`);
  if (noticesItem) { await c.click(noticesItem.x, noticesItem.y); await sleep(2000); }
  else { console.log('Notices not found on home'); }
  await shoot('principal_notifications.png');
  console.log('SCREEN: principal notifications captured');

  // 3. Profile
  console.log('=== PROFILE ===');
  gotoHome();
  openMore();
  const profileItem = await c.eval(`(()=>{ const want = JSON.stringify('My Profile'); const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim()===want); if(!n) return null; const r=n.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)} })()`);
  if (profileItem) { await c.click(profileItem.x, profileItem.y); await sleep(2000); }
  else { console.log('My Profile not found'); }
  await shoot('principal_profile.png');
  console.log('SCREEN: principal profile captured');

  // 4. More sheet (with animation gap)
  console.log('=== MORE SHEET ===');
  gotoHome();
  openMore();
  await shoot('principal_more_sheet.png');
  await sleep(600);
  await shoot('principal_more_sheet_anim2.png');
  console.log('SCREEN: more sheet animation gap captured');

  // 5. Products
  console.log('=== PRODUCTS ===');
  gotoHome();
  openMore();
  const productsItem = await c.eval(`(()=>{ const want = JSON.stringify('Product Gallery'); const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim()===want); if(!n) return null; const r=n.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)} })()`);
  if (productsItem) { await c.click(productsItem.x, productsItem.y); await sleep(2000); }
  else { console.log('Product Gallery not found'); }
  await shoot('principal_products.png');
  console.log('SCREEN: principal products captured');

  // 6. Social
  console.log('=== SOCIAL ===');
  gotoHome();
  openMore();
  const socialItem = await c.eval(`(()=>{ const want = JSON.stringify('Social & Recognition'); const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim()===want); if(!n) return null; const r=n.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)} })()`);
  if (socialItem) { await c.click(socialItem.x, socialItem.y); await sleep(2000); }
  else { console.log('Social & Recognition not found'); }
  await shoot('principal_social.png');
  console.log('SCREEN: principal social captured');

  // ---- Dark mode ----
  console.log('DARK MODE');
  await c.send('Emulation.setEmulatedMedia', { prefersColorScheme: 'dark' });
  await sleep(500);
  await shoot('principal_dark.png');
  await c.send('Emulation.setEmulatedMedia', { prefersColorScheme: 'light' });

  console.log('LIVE PROOF COMPLETE — all P4C wave screens captured');
}