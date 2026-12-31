const { Client } = require('pg');
const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
c.connect().then(async () => {
  const r = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_name='settings' ORDER BY ordinal_position`);
  console.log('settings cols:', JSON.stringify(r.rows));
}).then(() => c.end()).catch(e => { console.error('FATAL', e.message); process.exit(1); });
