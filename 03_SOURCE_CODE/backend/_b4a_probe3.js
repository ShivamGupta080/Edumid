const { Client } = require('pg');
const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
c.connect().then(async () => {
  const q = async (label, sql) => {
    try { const r = await c.query(sql); console.log(label, JSON.stringify(r.rows)); }
    catch (e) { console.log(label, 'ERR:', e.message); }
  };
  await q('teacher3231:', `SELECT u.email, u.id, r.key FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE u.email='teacher3231@demo.edumid'`);
  await q('clients:', `SELECT id, name, code FROM clients LIMIT 5`);
  await q('counts:', `SELECT (SELECT count(*) FROM students) students, (SELECT count(*) FROM users) users, (SELECT count(*) FROM classes) classes`);
}).then(() => c.end()).catch(e => { console.error('FATAL', e.message); process.exit(1); });
