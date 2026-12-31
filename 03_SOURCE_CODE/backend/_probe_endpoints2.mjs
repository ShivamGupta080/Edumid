const base = 'http://127.0.0.1:3000/api/v1';
const login = await (await fetch(base + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: 'teacher3231@demo.edumid', password: 'EdumidDemo@123' }),
})).json();
const tok = login.accessToken;
const H = { Authorization: 'Bearer ' + tok };
async function probe(path) {
  try {
    const r = await fetch(base + path, { headers: H });
    const body = await r.text();
    console.log(path, '->', r.status, body.slice(0, 200));
  } catch (e) {
    console.log(path, '-> ERR', e.message);
  }
}
await probe('/school/overview');
await probe('/staff/me');
await probe('/staff/wallet');
