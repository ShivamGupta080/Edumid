const WebSocket = global.WebSocket;
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/4CF3A0D13B2C66F238DF870C2939F2AC');

ws.addEventListener('open', async () => {
  console.log('CDP connected');
  ws.send(JSON.stringify({ method: 'Page.enable' }));
  ws.send(JSON.stringify({ method: 'Runtime.enable' }));
  ws.addEventListener('message', e => {
    const m = e.data;
    console.log('RAW message:', m.substring ? m.substring(0, 200) : m);
    try {
      const parsed = JSON.parse(m);
      console.log('PARSED:', JSON.stringify(parsed).substring(0, 300));
    } catch(e) {
      console.log('PARSE ERROR:', e.message);
    }
  });
});

ws.addEventListener('message', e => {
  const m = e.data;
  console.log('RAW message2:', m.substring ? m.substring(0, 200) : m);
});

setTimeout(() => ws.close(), 3000);
