const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const c = new Client({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
const MIG_DIR = 'D:/_edumid_main_all/04_DATABASE/migrations';
const APPLY = [
  '0061_notices_targeting.sql',
  '0062_notice_attachments.sql',
  '0063_notice_push_voice.sql',
  '0080_push_subscriptions.sql',
  '0081_transport_live_reads.sql',
];
(async () => {
  await c.connect();
  for (const f of APPLY) {
    const sql = fs.readFileSync(path.join(MIG_DIR, f), 'utf8');
    try {
      await c.query('BEGIN');
      await c.query(sql);
      const exists = await c.query('SELECT 1 FROM pgmigrations WHERE name=$1', [f]);
      if (exists.rowCount === 0) {
        await c.query('INSERT INTO pgmigrations (name, run_on) VALUES ($1, now())', [f]);
      }
      await c.query('COMMIT');
      console.log('APPLIED:', f);
    } catch (e) {
      await c.query('ROLLBACK');
      console.log('FAILED:', f, '->', e.message);
    }
  }
  await c.end();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
