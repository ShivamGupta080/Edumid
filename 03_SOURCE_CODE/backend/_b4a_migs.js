const { Client } = require('pg');
const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
c.connect().then(() => c.query('SELECT name FROM pgmigrations ORDER BY id')).then(r => {
  console.log(r.rows.map(x => x.name).join('\n'));
}).then(() => c.end()).catch(e => { console.error(e.message); process.exit(1); });
