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
  const token = login.body ? JSON.parse(login.body).accessToken : null;
  console.log('token?', !!token);
  if (!token) { console.log(login.body); return; }
  for (const [label, method, path] of [
    ['GET /school/notices (teacher)', 'GET', '/school/notices'],
    ['GET /teacher/notices', 'GET', '/teacher/notices'],
    ['GET /teacher/home', 'GET', '/teacher/home'],
    ['GET /teacher/classes', 'GET', '/teacher/classes'],
    ['GET /teacher/students', 'GET', '/teacher/students'],
    ['GET /teacher/timetable', 'GET', '/teacher/timetable'],
    ['GET /teacher/reports', 'GET', '/teacher/reports'],
    ['GET /transport/routes', 'GET', '/transport/routes'],
    ['GET /school/overview', 'GET', '/school/overview'],
    ['GET /teacher/social-cards', 'GET', '/teacher/social-cards'],
  ]) {
    const r = await req(method, path, null, token);
    console.log(label, '->', r.status, r.body.slice(0,140));
  }
})();
