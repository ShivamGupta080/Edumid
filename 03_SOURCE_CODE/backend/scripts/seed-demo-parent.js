#!/usr/bin/env node
/**
 * Demo PARENT seed — the parent app's ward link for DEMO100.
 *
 * WHY THIS EXISTS
 * The `parent` role and the `/parent/*` API already exist, and
 * `parent@demo.edumid` already has a login. But no ward was linked to it: the
 * only parent↔child link used to be
 *
 *     students.custom_fields->>'parent_phone' = users.phone
 *
 * which cannot work for the demo school, because each demo student's OWN login
 * account already holds the registered parent mobile (`users.phone` is UNIQUE
 * and D-021 provisioning puts the parent's number on the student account as the
 * alternate password). Every parent screen therefore came back empty and a
 * parent could not open their child's ID card.
 *
 * This script writes the school-managed link `students.parent_user_id`
 * (migration 0074) — accepted by GET /parent/wards, /parent/attendance,
 * /parent/id-card-status and the ward branch of GET /student/id-card?student_id=
 * — plus a small amount of real demo data so the student/parent apps are not
 * empty shells.
 *
 * WHAT IT WRITES (all idempotent — safe to re-run)
 *   1. users row `parent@demo.edumid` (role `parent`, client DEMO100):
 *      password = EdumidDemo@123, status active, email+phone verified. The
 *      phone is set only when no other account holds it (the child's account
 *      usually does); otherwise the parent signs in with the email.
 *   2. user_roles link (role `parent`).
 *   3. students.parent_user_id on the demo child (DEMOADM001 Aarav Sharma) —
 *      the ward link the whole parent API resolves through.
 *   4. A live parent-profile share link (POST /school/students/:id/parent-link)
 *      when the backend is reachable — public read at
 *      GET /public/parent-profile/:token. Skipped with a warning otherwise.
 *   5. Demo notices (1 full-school + 1 class-scoped to the child's class) and
 *      5 daily attendance marks for the child.
 *
 * USAGE
 *   node scripts/seed-demo-parent.js [DATABASE_URL]
 *   BASE_URL=http://127.0.0.1:3120/api/v1 node scripts/seed-demo-parent.js
 *   SKIP_LINK=1 node scripts/seed-demo-parent.js      # no share-link mint
 *   SKIP_DEMO_DATA=1 node scripts/seed-demo-parent.js # link only, no notices/attendance
 *
 * Defaults: DATABASE_URL from env, school code DEMO100.
 */
const argon2 = require('argon2');
const { Client } = require('pg');

const SCHOOL_CODE = process.env.SEED_SCHOOL_CODE || 'DEMO100';
const CHILD_ADMISSION = process.env.SEED_CHILD_ADMISSION || 'DEMOADM001';
const PARENT_EMAIL = 'parent@demo.edumid';
const PASSWORD = 'EdumidDemo@123';
const BASE_URL = (process.env.BASE_URL || 'http://127.0.0.1:3120/api/v1').replace(/\/$/, '');

/** '9876500001' | '+91 98765 00001' -> '+919876500001' (the stored form). */
function normalizeMobile(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '');
  if (d.startsWith('0091')) d = d.slice(4);
  else if (d.startsWith('91') && d.length === 12) d = d.slice(2);
  else if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  if (d.length !== 10 || !/^[6-9]/.test(d)) return null;
  return '+91' + d;
}

const log = (...a) => console.log(...a);

async function main() {
  const url = process.argv[2] || process.env.DATABASE_URL;
  if (!url) {
    console.error('SEED FAILED: no DATABASE_URL (pass as arg or set env)');
    process.exit(1);
  }
  const db = new Client({ connectionString: url });
  await db.connect();

  try {
    // ── 0. tenant + child ───────────────────────────────────────────────────
    const clientRow = (await db.query(
      `SELECT id, name FROM clients WHERE school_code = $1 LIMIT 1`, [SCHOOL_CODE],
    )).rows[0];
    if (!clientRow) throw new Error(`client with school_code=${SCHOOL_CODE} not found`);
    const clientId = clientRow.id;
    log(`client: ${clientRow.name} (${clientId})`);

    const child = (await db.query(
      `SELECT id, full_name, class_id, profile, custom_fields
         FROM students
        WHERE client_id = $1 AND admission_no = $2 AND deleted_at IS NULL`,
      [clientId, CHILD_ADMISSION],
    )).rows[0];
    if (!child) throw new Error(`student ${CHILD_ADMISSION} not found in ${SCHOOL_CODE}`);
    log(`child:  ${child.full_name} (${child.id})`);

    const profile = child.profile || {};
    const registeredMobile =
      normalizeMobile(profile.parentMobile) ||
      normalizeMobile(profile.guardianPhone) ||
      normalizeMobile(process.env.SEED_PARENT_PHONE);
    if (!registeredMobile) {
      throw new Error(
        `no valid parent mobile on ${CHILD_ADMISSION} (profile.parentMobile=${profile.parentMobile}). ` +
        'Set SEED_PARENT_PHONE=9XXXXXXXXX to supply one.',
      );
    }
    log(`phone:  ${registeredMobile}  (child's registered parent mobile)`);

    // `users.phone` is UNIQUE and the D-021 student provisioning already put
    // the parent's mobile on the CHILD's own login account (it doubles as the
    // student's alternate password). The demo parent therefore keeps
    // `phone = NULL` and signs in with the email; the ward link is the
    // school-managed `students.parent_user_id` (migration 0074). Only set a
    // phone when no other account already holds it.
    const phoneHolder = (await db.query(
      `SELECT id FROM users WHERE phone = $1 AND deleted_at IS NULL LIMIT 1`, [registeredMobile],
    )).rows[0];
    const parentPhone = phoneHolder ? null : registeredMobile;
    if (phoneHolder) {
      log(`phone:  left NULL — ${registeredMobile} already belongs to the child's own login account (users_phone_key is UNIQUE)`);
    }

    const principal = (await db.query(
      `SELECT id FROM users WHERE client_id = $1 AND email = 'principal@demo.edumid' LIMIT 1`,
      [clientId],
    )).rows[0];

    // ── 1. parent login account (idempotent) ────────────────────────────────
    const hash = await argon2.hash(PASSWORD);
    const parentUser = (await db.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status,
                          email_verified, phone_verified, client_id, created_by)
       VALUES ($1,$2,$3,'Demo Parent','active',TRUE,TRUE,$4,$5)
       ON CONFLICT (email) DO UPDATE
         SET phone = EXCLUDED.phone,
             password_hash = EXCLUDED.password_hash,
             full_name = EXCLUDED.full_name,
             status = 'active',
             email_verified = TRUE,
             phone_verified = TRUE,
             client_id = EXCLUDED.client_id,
             deleted_at = NULL
       RETURNING id, email, phone, status`,
      [PARENT_EMAIL, parentPhone, hash, clientId, principal ? principal.id : null],
    )).rows[0];
    log(`parent: ${parentUser.email} / ${PASSWORD}  (id ${parentUser.id}, phone ${parentUser.phone})`);

    // ── 2. role link (idempotent) ───────────────────────────────────────────
    const roleId = (await db.query(`SELECT id FROM roles WHERE key = 'parent'`)).rows[0]?.id;
    if (!roleId) throw new Error("role key 'parent' missing — run the migrations first");
    await db.query(
      `INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [parentUser.id, roleId],
    );

    // ── 3. the ward link: students.parent_user_id (+ phone contract) ────────
    // The school-managed link on the student record (migration 0074) — this is
    // what every /parent/* read and the ward branch of /student/id-card resolve
    // through. The legacy phone contract is kept in sync only when the parent
    // actually owns a phone (see above).
    await db.query(
      `UPDATE students
          SET parent_user_id = $2,
              custom_fields = CASE
                WHEN $3::text IS NULL THEN COALESCE(custom_fields, '{}'::jsonb)
                ELSE COALESCE(custom_fields, '{}'::jsonb) || jsonb_build_object('parent_phone', $3::text)
              END,
              updated_at = now()
        WHERE id = $1`,
      [child.id, parentUser.id, parentPhone],
    );
    log(`ward link: students.parent_user_id = ${parentUser.id} on ${CHILD_ADMISSION}`);

    // ── 4. demo data: notices + attendance (idempotent) ─────────────────────
    if (!process.env.SKIP_DEMO_DATA) {
      const notices = [
        {
          title: 'Annual Sports Day — 24 January',
          body: 'The annual sports day will be held on 24 January from 8:00 AM on the main ground. '
            + 'Students should report in house colours. Parents are welcome.',
          scope: 'full_school',
          ids: [],
        },
        {
          title: `${child.full_name.split(' ')[0]}'s class: ID card photo collection`,
          body: 'The class ID-card photos will be captured in the next period on Friday. '
            + 'Students must come in full uniform.',
          scope: 'class',
          ids: child.class_id ? [child.class_id] : [],
        },
      ];
      for (const n of notices) {
        const exists = (await db.query(
          `SELECT 1 FROM notices WHERE client_id = $1 AND title = $2 AND deleted_at IS NULL`,
          [clientId, n.title],
        )).rowCount;
        if (exists) {
          log(`notice:  kept "${n.title}"`);
          continue;
        }
        await db.query(
          `INSERT INTO notices (client_id, title, body, created_by, target_scope, target_ids)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [clientId, n.title, n.body, principal ? principal.id : null, n.scope, n.ids],
        );
        log(`notice:  added "${n.title}" (${n.scope})`);
      }

      // 5 daily marks over the last 5 weekdays (daily = period NULL).
      if (principal && child.class_id) {
        const statuses = ['present', 'present', 'absent', 'present', 'late'];
        const days = [];
        const d = new Date();
        while (days.length < statuses.length) {
          d.setDate(d.getDate() - 1);
          const dow = d.getDay();
          if (dow !== 0 && dow !== 6) days.push(new Date(d));
        }
        let added = 0;
        for (let i = 0; i < days.length; i += 1) {
          const iso = days[i].toISOString().slice(0, 10);
          const r = await db.query(
            `INSERT INTO attendance (client_id, student_id, class_id, att_date, period, status, marked_by)
             VALUES ($1,$2,$3,$4,NULL,$5,$6)
             ON CONFLICT (student_id, att_date, COALESCE(period, -1)) WHERE deleted_at IS NULL DO NOTHING`,
            [clientId, child.id, child.class_id, iso, statuses[i], principal.id],
          );
          added += r.rowCount || 0;
        }
        log(`attendance: ${added} new mark(s) for ${CHILD_ADMISSION} (last 5 weekdays)`);
      } else {
        log('attendance: skipped (no principal user or no class on the child)');
      }
    }

    // ── 5. live parent-profile share link (optional, needs the API) ─────────
    if (process.env.SKIP_LINK) {
      log('link:     skipped (SKIP_LINK=1)');
    } else {
      const live = (await db.query(
        `SELECT id, url, expires_at FROM parent_links
          WHERE student_id = $1 AND client_id = $2 AND expires_at > now()`,
        [child.id, clientId],
      )).rows[0];
      if (live) {
        log(`link:     existing ${live.url} (expires ${live.expires_at.toISOString()})`);
      } else {
        try {
          const loginRes = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'principal@demo.edumid', password: PASSWORD }),
          });
          if (!loginRes.ok) throw new Error(`principal login ${loginRes.status}`);
          const token = (await loginRes.json()).accessToken;
          const mint = await fetch(`${BASE_URL}/school/students/${child.id}/parent-link`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ expiresInDays: 30, label: 'Demo parent link' }),
          });
          const body = await mint.json();
          if (!mint.ok) throw new Error(`mint ${mint.status} ${JSON.stringify(body).slice(0, 120)}`);
          log(`link:     minted ${body.data?.url ?? body.url}`);
        } catch (e) {
          log(`link:     SKIPPED — backend not reachable at ${BASE_URL} (${e.message})`);
        }
      }
    }

    // ── summary ─────────────────────────────────────────────────────────────
    const check = (await db.query(
      `SELECT s.admission_no, s.full_name, s.parent_user_id
         FROM students s WHERE s.client_id = $1 AND s.deleted_at IS NULL
           AND s.parent_user_id = $2 ORDER BY s.admission_no`,
      [clientId, parentUser.id],
    )).rows;
    log('');
    log('WARDS RESOLVING FOR THIS PARENT:');
    check.forEach((w) => log(`  ${w.admission_no}  ${w.full_name}  (parent_user_id ${w.parent_user_id})`));
    log('');
    log('LOGIN:  ' + PARENT_EMAIL + ' / ' + PASSWORD + (parentPhone ? '   (or identifier ' + parentPhone + ')' : '   (email only — the child account holds the mobile)'));
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});
