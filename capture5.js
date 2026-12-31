// CDP screenshot capture with navigation
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/BD6AC69104FEE2730BD3BCEA64550DAB');

ws.onopen = () => {
  console.log('WS open');
  ws.send(JSON.stringify({ id: 1, method: 'Page.enable' }));
  ws.send(JSON.stringify({ id: 2, method: 'Runtime.enable' }));
  // Navigate to teacher home
  setTimeout(() => {
    ws.send(JSON.stringify({ id: 3, method: 'Page.navigate', params: { url: 'http://127.0.0.1:8184/teacher' } });
  }, 500);
};

ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id === 3 && m.result) {
    console.log('Navigated to teacher home');
  }
  if (m.id === 4 && m.result && m.method === 'Page.captureScreenshot') {
    const base64 = m.result.data;
    const fs = require('fs');
    const buffer = Buffer.from(base64, 'base64');
    fs.writeFileSync('D:\_edumid_main_all\teacher_home.png', buffer);
    console.log('Saved', buffer.length, 'bytes');
    ws.close();
    setTimeout(() => process.exit(0), 500);
  }
  if (m.error) {
    console.error('Error:', m.error.message);
  }
};

ws.onerror = (e) => { console.error('WS error:', e); };
ws.onclose = () => { console.log('WS closed'); };

setTimeout(() => { console.log('Timeout'); ws.close(); process.exit(1); }, 30000);
