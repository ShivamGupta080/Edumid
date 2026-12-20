import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-76 sweep — `student-identity` console access boundaries (D-90).
 *
 * `StudentIdentityService.resolveStudentId()` is the single resolver behind
 * THREE read routes that accept a caller-supplied `?student_id=`:
 *
 *   GET /api/student/id-card       (render-ready card bundle + a minted
 *                                   verification token)
 *   GET /api/student/id-card/pdf   (watermarked "Digital Copy" PDF)
 *   GET /api/student/vcard         (.vcf contact card)
 *
 * Its `requested` branch authorised by TENANT ONLY
 * (`WHERE id = $1 AND client_id = $2`), so ANY client-scoped token in the
 * school — teacher, staff, driver, school_coordinator AND a parent of a
 * DIFFERENT family — could read any other student's ID card, its PDF and its
 * .vcf (plus mint a fresh verification token for it) by passing that
 * student's id. That is the same class as D-88 (`/student/*`) and D-89
 * (`/parent/corrections`), on a module the sweep had not measured yet.
 *
 * Correct authorisation (C28, and the caller matrix):
 *   • school authority roles (Principal / Vice Principal / Super Principal /
 *     platform Admin) → any student of their OWN school (unchanged);
 *   • a PARENT → ONLY their own wards, resolved by the phone match on
 *     `students.custom_fields->>'parent_phone'` (the ONLY parent↔child link
 *     in this schema — `parent/wards` uses exactly the same predicate);
 *   • a STUDENT → only their own record (unchanged);
 *   • everyone else (teacher / staff / driver / school_coordinator) → 403
 *     NOT_AUTHORISED, thrown BEFORE the id-format guard and any query, so a
 *     refused role cannot probe whether an id exists (no id oracle).
 *
 * Caller matrix (grep, not assumption): `mobile/lib/api.dart` has exactly ONE
 * `?student_id=` caller — `studentIdCardPdfFor()` (`api.dart:1668`), used only
 * by the PARENT app for a ward (`parent_screens.dart:503`). The student app
 * calls the no-param own-card route, the teacher app uses the class PDF (own
 * class, gated separately) and `web/src` has zero hits. So the ward-scoped
 * parent rule and the authority set break no shipped flow.
 */
describe('Student-identity per-student read boundaries (D-90) (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  const clients: string[] = [];
  const vendors: string[] = [];

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });

  afterAll(async () => {
    // Include clients left behind by a PREVIOUS failed run of this spec that
    // re-attached to the same vendor codes (school_code prefix 'SIA'/'SIB').
    const cidSet = new Set(clients);
    if (vendors.length) {
      const extra = await pool.query(
        `SELECT id FROM clients WHERE owner_vendor_id = ANY($1::uuid[]) AND school_code LIKE 'SI%'`,
        [vendors],
      );
      for (const r of extra.rows) cidSet.add(r.id as string);
    }
    const ids = [...cidSet];
    if (ids.length) {
      // FK order: the default ID-card template is created by the first
      // getCardBundle() call, so it must go before the school itself.
      await pool.query(
        'DELETE FROM template_versions WHERE template_id IN (SELECT id FROM templates WHERE client_id = ANY($1::uuid[]))',
        [ids],
      );
      await pool.query('DELETE FROM templates WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM students WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM classes WHERE project_id IN (SELECT id FROM projects WHERE client_id = ANY($1::uuid[]))', [ids]);
      await pool.query('DELETE FROM projects WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = ANY($1::uuid[]))', [ids]);
      await pool.query('DELETE FROM users WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM clients WHERE id = ANY($1::uuid[])', [ids]);
    }
    if (vendors.length) await pool.query('DELETE FROM vendors WHERE id = ANY($1::uuid[])', [vendors]);
    await app.close(); await pool.end();
  });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  async function seedSchool(code: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [code, `V ${code}`],
    );
    vendors.push(v.rows[0].id as string);
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${code}-${Date.now()}-${Math.floor(Math.random() * 1e4)}`, `School ${code}`, v.rows[0].id],
    );
    clients.push(c.rows[0].id as string);
    return c.rows[0].id as string;
  }

  async function seedUser(clientId: string, roleKey: string, phone: string, id?: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (id, email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES (COALESCE($6::uuid, gen_random_uuid()),$1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, phone, hash, `${roleKey}-${phone.slice(-4)}`, clientId, id ?? null],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(login.status).toBe(200);
    return { token: login.body.accessToken as string, userId, email };
  }

  async function seedStudent(clientId: string, parentPhone: string, name: string, id?: string) {
    const r = await pool.query(
      `INSERT INTO students (id, client_id, admission_no, full_name, profile, custom_fields, status)
       VALUES (COALESCE($5::uuid, gen_random_uuid()),$1,$2,$3,'{}'::jsonb,$4::jsonb,'active') RETURNING id`,
      [clientId, `ADM-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, name, JSON.stringify({ parent_phone: parentPhone }), id ?? null],
    );
    return r.rows[0].id as string;
  }

  /** A student with a working login (users.id === students.id, the §D-021 convention). */
  async function seedStudentWithLogin(clientId: string, phone: string, name: string) {
    const id = randomUUID();
    await seedStudent(clientId, phone, name, id);
    const user = await seedUser(clientId, 'student', phone, id);
    return { studentId: id, token: user.token };
  }

  // ------------------------------------------------------------------- parent

  it('a parent downloads their OWN ward\'s ID card (control — must keep working)', async () => {
    const cid = await seedSchool('SIAP');
    const phone = uniquePhone();
    const parent = await seedUser(cid, 'parent', phone);
    const ward = await seedStudent(cid, phone, 'Ward One');

    const res = await request(app.getHttpServer())
      .get(`/api/v1/student/id-card?student_id=${ward}`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.student.id).toBe(ward);
    expect(res.body.data.verification_token).toBeTruthy();
  });

  it('D-90: a parent CANNOT read ANOTHER family\'s child (same school) → 404', async () => {
    const cid = await seedSchool('SIAQ');
    const phone = uniquePhone();
    const parent = await seedUser(cid, 'parent', phone);
    await seedStudent(cid, phone, 'Ward One');
    const otherChild = await seedStudent(cid, uniquePhone(), 'Other Child');

    const card = await request(app.getHttpServer())
      .get(`/api/v1/student/id-card?student_id=${otherChild}`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(card.status).toBe(404);
    expect(card.body.code).toBe('STUDENT_NOT_FOUND');

    const pdf = await request(app.getHttpServer())
      .get(`/api/v1/student/id-card/pdf?student_id=${otherChild}`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(pdf.status).toBe(404);

    const vcard = await request(app.getHttpServer())
      .get(`/api/v1/student/vcard?student_id=${otherChild}`)
      .set('Authorization', `Bearer ${parent.token}`);
    // The .vcf route forces `text/vcard`, so supertest does not JSON-parse the
    // error body — the status is the assertion here (the JSON card route above
    // already pins the error code).
    expect(vcard.status).toBe(404);
  });

  // ----------------------------------------------------- non-authority roles

  it('D-90: teacher / staff / driver are refused the per-student read → 403 NOT_AUTHORISED', async () => {
    const cid = await seedSchool('SIAR');
    const target = await seedStudent(cid, uniquePhone(), 'Target Child');
    const teacher = await seedUser(cid, 'teacher', uniquePhone());
    const staff = await seedUser(cid, 'staff', uniquePhone());
    const driver = await seedUser(cid, 'driver', uniquePhone());

    for (const caller of [teacher, staff, driver]) {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/student/id-card?student_id=${target}`)
        .set('Authorization', `Bearer ${caller.token}`);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('NOT_AUTHORISED');
      // The gate lives in the shared resolver, so it must cover the two
      // file-download routes too — they force a non-JSON content type, so the
      // status is the assertion there.
      const pdf = await request(app.getHttpServer())
        .get(`/api/v1/student/id-card/pdf?student_id=${target}`)
        .set('Authorization', `Bearer ${caller.token}`);
      expect(pdf.status).toBe(403);
      const vcard = await request(app.getHttpServer())
        .get(`/api/v1/student/vcard?student_id=${target}`)
        .set('Authorization', `Bearer ${caller.token}`);
      expect(vcard.status).toBe(403);
    }
  });

  it('D-90: a parent with a BLANK phone matches no ward (parity with /parent/wards)', async () => {
    const cid = await seedSchool('SIAX');
    const parent = await seedUser(cid, 'parent', '');
    const blankGuardian = await seedStudent(cid, '', 'Blank Guardian Child');

    const res = await request(app.getHttpServer())
      .get(`/api/v1/student/id-card?student_id=${blankGuardian}`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('STUDENT_NOT_FOUND');
  });

  it('D-90: the 403 is thrown BEFORE the id guard (garbage id → still 403, no id oracle)', async () => {
    const cid = await seedSchool('SIAS');
    const teacher = await seedUser(cid, 'teacher', uniquePhone());
    const res = await request(app.getHttpServer())
      .get('/api/v1/student/id-card?student_id=not-a-uuid')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  // -------------------------------------------------------------- authority

  it('a Principal still reads any student in their OWN school (control)', async () => {
    const cid = await seedSchool('SIAT');
    const principal = await seedUser(cid, 'school_admin', uniquePhone());
    const child = await seedStudent(cid, uniquePhone(), 'Child');

    const res = await request(app.getHttpServer())
      .get(`/api/v1/student/id-card?student_id=${child}`)
      .set('Authorization', `Bearer ${principal.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.student.id).toBe(child);
  });

  it('a Principal of ANOTHER school cannot read this school\'s student → 404 (control)', async () => {
    const a = await seedSchool('SIAU');
    const b = await seedSchool('SIAV');
    const childA = await seedStudent(a, uniquePhone(), 'Child A');
    const principalB = await seedUser(b, 'school_admin', uniquePhone());

    const res = await request(app.getHttpServer())
      .get(`/api/v1/student/id-card?student_id=${childA}`)
      .set('Authorization', `Bearer ${principalB.token}`);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('STUDENT_NOT_FOUND');
  });

  // ------------------------------------------------------------------ student

  it('a student reads their OWN card but no one else\'s (control)', async () => {
    const cid = await seedSchool('SIAW');
    const phone = uniquePhone();
    const me = await seedStudentWithLogin(cid, phone, 'Me');
    const other = await seedStudent(cid, uniquePhone(), 'Other');

    const own = await request(app.getHttpServer())
      .get('/api/v1/student/id-card').set('Authorization', `Bearer ${me.token}`);
    expect(own.status).toBe(200);
    expect(own.body.data.student.id).toBe(me.studentId);

    const foreign = await request(app.getHttpServer())
      .get(`/api/v1/student/id-card?student_id=${other}`)
      .set('Authorization', `Bearer ${me.token}`);
    expect(foreign.status).toBe(404);
  });

  it('anonymous callers are rejected (401) (control)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/student/id-card');
    expect(res.status).toBe(401);
  });
});
