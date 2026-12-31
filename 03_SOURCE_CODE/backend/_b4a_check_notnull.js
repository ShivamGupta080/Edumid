const { Client } = require('pg');
const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
c.connect().then(async () => {
  const r = await c.query(`SELECT column_name, is_nullable, column_default FROM information_schema.columns WHERE table_name='settings' ORDER BY ordinal_position`);
  console.log(JSON.stringify(r.rows, null, 0));
}).then(() => c.end()).catch(e => { console.error('FATAL', e.message); process.exit(1); });
