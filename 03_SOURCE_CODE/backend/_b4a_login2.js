const http = require('http');
function post(path, body) {
  return new Promise((res, rej) => {
    const data = JSON.stringify(body);
    const r = http.request({ hostname: 'localhost', port: 3000, path: '/api/v1' + path, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } },
      (resp) => { let b=''; resp.on('data',c=>b+=c); resp.on('end',()=>res({status:resp.statusCode, body:b})); });
    r.on('error', rej); r.write(data); r.end();
  });
}
(async () => {
  for (const id of ['principal@demo.edumid','principal@demo.edumid','demo@demo.edumid']) {
    const r = await post('/auth/login', { email: id, password: 'EdumidDemo@123' });
    console.log(id, '->', r.status, r.body.slice(0,120));
  }
})();
