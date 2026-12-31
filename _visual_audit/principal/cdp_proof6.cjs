const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/principal';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// CDP helper class with Promises
class C {
  constructor(ws) { this.ws = ws; this.id = 0; this.p = new Map(); this.r = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && this.p.has(m.id)) { const x = this.p.get(m.id); this.p.delete(m.id); m.error ? x.r.reject(new Error(JSON.stringify(m.error))) : x.r.resolve(m.result); } }); }
  send(m, p = {}) { const id = ++this.id; return new Promise((r, e) => { this.p.set(id, { resolve: r, reject: e }); this.ws.send(JSON.stringify({ id, method: m, params: p })); setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); e(new Error('timeout ' + m)); } }, 30000); }); }
}
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/4CF3A0D13B2C66F238DF870C2939F2AC');

;(async () => {
  await new Promise((r,j)=>{ ws.addEventListener('open',r); ws.addEventListener('error',j); });
  await ws.send(JSON.stringify({ method: 'Page.enable' }));
  await ws.send(JSON.stringify({ method: 'Runtime.enable' }));
  await ws.send(JSON.stringify({ method: 'Network.setCacheDisabled', params: { cacheDisabled: true } }));
  await ws.send(JSON.stringify({ method: 'Emulation.setDeviceMetricsOverride', params: { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } }));
  await sleep(2000);
  
  await ws.send(JSON.stringify({ method: 'Page.navigate', params: { url: 'http://127.0.0.1:8184' } }));
  await sleep(5000);
  
  // Clear storage
  try { await ws.send(JSON.stringify({ method: 'Page.clearLifecycleData' })); } catch(e) {}
  await sleep(1000);
  
  // Capture screenshot - debug the response
  const r = await ws.send('Page.captureScreenshot', { format: 'png' });
  console.log('SCREENSHOT RESPONSE KEYS:', Object.keys(r));
  console.log('SCREENSHOT RESPONSE r:', r);
  console.log('SCREENSHOT RESPONSE r.data type:', typeof r.data);
  console.log('SCREENSHOT RESPONSE r.data length:', r.data ? r.data.length : 'N/A');
  
  if (r && r.data) {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'principal_home_debug.png'), Buffer.from(r.data, 'base64'));
    console.log('Debug screenshot saved');
  }
  
  await sleep(3000);
  
  // Dark mode
  await ws.send(JSON.stringify({ method: 'Emulation.setEmulatedMedia', params: { prefersColorScheme: 'dark' } }));
  await sleep(500);
  
  const r2 = await ws.send('Page.captureScreenshot', { format: 'png' });
  console.log('DARK SCREENSHOT KEYS:', Object.keys(r2));
  if (r2 && r2.data) {
    fs.writeFileSync(path.join(OUT, 'principal_dark_debug.png'), Buffer.from(r2.data, 'base64'));
    console.log('Dark debug screenshot saved');
  }
  
  // Restore light mode
  await ws.send(JSON.stringify({ method: 'Emulation.setEmulatedMedia', params: { prefersColorScheme: 'light' } }));
  
  ws.close();
  console.log('DONE');
})().catch(e =>{ console.error('FAILED:', e.message); process.exit(1); });
