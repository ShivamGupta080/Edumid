const http = require('http');
function post(path, body, token) {
  return new Promise((res, rej) => {
    const data = JSON.stringify(body);
    const r = http.request({ hostname: 'localhost', port: 3000, path: '/api/v1' + path, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), ...(token?{Authorization:'Bearer '+token}:{}) } },
      (resp) => { let b=''; resp.on('data',c=>b+=c); resp.on('end',()=>res({status:resp.statusCode, body:b})); });
    r.on('error', rej); r.write(data); r.end();
  });
}
function get(path, token) {
  return new Promise((res, rej) => {
    const r = http.request({ hostname: 'localhost', port: 3000, path: '/api/v1' + path, method: 'GET',
      headers: { ...(token?{Authorization:'Bearer '+token}:{}) } },
      (resp) => { let b=''; resp.on('data',c=>b+=c); resp.on('end',()=>res({status:resp.statusCode, body:b})); });
    r.on('error', rej); r.end();
  });
}
(async () => {
  const login = await post('/auth/login', { identifier: 'principal@demo.edumid', password: 'EdumidDemo@123' });
  console.log('login status', login.status);
  let token = null;
  try { const j = JSON.parse(login.body); token = j.accessToken || (j.data && j.data.accessToken); } catch(e) {}
  if (!token) { console.log('login body:', login.body.slice(0,300)); return; }
  const notices = await get('/school/notices', token);
  console.log('GET /school/notices ->', notices.status, notices.body.slice(0,300));
})();
