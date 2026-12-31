try {
  const ws = new WebSocket('ws://127.0.0.1:9615');
  console.log('WebSocket global available');
} catch(e) {
  console.log('WebSocket error:', e.message);
}
