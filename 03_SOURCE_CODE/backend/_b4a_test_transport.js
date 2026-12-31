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
  const login = await req('POST', '/auth/login', { identifier: 'teacher3231@demo.edumid', password: 'EdumidDemo@123' });
  const token = JSON.parse(login.body).accessToken;
  for (const [label, method, path] of [
    ['GET /transport/live (teacher — expect 403 school authority only)', 'GET', '/transport/live'],
    ['GET /transport/routes (teacher)', 'GET', '/transport/routes'],
    ['GET /parent/notices (teacher — expect 403 parent only)', 'GET', '/parent/notices'],
  ]) {
    const r = await req(method, path, null, token);
    console.log(label, '->', r.status, r.body.slice(0,120));
  }
})();
