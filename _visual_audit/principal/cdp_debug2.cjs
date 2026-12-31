const WebSocket = global.WebSocket;
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/4CF3A0D13B2C66F238DF870C2939F2AC');

;(async () => {
  await new Promise((r,j)=>{ ws.addEventListener('open',r); ws.addEventListener('error',j); });
  ws.send(JSON.stringify({ method: 'Page.enable', id: 1 }));
  ws.send(JSON.stringify({ method: 'Page.navigate', params: { url: 'http://127.0.0.1:8184' }, id: 2 }));
  await sleep(3000);
  
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    console.log('id='+m.id, 'method='+m.method, 'has result?', !!(m.result), 'has data?', !!(m.data), 'keys:', Object.keys(m).join(', '));
  });
  
  // Try capture screenshot
  ws.send(JSON.stringify({ method: 'Page.captureScreenshot', params: { format: 'png' }, id: 3 }));
  await sleep(2000);
  
  ws.close();
})().catch(e=>console.error(e));
})();
