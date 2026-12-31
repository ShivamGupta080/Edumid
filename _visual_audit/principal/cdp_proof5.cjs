const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/principal';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// CDP helper class with Promises (same pattern as teacher wave)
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
  
  // Login — the app may already show the home screen
  // If login form present, fill it
  
  // --- Capture screenshots ---
  const shoot = async (name) => {
    const r = await ws.send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(OUT, { recursive: true });
    const full = path.join(OUT, name);
    fs.writeFileSync(full, Buffer.from(r.data, 'base64'));
    console.log('Saved:', full);
  };
  
  // Home screenshot
  await shoot('principal_home.png');
  
  // Animation gap: 2 screenshots 0.6s apart
  await shoot('principal_anim_gap1.png');
  await sleep(600);
  await shoot('principal_anim_gap2.png');
  console.log('Animation gap screenshots captured');
  
  // Dark mode
  await ws.send(JSON.stringify({ method: 'Emulation.setEmulatedMedia', params: { prefersColorScheme: 'dark' } }));
  await sleep(500);
  await shoot('principal_dark.png');
  
  // Restore light mode
  await ws.send(JSON.stringify({ method: 'Emulation.setEmulatedMedia', params: { prefersColorScheme: 'light' } }));
  
  ws.close();
  console.log('DONE — all screenshots saved to', OUT);
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
