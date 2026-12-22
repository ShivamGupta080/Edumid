const {Client} = require('pg');
(async () => {
  const url = process.env.DATABASE_URL || 'postgres://edumid:@localhost:5433/edumid';
  const c = new Client({ connectionString: url });
  await c.connect();
  
  // Check if pgmigrations table exists
  const tbl = await c.query("SELECT to_regclass('pgmigrations')");
  if (tbl.rows[0].to_regclass === null) {
    console.log('pgmigrations table does not exist yet');
  } else {
    const mig = await c.query("SELECT name FROM pgmigrations WHERE name LIKE '0074%' ORDER BY name");
    console.log('0074 already applied:', mig.rows.length > 0);
  }
  
  // Apply migration 0074
  await c.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_user_id UUID REFERENCES users(id)`);
  await c.query(`CREATE INDEX IF NOT EXISTS idx_students_parent_user ON students(parent_user_id) WHERE parent_user_id IS NOT NULL`);
  console.log('Migration 0074 applied: parent_user_id column added');
  
  // Record in pgmigrations if table exists
  const tbl2 = await c.query("SELECT to_regclass('pgmigrations')");
  if (tbl2.rows[0].to_regclass !== null) {
    await c.query(`INSERT INTO pgmigrations (name, run_on) VALUES ('0074_student_parent_user.sql', NOW()) ON CONFLICT DO NOTHING`);
    console.log('Recorded in pgmigrations');
  }
  
  await c.end();
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
