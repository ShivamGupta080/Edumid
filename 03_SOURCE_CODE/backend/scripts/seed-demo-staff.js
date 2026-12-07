#!/usr/bin/env node
/**
 * Demo Staff login seed.
 *
 * Creates a loginable `staff` role demo account so the consolidated Staff
 * role-switcher console (/staff) can be browser-verified. The `staff` role is a
 * functional vendor-staff role created by a Main Vendor (PRS §14.13) — the
 * /staff console is NOT a single role, it is one login with a 'View as'
 * switcher across the designer / accountant / data-clerk / operator personas
 * (C73: every persona sees only its own screens).
 *
 * Idempotent: INSERT ... ON CONFLICT (email) DO NOTHING + role link ON CONFLICT DO NOTHING.
 *
 * Usage:
 *   node scripts/seed-demo-staff.js [DATABASE_URL]
 *   (defaults to process.env.DATABASE_URL)
 */
const argon2 = require('argon2');
const { Client } = require('pg');

// Preferred staff role key, with fallbacks (the exact key is DB-specific).
const STAFF_ROLE_KEYS = ['staff', 'school_staff', 'vendor_staff'];
const EMAIL = 'staff@demo.edumid';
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
       VALUES ($1, NULL, $2, $3, 'active', TRUE, TRUE, NULL, NULL, FALSE, FALSE)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [EMAIL, hash, 'Staff Demo'],
    );

    let userId = ins.rows[0]?.id;
    if (!userId) {
      // Already exists — ensure status + verification are correct.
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

    // Resolve the staff role id. Try preferred keys in order.
    let roleKey = null;
    let roleId = null;
    for (const key of STAFF_ROLE_KEYS) {
      const r = await c.query('SELECT id FROM roles WHERE key = $1', [key]);
      if (r.rows.length) {
        roleKey = key;
        roleId = r.rows[0].id;
        break;
      }
    }
    if (!roleId) {
      const all = await c.query('SELECT key FROM roles ORDER BY key');
      throw new Error(
        `No staff-ish role found (tried ${STAFF_ROLE_KEYS.join(', ')}). Available keys: ` +
          all.rows.map((r) => r.key).join(', '),
      );
    }

    await c.query(
      'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, roleId],
    );
    console.log('Role', roleKey, 'linked to', userId);
    console.log('LOGIN =>', EMAIL, '/', PASSWORD);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});
