#!/usr/bin/env node
/**
 * Create Parent demo accounts for DEMO100 school and link them to their wards.
 *
 * Each parent gets:
 *   - email: parent{admNo}@demo.edumid
 *   - phone: unique mobile
 *   - password: EdumidDemo@123
 *   - role: parent
 *   - Linked to student via students.parent_user_id (students.id = users.id convention)
 *
 * Usage:
 *   DATABASE_URL=postgres://postgres@localhost:5433/edumid node scripts/seed-demo-parents.js
 */

const argon2 = require('argon2');
const { Client } = require('pg');

const SCHOOL_CODE = 'DEMO100';
const PASSWORD = 'EdumidDemo@123';
const ROLE_KEY = 'parent';

// Parent accounts: admNo of child, parent name, phone
const PARENTS = [
  { admNo: '583', name: 'Mr. Shiv Kumar', phone: '9876543211', relation: 'Father' },
  { admNo: '685', name: 'Mr. Dashrath Pal', phone: '9876543212', relation: 'Father' },
  { admNo: '696', name: 'Mr. Avnish Shakya', phone: '9876543213', relation: 'Father' },
  { admNo: '697', name: 'Mr. Atul Singh Chauhan', phone: '9876543214', relation: 'Father' },
  { admNo: '700', name: 'Mr. Anand Shukla', phone: '9876543215', relation: 'Father' },
  { admNo: '721', name: 'Mr. Mukesh Chandra', phone: '9876543216', relation: 'Father' },
  { admNo: '724', name: 'Mr. Akhilesh Tiwari', phone: '9876543217', relation: 'Father' },
  { admNo: '739', name: 'Mr. Dhananjay Shukla', phone: '9876543218', relation: 'Father' },
  { admNo: '746', name: 'Mr. Ravendra Singh Chauhan', phone: '9876543219', relation: 'Father' },
  { admNo: '764', name: 'Mr. Niraj Pratap Singh', phone: '9876543220', relation: 'Father' },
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

    // Find parent role
    const roleRes = await c.query("SELECT id FROM roles WHERE key = $1", [ROLE_KEY]);
    if (!roleRes.rows[0]) {
      console.error(`SEED FAILED: Role '${ROLE_KEY}' not found`);
      process.exit(1);
    }
    const roleId = roleRes.rows[0].id;
    console.log(`Role: ${roleId} (${ROLE_KEY})`);

    let created = 0, skipped = 0, linked = 0;

    for (const p of PARENTS) {
      const email = `parent${p.admNo}@demo.edumid`;
      const hash = await argon2.hash(PASSWORD, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });

      // Check if parent already exists
      const existing = await c.query("SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL", [email]);
      if (existing.rows[0]) {
        console.log(`  Skipped (exists): ${email} (${p.name})`);
        skipped++;
        continue;
      }

      // Create parent user
      const ins = await c.query(
        `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, is_super_admin)
         VALUES ($1, $2, $3, $4, 'active', TRUE, TRUE, $5, FALSE)
         RETURNING id`,
        [email, p.phone, hash, p.name, clientId]
      );

      if (ins.rows[0]) {
        const parentUserId = ins.rows[0].id;

        // Assign parent role
        await c.query(
          'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [parentUserId, roleId]
        );

        // Link parent to student via students.parent_user_id = parent user id
        // Students table: id = users.id convention, so we link by student's users.id
        const studentRes = await c.query(
          `SELECT s.id, s.user_id FROM students s
           WHERE s.admission_no = $1 AND s.client_id = $2 AND s.deleted_at IS NULL`,
          [p.admNo, clientId]
        );

        if (studentRes.rows[0]) {
          const studentId = studentRes.rows[0].id;
          await c.query(
            `UPDATE students SET parent_user_id = $1 WHERE id = $2`,
            [parentUserId, studentId]
          );
          linked++;
          console.log(`  Created: ${email} (${p.name}) → linked to ${p.admNo} (${studentId})`);
        } else {
          console.log(`  Created: ${email} (${p.name}) → NO student found for admNo ${p.admNo}`);
        }
        created++;
      }
    }

    console.log(`\nDone: ${created} created, ${skipped} skipped, ${linked} linked to wards`);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});