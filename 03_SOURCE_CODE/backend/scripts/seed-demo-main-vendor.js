#!/usr/bin/env node
/**
 * O1 — Demo Main Vendor (mID1008) login seed.
 *
 * Creates a loginable Main Vendor demo account so the school-signup
 * approve/reject flow can be exercised in the demo UI. The Main Vendor
 * mID1008 (is_default=true) is the default school-signup routing target,
 * so this user sees the vendor queue.
 *
 * Idempotent: INSERT ... ON CONFLICT (email) DO NOTHING.
 *
 * Usage:
 *   node scripts/seed-demo-main-vendor.js [DATABASE_URL]
 *   (defaults to process.env.DATABASE_URL or the local dev URL)
 */
const argon2 = require('argon2');
const { Client } = require('pg');

const MAIN_VENDOR_ID = '3cc09f11-cd2a-446f-8f7b-1df069f54ed0'; // mID1008
const VENDOR_ADMIN_ROLE_KEY = 'vendor_admin';
const EMAIL = 'mainvendor@demo.edumid';
const PASSWORD = 'EdumidDemo@123';

async function main() {
  const url =
    process.argv[2] ||
    process.env.DATABASE_URL ||
    'postgres://edumid:edumid@localhost:5433/edumid';
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    // Upsert the Main Vendor mID1008 (is_default=true, main_vendor). Live Neon
    // historically lacked a default Main Vendor (only DEMOV1 sub_vendor), which
    // broke the school-signup no-code → default routing. Ensure it exists.
    const v = await c.query(
      `INSERT INTO vendors (id, vendor_code, name, kind, is_default, status, can_print_self)
       VALUES ($1, 'mID1008', 'EdumID Main Vendor', 'main_vendor', TRUE, 'active', TRUE)
       ON CONFLICT (id) DO UPDATE
         SET kind = 'main_vendor', is_default = TRUE, status = 'active', deleted_at = NULL
       RETURNING id, vendor_code, kind`,
      [MAIN_VENDOR_ID],
    );
    console.log('Main Vendor ensured:', v.rows[0].vendor_code, v.rows[0].kind, v.rows[0].id);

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
       VALUES ($1, NULL, $2, $3, 'active', TRUE, TRUE, $4, NULL, FALSE, FALSE)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [EMAIL, hash, 'Main Vendor Demo', MAIN_VENDOR_ID],
    );

    let userId = ins.rows[0]?.id;
    if (!userId) {
      // Already exists — ensure the role link + ownership are correct.
      const ex = await c.query('SELECT id, owner_vendor_id FROM users WHERE email = $1', [EMAIL]);
      userId = ex.rows[0].id;
      await c.query('UPDATE users SET owner_vendor_id = $2, status = $3, email_verified = TRUE WHERE id = $1', [
        userId,
        MAIN_VENDOR_ID,
        'active',
      ]);
      console.log('User already existed — ensured owner_vendor_id/status:', userId);
    } else {
      console.log('Created user:', userId);
    }

    // Link vendor_admin role (idempotent). Role id is DB-specific — look up by key.
    const roleRow = await c.query('SELECT id FROM roles WHERE key = $1', [VENDOR_ADMIN_ROLE_KEY]);
    if (!roleRow.rows.length) throw new Error(`Role '${VENDOR_ADMIN_ROLE_KEY}' not found`);
    const roleId = roleRow.rows[0].id;
    await c.query(
      'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, roleId],
    );
    console.log('Role', VENDOR_ADMIN_ROLE_KEY, 'linked to', userId);
    console.log('LOGIN =>', EMAIL, '/', PASSWORD);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});
