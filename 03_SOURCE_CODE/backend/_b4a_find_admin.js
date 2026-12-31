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
  const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
  await c.connect();
  const pr = await c.query(`SELECT u.email FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE r.key IN ('school_admin','super_principal','super_admin','vice_principal','school_coordinator') AND u.email LIKE '%demo.edumid' LIMIT 8`);
  await c.end();
  for (const row of pr.rows) {
    const login = await req('POST', '/auth/login', { identifier: row.email, password: 'EdumidDemo@123' });
    console.log(row.email, 'login', login.status);
    if (login.status === 200) {
      const token = JSON.parse(login.body).accessToken;
      // Test POST /school/notices
      const post = await req('POST', '/school/notices', { title: 'B4A smoke notice', body: 'test', targetScope: 'full_school', targetIds: [], pushEnabled: false, voiceCallEnabled: false }, token);
      console.log('  POST /school/notices ->', post.status, post.body.slice(0,180));
      break;
    }
  }
})();
