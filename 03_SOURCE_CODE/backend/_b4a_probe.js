const { Client } = require('pg');
// Match .env DATABASE_URL
const url = process.env.DATABASE_URL || 'postgres://edumid:@localhost:5433/edumid';
const client = new Client({ connectionString: url });
(async () => {
  await client.connect();
  const q = async (label, sql) => {
    try { const r = await client.query(sql); console.log(label, JSON.stringify(r.rows)); }
    catch (e) { console.log(label, 'ERR:', e.message); }
  };
  await q('notices cols:', `SELECT column_name FROM information_schema.columns WHERE table_name='notices' ORDER BY ordinal_position`);
  await q('parent_verifications:', `SELECT to_regclass('public.parent_verifications')`);
  await q('push_subscriptions:', `SELECT to_regclass('public.push_subscriptions')`);
  await q('pgmigrations tail:', `SELECT * FROM pgmigrations ORDER BY id DESC LIMIT 6`);
  await q('dbname:', `SELECT current_database()`);
  await client.end();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
