const http = require('http');
function post(url, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const u = new URL(url);
    const req = http.request({ host: u.hostname, port: u.port, path: u.pathname, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } }, (res) => {
      let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
    req.on('error', reject);
    req.write(data); req.end();
  });
}
async function main() {
  const r = await post('http://192.168.29.233:3000/api/v1/auth/login', {
    email: 'mainvendor@demo.edumid', password: 'EdumidDemo@123', vendorCode: 'DEMO100V'
  });
  console.log('LOGIN_STATUS', r.status);
  console.log('LOGIN_BODY', r.body.slice(0, 500));
}
main().catch((e) => { console.log('ERR', e.message); process.exit(1); });
