const WebSocket = require('ws');
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/principal';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/4CF3A0D13B2C66F238DF870C2939F2AC');

ws.addEventListener('open', async () => {
  console.log('CDP connected');
  await ws.send(JSON.stringify({ method: 'Page.enable' }));
  await ws.send(JSON.stringify({ method: 'Runtime.enable' }));
  await ws.send(JSON.stringify({ method: 'Network.setCacheDisabled', params: { cacheDisabled: true } }));
  await ws.send(JSON.stringify({ method: 'Emulation.setDeviceMetricsOverride', params: { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } }));
  await sleep(2000);
  
  // Navigate to app
  await ws.send(JSON.stringify({ method: 'Page.navigate', params: { url: 'http://127.0.0.1:8184' } }));
  await sleep(3000);
  
  // Clear storage
  await ws.send(JSON.stringify({ method: 'Page.clearLifecycleData' }));
  await sleep(1000);
  
  // Take screenshot
  await ws.send(JSON.stringify({ method: 'Page.captureScreenshot', params: { format: 'png' } }));
  // Note: the response comes back via message event, not synchronously
  
  // Listen for screenshot response
  const screenshots = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Page.captureScreenshot' && m.params) {
      const data = Buffer.from(m.params.data, 'base64'); // simplified
      const full = path.join(OUT, `${Date.now()}_${m.method}.png`);
      fs.writeFileSync(full, data);
      console.log('Saved:', full);
    }
  });
  
  await sleep(5000);
  
  // Dark mode
  await ws.send(JSON.stringify({ method: 'Emulation.setEmulatedMedia', params: { prefersColorScheme: 'dark' } }));
  await sleep(500);
  
  // Another screenshot in dark mode
  await ws.send(JSON.stringify({ method: 'Page.captureScreenshot', params: { format: 'png' } }));
  
  await sleep(3000);
  ws.close();
  process.exit(0);
});

ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.error) console.error('CDP error:', m.error);
  if (m.result) console.log('CDP result:', m.method, m.result);
});
