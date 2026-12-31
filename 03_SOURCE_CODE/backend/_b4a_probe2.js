const { Client } = require('pg');
const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
c.connect().then(async () => {
  const q = async (label, sql) => {
    try { const r = await c.query(sql); console.log(label, JSON.stringify(r.rows)); }
    catch (e) { console.log(label, 'ERR:', e.message); }
  };
  await q('transport cols:', `SELECT column_name FROM information_schema.columns WHERE table_name='transport_drivers' ORDER BY ordinal_position`);
  await q('liveme table:', `SELECT to_regclass('public.transport_live_fixes')`);
  await q('demo user:', `SELECT u.email, r.key FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE u.email LIKE '%demo.edumid' AND u.deleted_at IS NULL LIMIT 12`);
}).then(() => c.end()).catch(e => { console.error('FATAL', e.message); process.exit(1); });
