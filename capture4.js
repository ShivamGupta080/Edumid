const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/BD6AC69104FEE2730BD3BCEA64550DAB');

ws.onopen = () => {
  console.log('WS open');
  ws.send(JSON.stringify({ id: 1, method: 'Page.enable' }));
  ws.send(JSON.stringify({ id: 2, method: 'Runtime.enable' }));
  setTimeout(() => {
    ws.send(JSON.stringify({ id: 3, method: 'Page.captureScreenshot', params: { format: 'png', quality: 100 } }));
  }, 500);
};

ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.result && m.id === 3) {
    const base64 = m.result.data;
    const fs = require('fs');
    const buffer = Buffer.from(base64, 'base64');
    fs.writeFileSync('D:\_edumid_main_all\teacher_home.png', buffer);
    console.log('Saved', buffer.length, 'bytes');
    ws.close();
    setTimeout(() => process.exit(0), 500);
  }
  if (m.id === 3 && m.error) {
    console.error('Screenshot error:', m.error.message);
  }
};

ws.onerror = (e) => { console.error('WS error:', e); };
ws.onclose = () => { console.log('WS closed'); };

setTimeout(() => { console.log('Timeout exiting'); ws.close(); process.exit(1); }, 30000);
