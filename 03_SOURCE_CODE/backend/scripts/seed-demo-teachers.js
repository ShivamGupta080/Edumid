#!/usr/bin/env node
/**
 * Create Teacher demo accounts for DEMO100 school.
 *
 * Each teacher gets:
 *   - email: teacher{admNo}@demo.edumid
 *   - phone: unique mobile
 *   - password: EdumidDemo@123
 *   - role: teacher
 *
 * Usage:
 *   DATABASE_URL=postgres://postgres@localhost:5433/edumid node scripts/seed-demo-teachers.js
 */

const argon2 = require('argon2');
const { Client } = require('pg');

const SCHOOL_CODE = 'DEMO100';
const PASSWORD = 'EdumidDemo@123';
const ROLE_KEY = 'teacher';

// Teacher accounts for DEMO100 school
const TEACHERS = [
  { name: 'Mr. Rajesh Kumar', phone: '9876543231', subject: 'Mathematics' },
  { name: 'Mrs. Priya Sharma', phone: '9876543232', subject: 'Science' },
  { name: 'Mr. Amit Singh', phone: '9876543233', subject: 'English' },
  { name: 'Mrs. Sunita Devi', phone: '9876543234', subject: 'Hindi' },
  { name: 'Mr. Vijay Pal', phone: '9876543235', subject: 'Social Studies' },
];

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

    // Find teacher role
    const roleRes = await c.query("SELECT id FROM roles WHERE key = $1", [ROLE_KEY]);
    if (!roleRes.rows[0]) {
      console.error(`SEED FAILED: Role '${ROLE_KEY}' not found`);
      process.exit(1);
    }
    const roleId = roleRes.rows[0].id;
    console.log(`Role: ${roleId} (${ROLE_KEY})`);

    let created = 0, skipped = 0;

    for (const t of TEACHERS) {
      const email = `teacher${t.phone.slice(-4)}@demo.edumid`;
      const hash = await argon2.hash(PASSWORD, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });

      // Check if teacher already exists
      const existing = await c.query("SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL", [email]);
      if (existing.rows[0]) {
        console.log(`  Skipped (exists): ${email} (${t.name})`);
        skipped++;
        continue;
      }

      // Create teacher user
      const ins = await c.query(
        `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, is_super_admin)
         VALUES ($1, $2, $3, $4, 'active', TRUE, TRUE, $5, FALSE)
         RETURNING id`,
        [email, '+91' + t.phone, hash, t.name, clientId]
      );

      if (ins.rows[0]) {
        const teacherUserId = ins.rows[0].id;

        // Assign teacher role
        await c.query(
          'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [teacherUserId, roleId]
        );

        created++;
        console.log(`  Created: ${email} (${t.name}, ${t.subject}) → phone +91${t.phone}`);
      }
    }

    console.log(`\nDone: ${created} created, ${skipped} skipped, ${TEACHERS.length} total`);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});