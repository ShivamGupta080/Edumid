const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/principal';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

let cdId = 0;
const wsUrl = 'ws://127.0.0.1:9222/devtools/page/4CF3A0D13B2C66F238DF870C2939F2AC';
const ws = new WebSocket(wsUrl);

ws.addEventListener('open', async () => {
  console.log('CDP connected');
  
  function send(id, method, params = {}) {
    ws.send(JSON.stringify({ id: cdId++, method, params }));
  }
  
  function req(method, params = {}) {
    cdId++; return send(cdId, method, params);
  }
  
  await req('Page.enable');
  await req('Runtime.enable');
  await req('Network.setCacheDisabled', { cacheDisabled: true });
  await req('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(2000);
  
  // Navigate to app
  await req('Page.navigate', { url: 'http://127.0.0.1:8184' });
  await sleep(3000);
  
  // Clear storage
  await req('Page.clearLifecycleData');
  await sleep(1000);
  
  // Login
  await req('Page.evaluate', { expression: 'window.localStorage.clear(); window.sessionStorage.clear(); window.location.href="http://127.0.0.1:8184"' });
  await sleep(3000);
  
  // Wait for login fields
  // Take screenshot
  const shoot = (name) => {
    req('Page.captureScreenshot', { format: 'png' });
  };
  
  // Initial screenshot
  setTimeout(() => {
    shoot('principal_home.png');
  }, 1000);
  
  await sleep(5000);
  
  // Dark mode
  await req('Emulation.setEmulatedMedia', { prefersColorScheme: 'dark' });
  await sleep(500);
  
  // Dark mode screenshot
  setTimeout(() => {
    ws.send(JSON.stringify({ id: cdId++, method: 'Page.captureScreenshot', params: { format: 'png' } }));
  }, 100);
  
  await sleep(3000);
  
  ws.close();
  process.exit(0);
});

ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id !== undefined) console.log('CDP id='+m.id, m.method ? m.method.substring(0,20) : '');
  if (m.error) console.error('CDP error id='+m.id, m.error.message);
});
