const {Client} = require('pg');
(async () => {
  const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
  await c.connect();
  
  // Apply migration 0069 - sessions.persistent column
  await c.query(`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS persistent BOOLEAN NOT NULL DEFAULT FALSE`);
  console.log('Migration 0069 applied: sessions.persistent column added');
  
  // Record in pgmigrations if table exists
  const tbl = await c.query("SELECT to_regclass('pgmigrations')");
  if (tbl.rows[0].to_regclass !== null) {
    await c.query(`INSERT INTO pgmigrations (name, run_on) VALUES ('0069_bw3_card_events_lock_parentlink_designer.sql', NOW()) ON CONFLICT DO NOTHING`);
    console.log('Recorded in pgmigrations');
  }
  
  await c.end();
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
