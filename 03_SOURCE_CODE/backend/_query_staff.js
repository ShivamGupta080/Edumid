const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgres://edumid:@localhost:5433/edumid' });
(async () => {
  try {
    const cols = await pool.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name='notices' ORDER BY ordinal_position;");
    console.log('NOTICES COLUMNS:', cols.rows.map((x) => x.column_name).join(', '));
    const cnt = await pool.query("SELECT count(*) FROM notices;");
    console.log('NOTICES COUNT:', cnt.rows[0].count);
  } catch (e) {
    console.error('ERR', e.message);
  } finally {
    await pool.end();
  }
})();
