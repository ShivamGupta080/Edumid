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
  
  // Enable domains
  await send(cdId++, 'Page.enable');
  await send(cdId++, 'Runtime.enable');
  await send(cdId++, 'Network.setCacheDisabled', { cacheDisabled: true });
  await send(cdId++, 'Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(2000);
  
  // Navigate to app (this also triggers onLoad)
  await send(cdId++, 'Page.navigate', { url: 'http://127.0.0.1:8184' });
  await sleep(5000);  // Wait for app to load
  
  // Login: the app may auto-login or use URL credentials
  // Navigate to login-aware URL
  await send(cdId++, 'Page.navigate', { url: 'http://127.0.0.1:8184/?role=principal' });
  await sleep(3000);
  
  // Take initial screenshot
  const shoot = (name) => {
    ws.send(JSON.stringify({ id: cdId++, method: 'Page.captureScreenshot', params: { format: 'png' } }));
  };
  
  shoot('principal_home.png');
  
  // Wait a bit then take second screenshot for animation gap
  setTimeout(() => {
    shoot('principal_anim_gap1.png');
    setTimeout(() => {
      shoot('principal_anim_gap2.png');
      console.log('Animation gap screenshots captured');
    }, 600);
  }, 3000);
  
  // Dark mode
  await send(cdId++, 'Emulation.setEmulatedMedia', { prefersColorScheme: 'dark' });
  await sleep(500);
  
  // Dark mode screenshot
  setTimeout(() => {
    ws.send(JSON.stringify({ id: cdId++, method: 'Page.captureScreenshot', params: { format: 'png' } }));
    console.log('Dark mode screenshot captured');
  }, 100);
  
  await sleep(3000);
  
  // Restore light mode
  await send(cdId++, 'Emulation.setEmulatedMedia', { prefersColorScheme: 'light' });
  
  ws.close();
  process.exit(0);
});

ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id !== undefined) console.log('CDP id='+m.id, m.method ? m.method.substring(0,30) : '');
  if (m.error) console.error('CDP error id='+m.id, m.error.message);
});
