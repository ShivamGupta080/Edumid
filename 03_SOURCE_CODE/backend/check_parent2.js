const {Client} = require('pg');
const argon2 = require('argon2');
(async () => {
  const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
  await c.connect();
  
  // Check what role_id maps to
  const roles = await c.query("SELECT * FROM roles WHERE id = $1", ['f9735293-d6e8-42c0-9a44-3d627a520c55']);
  console.log('Role for user:', roles.rows.length > 0 ? roles.rows[0] : 'NOT FOUND');
  
  // Check all roles
  const allRoles = await c.query("SELECT id, key, name FROM roles ORDER BY key");
  console.log('All roles:');
  allRoles.rows.forEach(r => console.log('  ', r.key, '->', r.name, '(', r.id, ')'));
  
  // Verify password hash
  const users = await c.query("SELECT password_hash FROM users WHERE email = 'parent@demo.edumid'");
  if (users.rows.length > 0) {
    const hash = users.rows[0].password_hash;
    try {
      const match = await argon2.verify(hash, 'EdumDemo@123');
      console.log('Password "EdumDemo@123" matches:', match);
    } catch (e) {
      console.log('Password verify error:', e.message);
    }
    try {
      const match2 = await argon2.verify(hash, 'EdumidDemo@123');
      console.log('Password "EdumidDemo@123" matches:', match2);
    } catch (e) {
      console.log('Password verify error2:', e.message);
    }
  }
  
  await c.end();
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
