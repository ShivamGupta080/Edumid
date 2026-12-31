console.log('Node version:', process.version);
console.log('Global WebSocket:', typeof WebSocket);
if (typeof WebSocket !== 'undefined') {
  console.log('WebSocket is available globally');
} else {
  console.log('WebSocket NOT available globally');
}
