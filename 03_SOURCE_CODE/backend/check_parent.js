const {Client} = require('pg');
(async () => {
  const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
  await c.connect();
  
  // Check columns in users table
  const cols = await c.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'users' ORDER BY ordinal_position");
  console.log('Users columns:', cols.rows.map(r => r.column_name).join(', '));
  
  // Check if parent user exists
  const users = await c.query("SELECT * FROM users WHERE email = 'parent@demo.edumid'");
  console.log('Users found:', users.rows.length);
  if (users.rows.length > 0) {
    const u = users.rows[0];
    console.log('User id:', u.id);
    console.log('User email:', u.email);
    console.log('User phone:', u.phone);
    console.log('User status:', u.status);
    console.log('User password_hash exists:', !!u.password_hash);
  }
  
  // Check user_roles table columns
  const roleCols = await c.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'user_roles' ORDER BY ordinal_position");
  console.log('user_roles columns:', roleCols.rows.map(r => r.column_name).join(', '));
  
  // Check user_roles for parent
  const roles = await c.query("SELECT * FROM user_roles WHERE user_id = $1", [users.rows[0]?.id]);
  console.log('Roles found:', roles.rows.length);
  roles.rows.forEach(r => console.log('  Role:', JSON.stringify(r)));
  
  // Check students with parent link
  const students = await c.query("SELECT id, name, parent_user_id FROM students WHERE parent_user_id IS NOT NULL LIMIT 5");
  console.log('Students with parent link:', students.rows.length);
  students.rows.forEach(s => console.log('  ', s.id, s.name, s.parent_user_id));
  
  await c.end();
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
