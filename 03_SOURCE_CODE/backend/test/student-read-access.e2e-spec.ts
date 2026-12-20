import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-88 (security, D-76/D-75 class): `GET /api/v1/student/*` — the whole
 * student console (`profile`, `timetable`, `documents`, `transport`,
 * `attendance`, `reprints`) resolves its target through ONE private helper,
 * `StudentService.resolveStudentId(user, requested?)`. Its `requested` branch
 * authorises the caller by TENANT only:
 *
 *     SELECT id FROM students WHERE id = $1 AND client_id = $2 ...
 *
 * with no role check — so ANY client-scoped role (parent, staff, driver,
 * teacher, coordinator) that passes a `?student_id=` of another family's
 * child inside the same school gets that child's `profile` + `custom_fields`
 * (guardian name / parent phone), attendance marks, authorised documents and
 * bus/driver details. The service's own doc comment names the intent as
 * "a non-student (Principal/teacher/staff) may only view a student in their
 * own school"; parent and driver were never considered, and the tenant match
 * is the ONLY gate.
 *
 * Caller matrix (grep of `03_SOURCE_CODE/mobile/lib`): the student app calls
 * `studentProfile()/studentAttendance()/studentDocuments()/studentTransport()/
 * studentTimetable()/studentReprints()` with NO `student_id` argument
 * (`api.dart:1548-1586`); `web/src` has ZERO hits; the only `?student_id=`
 * callers in the app are the DIFFERENT `student-identity` id-card routes
 * (`api.dart:1669`). So the cross-student branch has no shipped consumer and
 * the fix is a role gate, not an own-row narrowing with no consumer.
 *
 * Contract: school-authority roles that C28 allows sensitive student fields
 * for (school_admin, super_principal, vice_principal, platform `admin`;
 * `super_admin` bypass) may read a student of their own school; every other
 * client-scoped role is refused (403) BEFORE any students lookup (no
 * id/existence oracle). `school_coordinator` is deliberately OUT — C28 grants
 * it "coordination-scope identifiers only ... no sensitive fields by default".
 * A student keeps the existing own-record isolation (another student -> 404).
 */
describe('Student console cross-student read-access role gate (D-88)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  let admin: { token: string; userId: string };
  let sp: { token: string; userId: string };
  let vp: { token: string; userId: string };
  let coordinator: { token: string; userId: string };
  let teacher: { token: string; userId: string };
  let parent: { token: string; userId: string };
  let staff: { token: string; userId: string };
  let driver: { token: string; userId: string };
  let studentA: { token: string; studentId: string };
  let studentBId: string;
  let clientId: string;
  let otherClientId: string;
  let vendorId: string;
  let otherAdmin: { token: string; userId: string };
  const GUARDIAN_PHONE = '+919812345678';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });

    const tag = `d88-${Date.now()}`;
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active') RETURNING id`,
      [tag, 'D-88 Vendor'],
    );
    vendorId = v.rows[0].id as string;
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [tag, 'D-88 Test School', vendorId],
    );
    clientId = c.rows[0].id as string;
    const c2 = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-b`, 'D-88 Other School', vendorId],
    );
    otherClientId = c2.rows[0].id as string;

    const roleId = async (key: string) =>
      (await pool.query('SELECT id FROM roles WHERE key = $1', [key])).rows[0].id as string;

    const seedUser = async (roleKey: string, cid: string) => {
      const email = uniqueEmail(`d88-${roleKey}`);
      const u = await pool.query(
        `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
         VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
        [email, uniquePhone(), await argon2.hash(password), roleKey, cid],
      );
      const userId = u.rows[0].id as string;
      await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
        userId,
        await roleId(roleKey),
      ]);
      const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
      const token = login.body?.accessToken as string | undefined;
      if (!token) throw new Error(`seedUser(${roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
      return { token, userId };
    };

    /** A student row with a KNOWN id, and a login whose user id = that student id. */
    const seedStudent = async (cid: string, name: string) => {
      const studentId = randomUUID();
      await pool.query(
        `INSERT INTO students (id, client_id, admission_no, full_name, profile, custom_fields, status)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,'active')`,
        [
          studentId,
          cid,
          `ADM-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
          name,
          JSON.stringify({ gender: 'F', bloodGroup: 'O+' }),
          JSON.stringify({ guardian_name: 'Guardian One', guardian_phone: GUARDIAN_PHONE }),
        ],
      );
      const email = uniqueEmail('d88-student');
      await pool.query(
        `INSERT INTO users (id, email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
         VALUES ($1,$2,$3,$4,$5,'active',TRUE,TRUE,$6)`,
        [studentId, email, uniquePhone(), await argon2.hash(password), name, cid],
      );
      await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
        studentId,
        await roleId('student'),
      ]);
      const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
      const token = login.body?.accessToken as string | undefined;
      if (!token) throw new Error(`seedStudent login failed: ${login.status} ${JSON.stringify(login.body)}`);
      return { token, studentId };
    };

    admin = await seedUser('school_admin', clientId);
    sp = await seedUser('super_principal', clientId);
    vp = await seedUser('vice_principal', clientId);
    coordinator = await seedUser('school_coordinator', clientId);
    teacher = await seedUser('teacher', clientId);
    parent = await seedUser('parent', clientId);
    staff = await seedUser('staff', clientId);
    driver = await seedUser('driver', clientId);
    otherAdmin = await seedUser('school_admin', otherClientId);

    studentA = await seedStudent(clientId, 'D88 Student A');
    studentBId = (await seedStudent(clientId, 'D88 Student B')).studentId;
  });

  afterAll(async () => {
    if (clientId) {
      for (const cid of [clientId, otherClientId]) {
        await pool.query('DELETE FROM students WHERE client_id = $1', [cid]);
        await pool.query(
          `DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = $1)`,
          [cid],
        );
        await pool.query('DELETE FROM users WHERE client_id = $1', [cid]);
        await pool.query('DELETE FROM clients WHERE id = $1', [cid]);
      }
      if (vendorId) await pool.query('DELETE FROM vendors WHERE id = $1', [vendorId]);
    }
    await app.close();
    await pool.end();
  });

  const get = (path: string, token?: string) => {
    const r = request(app.getHttpServer()).get(path);
    return token ? r.set('Authorization', `Bearer ${token}`) : r;
  };

  // ── controls: own record + school authority keep working (no over-block) ──

  it('a student still reads their OWN profile (no id) (control)', async () => {
    const res = await get('/api/v1/student/profile', studentA.token);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(studentA.studentId);
  });

  it('school_admin may read a student of their own school by ?student_id (control)', async () => {
    const res = await get(`/api/v1/student/profile?student_id=${studentBId}`, admin.token);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(studentBId);
  });

  it('vice_principal may read a student of their own school (control)', async () => {
    const res = await get(`/api/v1/student/profile?student_id=${studentBId}`, vp.token);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(studentBId);
  });

  it('super_principal may read a student of their own school (control)', async () => {
    const res = await get(`/api/v1/student/profile?student_id=${studentBId}`, sp.token);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(studentBId);
  });

  // ── the defect: every other client-scoped role is refused ────────────────

  it('a PARENT is refused another family\'s child profile (403, no guardian PII)', async () => {
    const res = await get(`/api/v1/student/profile?student_id=${studentBId}`, parent.token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
    expect(JSON.stringify(res.body)).not.toContain(GUARDIAN_PHONE);
  });

  it('STAFF is refused another student\'s profile (403)', async () => {
    const res = await get(`/api/v1/student/profile?student_id=${studentBId}`, staff.token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a DRIVER is refused another student\'s profile (403)', async () => {
    const res = await get(`/api/v1/student/profile?student_id=${studentBId}`, driver.token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a TEACHER is refused the cross-student console read (403 — own path is /teacher/students)', async () => {
    const res = await get(`/api/v1/student/profile?student_id=${studentBId}`, teacher.token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a school_coordinator is refused sensitive student fields (403 — C28 identifiers only)', async () => {
    const res = await get(`/api/v1/student/profile?student_id=${studentBId}`, coordinator.token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('the same gate closes the attendance surface (parent ?student_id -> 403)', async () => {
    const res = await get(`/api/v1/student/attendance?student_id=${studentBId}`, parent.token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  // ── preserved contracts ─────────────────────────────────────────────────

  it('a student still CANNOT read ANOTHER student (own-record isolation, 404)', async () => {
    const res = await get(`/api/v1/student/profile?student_id=${studentBId}`, studentA.token);
    expect(res.status).toBe(404);
  });

  it('a foreign-school school_admin gets 404 for this school\'s student (C22, no cross-tenant read)', async () => {
    const res = await get(`/api/v1/student/profile?student_id=${studentBId}`, otherAdmin.token);
    expect(res.status).toBe(404);
  });

  it('an anonymous caller gets 401 (control)', async () => {
    const res = await get('/api/v1/student/profile');
    expect(res.status).toBe(401);
  });
});
