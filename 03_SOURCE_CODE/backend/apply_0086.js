const fs = require('fs');
const { Client } = require('pg');

(async () => {
  const url = process.env.DATABASE_URL || 'postgres://edumid:@localhost:5433/edumid';
  const sqlPath = process.argv[2] || 'D:/_edumid_main_all/03_SOURCE_CODE/backend/migrations_chain/0086_teacher_seed_real_data.sql';
  const migName = '0086_teacher_seed_real_data.sql';
  const c = new Client({ connectionString: url });
  await c.connect();
  const sql = fs.readFileSync(sqlPath, 'utf8');
  // Check if already applied
  const applied = await c.query('SELECT 1 FROM pgmigrations WHERE name = $1', [migName]);
  if (applied.rows.length > 0) {
    console.log('ALREADY APPLIED:', migName);
  } else {
    await c.query(sql);
    await c.query('INSERT INTO pgmigrations (name, run_on) VALUES ($1, now()) ON CONFLICT DO NOTHING', [migName]);
    console.log('APPLIED:', migName);
  }
  // Verify tables + counts
  const chk = async (t) => {
    try {
      const r = await c.query(`SELECT count(*)::int AS n FROM ${t}`);
      console.log(`  ${t}: ${r.rows[0].n}`);
    } catch (e) { console.log(`  ${t}: ERROR ${e.message.split('\n')[0]}`); }
  };
  console.log('=== VERIFY ===');
  await chk('products');
  await chk('social_cards');
  await chk('reprint_requests');
  await chk('proofs');
  await chk('notifications');
  await chk('correction_requests');
  await c.end();
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
