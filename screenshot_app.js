// Minimal CDP connection test with proper message format
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/BD6AC69104FEE2730BD3BCEA64550DAB');

let nextId = 1;

function sendCmd(method, params) {
  ws.send(JSON.stringify({ id: nextId++, method: method, params: params }));
}

ws.addEventListener('open', () => {
  console.log('WS open');
  sendCmd('Page.enable');
  sendCmd('Runtime.enable');
  setTimeout(() => {
    sendCmd('Page.captureScreenshot', { format: 'png', quality: 100 });
  }, 500);
});

const results = [];

ws.addEventListener('message', (event) => {
  const m = JSON.parse(event.data);
  console.log('Got message id:', m.id, 'method:', m.method);
  if (m.id && m.result && m.method === 'Page.captureScreenshot') {
    const base64 = m.result.data;
    const fs = require('fs');
    const buffer = Buffer.from(base64, 'base64');
    fs.writeFileSync('screenshot_running.png', buffer);
    console.log('Screenshot saved! Size:', buffer.length, 'bytes');
    ws.close();
    setTimeout(() => process.exit(0), 500);
  }
  if (m.error) {
    console.error('CDP error:', m.error);
  }
});

ws.addEventListener('error', (e) => {
  console.error('WS error:', e);
  setTimeout(() => process.exit(1), 1000);
});

setTimeout(() => {
  console.error('Timeout');
  ws.close();
  process.exit(1);
}, 15000);
