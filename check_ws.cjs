try {
  require('ws');
  console.log('ws OK');
} catch(e) {
  console.log('ws NOT available:', e.message);
}
