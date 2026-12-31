const http = require('http');
function req(method, path, body, token) {
  return new Promise((res, rej) => {
    const data = body ? JSON.stringify(body) : null;
    const r = http.request({ hostname: 'localhost', port: 3000, path: '/api/v1' + path, method,
      headers: { 'Content-Type': 'application/json', ...(data?{'Content-Length':Buffer.byteLength(data)}:{}), ...(token?{Authorization:'Bearer '+token}:{}) } },
      (resp) => { let b=''; resp.on('data',c=>b+=c); resp.on('end',()=>res({status:resp.statusCode, body:b})); });
    r.on('error', rej); if (data) r.write(data); r.end();
  });
}
(async () => {
  // Try the exact app login (identifier-based)
  for (const [label, body] of [
    ['login identifier', { identifier: 'teacher3231@demo.edumid', password: 'EdumidDemo@123' }],
    ['login email', { email: 'teacher3231@demo.edumid', password: 'EdumidDemo@123' }],
    ['login school_code+id', { identifier: 'DEMO100/teacher3231', password: 'EdumidDemo@123' }],
  ]) {
    const r = await req('POST', '/auth/login', body);
    console.log(label, '->', r.status, r.body.slice(0,180));
  }
  // Try login/identifier route
  const r2 = await req('POST', '/auth/login/identifier', { identifier: 'teacher3231@demo.edumid', password: 'EdumidDemo@123' });
  console.log('login/identifier ->', r2.status, r2.body.slice(0,180));
})();
