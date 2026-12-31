const { Client } = require('pg');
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
  // Find a parent demo user with a known password
  const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
  await c.connect();
  const pr = await c.query(`SELECT u.email FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE r.key='parent' AND u.email LIKE '%demo.edumid' LIMIT 3`);
  await c.end();
  for (const row of pr.rows) {
    const login = await req('POST', '/auth/login', { identifier: row.email, password: 'EdumidDemo@123' });
    if (login.status !== 200) { console.log(row.email, 'login', login.status, login.body.slice(0,80)); continue; }
    const token = JSON.parse(login.body).accessToken;
    const notices = await req('GET', '/parent/notices', null, token);
    const wards = await req('GET', '/parent/wards', null, token);
    console.log(row.email, '-> /parent/notices', notices.status, notices.body.slice(0,100));
    console.log(row.email, '-> /parent/wards', wards.status, wards.body.slice(0,100));
    break;
  }
})();
