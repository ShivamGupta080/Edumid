// CDP debug using ES module fetch
fetch('http://127.0.0.1:9222/json').then(r => r.json()).then(d => {
  console.log('CDP JSON pages count:', d.length);
  d.forEach((p, i) => {
    console.log(`Page ${i}: type=${p.type}, url=${p.url}, ws=${p.webSocketDebuggerUrl ? p.webSocketDebuggerUrl.substring(0,50)+'...' : 'NONE'}`);
  });
  const targetPage = d.find(t => t.type === 'page' && t.url && t.url.startsWith('http://127.0.0.1:8184'));
  console.log('Target page ( :8184 ) found:', targetPage ? 'YES' : 'NO');
  if (targetPage) {
    console.log('WebSocket URL:', targetPage.webSocketDebuggerUrl);
  }
}).catch(e => {
  console.error('CDP JSON fetch failed:', e.message);
});