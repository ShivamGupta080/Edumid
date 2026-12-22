const {Client} = require('pg');
(async () => {
  const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
  await c.connect();
  
  // Create card_events table
  await c.query(`
    CREATE TABLE IF NOT EXISTS card_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      student_id UUID NOT NULL,
      client_id UUID NOT NULL,
      stage VARCHAR(32) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'done',
      actor_id UUID,
      note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  console.log('card_events table created');
  
  await c.query(`CREATE INDEX IF NOT EXISTS idx_card_events_student ON card_events(student_id, created_at DESC)`);
  await c.query(`CREATE INDEX IF NOT EXISTS idx_card_events_client ON card_events(client_id, created_at DESC)`);
  console.log('card_events indexes created');
  
  // students columns
  await c.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_locked_at TIMESTAMPTZ`);
  await c.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_locked_by UUID REFERENCES users(id)`);
  await c.query(`CREATE INDEX IF NOT EXISTS idx_students_locked ON students (client_id) WHERE profile_locked_at IS NOT NULL`);
  console.log('students lock columns added');
  
  await c.end();
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
