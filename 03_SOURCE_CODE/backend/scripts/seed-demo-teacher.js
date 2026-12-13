#!/usr/bin/env node
/**
 * Demo Teacher login seed.
 *
 * Creates a loginable `teacher` role demo account so the Teacher console
 * (/teacher) can be browser-verified. The teacher is CLASS-SCOPED (C24):
 * they review reprint + data-correction (D6=A) requests for their own class.
 *
 * Idempotent: INSERT ... ON CONFLICT (email) DO NOTHING + role link ON CONFLICT DO NOTHING.
 *
 * Usage:
 *   node scripts/seed-demo-teacher.js [DATABASE_URL]
 *   (defaults to process.env.DATABASE_URL)
 */
const argon2 = require('argon2');
const { Client } = require('pg');

const TEACHER_ROLE_KEY = 'teacher';
const EMAIL = 'teacher@demo.edumid';
const PASSWORD = 'EdumidDemo@123';

async function main() {
  const url = process.argv[2] || process.env.DATABASE_URL;
  if (!url) {
    console.error('SEED FAILED: no DATABASE_URL (pass as arg or env)');
    process.exit(1);
  }
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    const hash = await argon2.hash(PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    const ins = await c.query(
      `INSERT INTO users
         (email, phone, password_hash, full_name, status, email_verified,
          phone_verified, owner_vendor_id, client_id, is_super_admin, whatsapp_opt_in)
       VALUES ($1, NULL, $2, $3, 'active', TRUE, TRUE, NULL, $4, FALSE, FALSE)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [EMAIL, hash, 'Teacher Demo', null],
    );

    let userId = ins.rows[0]?.id;
    if (!userId) {
      const ex = await c.query('SELECT id FROM users WHERE email = $1', [EMAIL]);
      userId = ex.rows[0].id;
      await c.query('UPDATE users SET status = $2, email_verified = TRUE WHERE id = $1', [
        userId,
        'active',
      ]);
      console.log('User already existed — ensured status/email_verified:', userId);
    } else {
      console.log('Created user:', userId);
    }

    const roleRow = await c.query('SELECT id FROM roles WHERE key = $1', [TEACHER_ROLE_KEY]);
    if (!roleRow.rows.length) throw new Error(`Role '${TEACHER_ROLE_KEY}' not found`);
    const roleId = roleRow.rows[0].id;
    await c.query(
      'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, roleId],
    );
    console.log('Role', TEACHER_ROLE_KEY, 'linked to', userId);
    console.log('LOGIN =>', EMAIL, '/', PASSWORD);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});
