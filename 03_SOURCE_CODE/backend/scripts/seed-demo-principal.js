#!/usr/bin/env node
/**
 * Demo School Principal (school_admin) login seed for DEMO100.
 *
 * DEMO100 (Munni Devi Adarsh Public School) had 0 school_admin accounts, so the
 * Principal app had no demo login. This creates one, idempotently.
 *
 * Usage: node scripts/seed-demo-principal.js [DATABASE_URL]
 * Revert SQL (printed at the end of a successful run).
 */
const argon2 = require('argon2');
try { require('dotenv').config(); } catch (e) { /* dotenv optional */ }
const { Client } = require('pg');

const EMAIL = 'principal@demo.edumid';
const PASSWORD = 'EdumidDemo@123';
const SCHOOL_CODE = 'DEMO100';
const ROLE_KEY = 'school_admin';
const FULL_NAME = 'School Principal';

async function main() {
  const url = process.argv[2] || process.env.DATABASE_URL;
  if (!url) {
    console.error('SEED FAILED: no DATABASE_URL (pass as arg or env)');
    process.exit(1);
  }
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    const client = await c.query('SELECT id, name FROM clients WHERE school_code = $1', [SCHOOL_CODE]);
    if (!client.rows.length) throw new Error('school ' + SCHOOL_CODE + ' not found');
    const clientId = client.rows[0].id;

    const role = await c.query('SELECT id FROM roles WHERE key = $1', [ROLE_KEY]);
    if (!role.rows.length) throw new Error('role ' + ROLE_KEY + ' not found');
    const roleId = role.rows[0].id;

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
      [EMAIL, hash, FULL_NAME, clientId],
    );

    let userId = ins.rows[0] && ins.rows[0].id;
    if (userId) {
      console.log('Created user:', userId);
    } else {
      const ex = await c.query('SELECT id FROM users WHERE email = $1', [EMAIL]);
      userId = ex.rows[0].id;
      await c.query(
        `UPDATE users SET status = 'active', email_verified = TRUE, client_id = $2, deleted_at = NULL WHERE id = $1`,
        [userId, clientId],
      );
      console.log('User already existed — ensured status/client:', userId);
    }

    await c.query(
      'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, roleId],
    );
    console.log('Role', ROLE_KEY, 'linked to', userId);
    console.log('School:', client.rows[0].name, '(' + SCHOOL_CODE + ')', clientId);
    console.log('LOGIN =>', EMAIL, '/', PASSWORD, '/ school code', SCHOOL_CODE);
    console.log('REVERT SQL =>');
    console.log('  DELETE FROM user_roles WHERE user_id = \'' + userId + '\' AND role_id = \'' + roleId + '\';');
    console.log('  DELETE FROM users WHERE id = \'' + userId + '\' AND email = \'' + EMAIL + '\';');
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});
