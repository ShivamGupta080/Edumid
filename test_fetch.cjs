// Test: does global fetch work in Node .cjs?
try {
  fetch('http://127.0.0.1:9222/json').then(r => r.json()).then(d => {
    console.log('fetch works! Pages:', d.length);
  }).catch(e => console.log('fetch error:', e.message));
} catch(e) {
  console.log('fetch not available:', e.message);
}