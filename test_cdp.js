// Minimal CDP connection test with proper message format
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/821A18E628DA9758019E7450E0B37B86');

let nextId = 1;

function sendCmd(method, params) {
  ws.send(JSON.stringify({ id: nextId++, method: method, params: params }));
}

ws.addEventListener('open', () => {
  console.log('WS open');
  sendCmd('Page.enable');
  sendCmd('Runtime.enable');
  setTimeout(() => {
    sendCmd('Page.captureScreenshot', { format: 'png' });
  }, 500);
});

const results = [];
ws.addEventListener('message', (event) => {
  const m = JSON.parse(event.data);
  console.log('Got message id:', m.id, 'method:', m.method, 'result type:', typeof m.result, 'error:', m.error ? m.error.message : 'none');
  if (m.error) { console.error('CDP error:', m.error); }
  if (m.result && m.method === 'Page.captureScreenshot') {
    console.log('Screenshot captured successfully!');
    setTimeout(() => { ws.close(); process.exit(0); }, 500);
  }
});

ws.addEventListener('error', (e) => { console.error('WS error:', e); setTimeout(() => process.exit(1), 1000); });

setTimeout(() => { console.error('Timeout'); process.exit(1); }, 15000);