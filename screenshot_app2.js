const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/BD6AC69104FEE2730BD3BCEA64550DAB');

let nextId = 1;

function sendCmd(method, params) {
  ws.send(JSON.stringify({ id: nextId++, method: method, params: params }));
}

ws.addEventListener('open', () => {
  console.log('WS open');
  sendCmd('Page.enable');
  sendCmd('Runtime.enable');
});

ws.addEventListener('message', (event) => {
  const m = JSON.parse(event.data);
  if (m.result && m.method) {
    console.log('Success id:', m.id, 'method:', m.method);
    if (m.result.data && m.method === 'Page.captureScreenshot') {
      const base64 = m.result.data;
      const fs = require('fs');
      const buffer = Buffer.from(base64, 'base64');
      fs.writeFileSync('screenshot_running.png', buffer);
      console.log('Saved', buffer.length, 'bytes');
      ws.close();
    }
  }
  if (m.error) {
    console.error('Error id:', m.id, ':', m.error.message);
  }
});

ws.addEventListener('error', (e) => {
  console.error('WS error:', e);
});

setTimeout(() => {
  console.error('Timeout exiting');
  ws.close();
  process.exit(1);
}, 20000);
