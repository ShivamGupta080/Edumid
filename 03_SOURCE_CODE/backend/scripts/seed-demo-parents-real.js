#!/usr/bin/env node
/**
 * Create Parent demo accounts for ALL 131 students from DEMO100 school.
 * Uses ACTUAL phone numbers from students.profile JSONB (not masked data).
 *
 * Usage:
 *   DATABASE_URL=postgres://postgres@localhost:5433/edumid node scripts/seed-demo-parents-real.js
 */

const argon2 = require('argon2');
const { Client } = require('pg');

const SCHOOL_CODE = 'DEMO100';
const PASSWORD = 'EdumidDemo@123';
const ROLE_KEY = 'parent';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('SEED FAILED: DATABASE_URL env var is required.');
    process.exit(1);
  }

  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    // Find DEMO100 client
    const clientRes = await c.query("SELECT id FROM clients WHERE UPPER(school_code) = $1 AND deleted_at IS NULL", [SCHOOL_CODE]);
    if (!clientRes.rows[0]) {
      console.error(`SEED FAILED: No client found with school_code=${SCHOOL_CODE}`);
      process.exit(1);
    }
    const clientId = clientRes.rows[0].id;
    console.log(`Client: ${clientId} (${SCHOOL_CODE})`);

    // Find parent role
    const roleRes = await c.query("SELECT id FROM roles WHERE key = $1", [ROLE_KEY]);
    if (!roleRes.rows[0]) {
      console.error(`SEED FAILED: Role '${ROLE_KEY}' not found`);
      process.exit(1);
    }
    const roleId = roleRes.rows[0].id;
    console.log(`Role: ${roleId} (${ROLE_KEY})`);

    // Get all students with their real phone numbers from profile JSONB
    const studentsRes = await c.query(
      `SELECT s.id, s.admission_no, s.full_name, s.profile->>'phone' as phone
       FROM students s
       WHERE s.client_id = $1 AND s.deleted_at IS NULL
       ORDER BY s.admission_no`,
      [clientId]
    );

    console.log(`Found ${studentsRes.rows.length} students`);

    // Track unique phone numbers (siblings share phone)
    const phoneToParentUserId = new Map();
    let parentCreated = 0, parentSkipped = 0;
    let linked = 0, linkSkipped = 0;

    for (const s of studentsRes.rows) {
      const rawPhone = s.phone;
      if (!rawPhone) {
        linkSkipped++;
        console.log(`  ⚠ No phone for ${s.admission_no} (${s.full_name})`);
        continue;
      }

      // Normalize phone to +91XXXXXXXXXX format (backend expects this)
      let fullPhone = rawPhone;
      if (!fullPhone.startsWith('+91')) {
        if (fullPhone.startsWith('91') && fullPhone.length === 12) {
          fullPhone = '+' + fullPhone;
        } else if (fullPhone.length === 10) {
          fullPhone = '+91' + fullPhone;
        } else if (fullPhone.startsWith('0') && fullPhone.length === 11) {
          fullPhone = '+91' + fullPhone.slice(1);
        } else {
          fullPhone = '+' + fullPhone;
        }
      }

      // Check if parent already exists for this phone
      let parentUserId;
      if (phoneToParentUserId.has(s.phone)) {
        parentUserId = phoneToParentUserId.get(s.phone);
        parentSkipped++;
      } else {
        const email = `parent${s.admission_no}@demo.edumid`;
        const existing = await c.query("SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL", [email]);
        if (existing.rows[0]) {
          parentUserId = existing.rows[0].id;
          parentSkipped++;
        } else {
          const hash = await argon2.hash(PASSWORD, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });
          const ins = await c.query(
            `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, is_super_admin)
             VALUES ($1, $2, $3, $4, 'active', TRUE, TRUE, $5, FALSE)
             RETURNING id`,
            [email, fullPhone, hash, s.full_name, clientId]
          );
          parentUserId = ins.rows[0].id;

          // Assign parent role
          await c.query(
            'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [parentUserId, roleId]
          );
          parentCreated++;
        }
        phoneToParentUserId.set(s.phone, parentUserId);
      }

      // Link student to parent via students.parent_user_id
      await c.query(
        `UPDATE students SET parent_user_id = $1 WHERE id = $2`,
        [parentUserId, s.id]
      );
      linked++;
    }

    console.log(`\n✅ Done:`);
    console.log(`   Parents created: ${parentCreated}`);
    console.log(`   Parents skipped (existing/duplicate phone): ${parentSkipped}`);
    console.log(`   Students linked to parent: ${linked}`);
    console.log(`   Students skipped (no phone): ${linkSkipped}`);
    console.log(`   Total students: ${studentsRes.rows.length}`);
    console.log(`   Unique parent phone numbers: ${phoneToParentUserId.size}`);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});