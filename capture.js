const net = require('net');
const fs = require('fs');

// Connect to CDP WS
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/BD6AC69104FEE2730BD3BCEA64550DAB');

ws.onopen = () => {
  console.log(' connected');
  ws.send(JSON.stringify({ id: 1, method: 'Page.enable' }));
  ws.send(JSON.stringify({ id: 2, method: 'Runtime.enable' }));
};

ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  console.log('received id:', m.id, 'method:', m.method);
  if (m.result && m.method === 'Page.captureScreenshot') {
    const base64 = m.result.data;
    const buffer = Buffer.from(base64, 'base64');
    fs.writeFileSync('D:\_edumid_main_all\teacher_home.png', buffer);
    console.log('saved', buffer.length, 'bytes');
    ws.close();
  }
};

ws.onerror = (e) => { console.error('WS error:', e); };
ws.onclose = () => { console.log(' closed'); };

setTimeout(() => { console.log('timeout'); ws.close(); process.exit(1); }, 15000);
