#!/usr/bin/env node
/**
 * SV — Demo Sub-Vendor seed (owner-approved bounded demo write).
 *
 * Creates ONE demo Sub Vendor so the sub-vendor web console
 * (03_SOURCE_CODE/web/src/app/sub-vendor/) can be driven by a real
 * vendor-scoped token, and links it to the existing demo school (DEMO100)
 * as the *servicing* vendor (C53) — the least invasive reversible link.
 *
 * What it writes (idempotent):
 *   1. vendors  : SV1001 / kind='sub_vendor' / parent_vendor_id = mID1008
 *   2. users    : subvendor@demo.edumid (vendor_admin, client_id NULL)
 *   3. user_roles: vendor_admin link for that user
 *   4. clients  : DEMO100.servicing_vendor_id = SV1001 (only if currently NULL)
 *
 * It does NOT touch students, other demo users, ownership, or any other row.
 *
 * REVERT (safe, exact):
 *   UPDATE clients SET servicing_vendor_id = NULL
 *    WHERE school_code = 'DEMO100' AND servicing_vendor_id = 'a1b2c3d4-0001-4000-8000-000000000001';
 *   DELETE FROM user_roles WHERE user_id =
 *     (SELECT id FROM users WHERE email = 'subvendor@demo.edumid');
 *   DELETE FROM users  WHERE email = 'subvendor@demo.edumid';
 *   DELETE FROM vendors WHERE id = 'a1b2c3d4-0001-4000-8000-000000000001';
 *
 * Usage:
 *   node scripts/seed-demo-sub-vendor.js [DATABASE_URL]
 */
const argon2 = require('argon2');
const { Client } = require('pg');

const SUB_VENDOR_ID = 'a1b2c3d4-0001-4000-8000-000000000001';
const VENDOR_CODE = 'SV1001';
const VENDOR_NAME = 'EdumID Demo Sub Vendor';
const MAIN_VENDOR_ID = '3cc09f11-cd2a-446f-8f7b-1df069f54ed0'; // mID1008
const ROLE_KEY = 'vendor_admin';
const EMAIL = 'subvendor@demo.edumid';
const PASSWORD = 'EdumidDemo@123';
const DEMO_SCHOOL_CODE = 'DEMO100';

async function main() {
  const url =
    process.argv[2] || process.env.DATABASE_URL || 'postgres://edumid:edumid@localhost:5433/edumid';
  const c = new Client({ connectionString: url, ssl: /neon\.tech|railway/i.test(url) ? { rejectUnauthorized: false } : undefined });
  await c.connect();
  try {
    // 1) Vendor row (Sub Vendor under the demo Main Vendor).
    const v = await c.query(
      `INSERT INTO vendors (id, vendor_code, name, kind, parent_vendor_id, is_default, status, can_print_self)
       VALUES ($1, $2, $3, 'sub_vendor', $4, FALSE, 'active', TRUE)
       ON CONFLICT (id) DO UPDATE
         SET vendor_code = EXCLUDED.vendor_code,
             kind = 'sub_vendor',
             parent_vendor_id = EXCLUDED.parent_vendor_id,
             status = 'active',
             deleted_at = NULL
       RETURNING id, vendor_code, kind, parent_vendor_id`,
      [SUB_VENDOR_ID, VENDOR_CODE, VENDOR_NAME, MAIN_VENDOR_ID],
    );
    console.log('Sub Vendor ensured:', v.rows[0].vendor_code, v.rows[0].kind, 'parent=' + v.rows[0].parent_vendor_id);

    // 2) Login user (vendor scope = owner_vendor_id; client_id NULL = vendor-side).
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
      [EMAIL, hash, 'Sub Vendor Demo', SUB_VENDOR_ID],
    );
    let userId = ins.rows[0]?.id;
    if (!userId) {
      const ex = await c.query('SELECT id FROM users WHERE email = $1', [EMAIL]);
      userId = ex.rows[0].id;
      await c.query(
        `UPDATE users SET owner_vendor_id = $2, client_id = NULL, status = 'active',
                email_verified = TRUE, password_hash = $3, deleted_at = NULL
          WHERE id = $1`,
        [userId, SUB_VENDOR_ID, hash],
      );
      console.log('User already existed — re-asserted vendor scope + password:', userId);
    } else {
      console.log('Created user:', userId);
    }

    // 3) Role link (idempotent).
    const roleRow = await c.query('SELECT id FROM roles WHERE key = $1', [ROLE_KEY]);
    if (!roleRow.rows.length) throw new Error(`Role '${ROLE_KEY}' not found`);
    await c.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
      userId,
      roleRow.rows[0].id,
    ]);
    console.log('Role', ROLE_KEY, 'linked to', userId);

    // 4) C53 servicing link on the demo school — ONLY when still NULL.
    const before = await c.query(
      `SELECT id, school_code, owner_vendor_id, servicing_vendor_id FROM clients
        WHERE school_code = $1 AND deleted_at IS NULL`,
      [DEMO_SCHOOL_CODE],
    );
    if (!before.rows.length) throw new Error(`Client ${DEMO_SCHOOL_CODE} not found`);
    const cl = before.rows[0];
    console.log('Client before:', cl.school_code, 'owner=' + cl.owner_vendor_id, 'servicing=' + (cl.servicing_vendor_id ?? 'NULL'));
    if (cl.servicing_vendor_id === null) {
      await c.query(
        `UPDATE clients SET servicing_vendor_id = $1, updated_at = now()
          WHERE id = $2 AND servicing_vendor_id IS NULL`,
        [SUB_VENDOR_ID, cl.id],
      );
      console.log('Linked as servicing vendor on', cl.school_code);
    } else if (cl.servicing_vendor_id !== SUB_VENDOR_ID) {
      console.log('WARNING: servicing_vendor_id already set to another vendor — NOT overwritten:', cl.servicing_vendor_id);
    } else {
      console.log('Servicing link already present (idempotent no-op).');
    }

    console.log('LOGIN =>', EMAIL, '/', PASSWORD);
    console.log('REVERT SQL is documented in this file header.');
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});
