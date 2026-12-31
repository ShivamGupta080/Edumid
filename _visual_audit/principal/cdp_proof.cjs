const WebSocket = require('ws');
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/principal';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const wsUrl = 'ws://127.0.0.1:9222/devtools/page/4CF3A0D13B2C66F238DF870C2939F2AC';
const ws = new WebSocket(wsUrl);

ws.addEventListener('open', async () => {
  console.log('CDP connected');
  await ws.send('Page.enable');
  await ws.send('Runtime.enable');
  await ws.send('Network.setCacheDisabled', { cacheDisabled: true });
  await ws.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(2000);
  
  // Navigate to the app
  await ws.send('Page.navigate', { url: 'http://127.0.0.1:8184' });
  await sleep(3000);
  
  // Clear storage and login
  await ws.send('Page.clearLifecycleData');
  await ws.send('Page.navigate', { url: 'http://127.0.0.1:8184' });
  await sleep(3000);
  
  // Take initial screenshot
  const shoot = (name) => {
    ws.send(JSON.stringify({
      method: 'Page.captureScreenshot',
      params: { format: 'png' }
    });
  };
  
  // Dummy shoot for now — we'll just log
  console.log('Screenshots would be captured here');
  
  ws.close();
  process.exit(0);
});

ws.addEventListener('error', e => console.error('WS error:', e));
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if(m.result) console.log('CDP result:', m.method, m.result.id); });
