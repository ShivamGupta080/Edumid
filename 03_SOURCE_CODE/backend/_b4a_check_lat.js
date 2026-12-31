const { Client } = require('pg');
const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
c.connect().then(async () => {
  const q = async (label, sql) => {
    try { const r = await c.query(sql); console.log(label, JSON.stringify(r.rows)); }
    catch (e) { console.log(label, 'ERR:', e.message); }
  };
  await q('clients has lat:', `SELECT column_name FROM information_schema.columns WHERE table_name='clients' AND column_name IN ('lat','lng')`);
  await q('route_stops:', `SELECT to_regclass('public.route_stops')`);
  await q('trip_locations:', `SELECT to_regclass('public.trip_locations')`);
}).then(() => c.end()).catch(e => { console.error('FATAL', e.message); process.exit(1); });
