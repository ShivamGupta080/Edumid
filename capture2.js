// CDP screenshot capture with proper message handling
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/BD6AC69104FEE2730BD3BCEA64550DAB');

ws.onopen = () => {
  console.log('WS open');
  ws.send(JSON.stringify({ id: 1, method: 'Page.enable' }));
  ws.send(JSON.stringify({ id: 2, method: 'Runtime.enable' }));
};

ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  // Only process responses (have id and result), ignore events
  if (m.id && m.result) {
    console.log('Response id:', m.id, 'method:', m.method);
    if (m.method === 'Page.captureScreenshot') {
      const base64 = m.result.data;
      const fs = require('fs');
      const buffer = Buffer.from(base64, 'base64');
      fs.writeFileSync('D:\_edumid_main_all\teacher_home.png', buffer);
      console.log('Saved', buffer.length, 'bytes');
      ws.close();
      setTimeout(() => process.exit(0), 500);
    }
  }
  // Log events for debugging
  if (m.method && !m.id) {
    // console.log('Event:', m.method);
  }
};

ws.onerror = (e) => { console.error('WS error:', e); setTimeout(() => process.exit(1), 1000); };
ws.onclose = () => { console.log('WS closed'); };

setTimeout(() => { console.log('Timeout'); ws.close(); process.exit(1); }, 20000);
