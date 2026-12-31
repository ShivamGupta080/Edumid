const { Client } = require('pg');
const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
c.connect().then(async () => {
  const pr = await c.query(`SELECT u.email, r.key FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE r.key IN ('school_admin','super_principal','super_admin','vice_principal','school_coordinator') LIMIT 12`);
  console.log(JSON.stringify(pr.rows, null, 1));
}).then(() => c.end()).catch(e => { console.error('FATAL', e.message); process.exit(1); });
