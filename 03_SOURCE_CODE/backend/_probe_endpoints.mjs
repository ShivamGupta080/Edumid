const base = 'http://127.0.0.1:3000/api/v1';
const login = await (await fetch(base + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: 'teacher3231@demo.edumid', password: 'EdumidDemo@123' }),
})).json();
const tok = login.accessToken;
console.log('role:', login.role, 'clientId:', login.clientId);
const H = { Authorization: 'Bearer ' + tok };
async function probe(path) {
  try {
    const r = await fetch(base + path, { headers: H });
    const body = await r.text();
    console.log(path, '->', r.status, body.slice(0, 180));
  } catch (e) {
    console.log(path, '-> ERR', e.message);
  }
}
await probe('/tasks');
await probe('/school/notices');
await probe('/corrections');
// gate-scan POST (no body -> should 400, proves route exists)
const g = await fetch(base + '/staff/gate-scan', { method: 'POST', headers: H, body: '{}' });
console.log('/staff/gate-scan POST {} ->', g.status, (await g.text()).slice(0, 150));
// bus-manifest: need a route id; try a bogus one to prove the route exists
await probe('/staff/bus-manifest/nonexistent-route');
