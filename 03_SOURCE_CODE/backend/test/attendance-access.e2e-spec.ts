import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-82 (security — D-75 class): the school's ATTENDANCE data was readable
 * school-wide by roles that own NO attendance surface.
 *
 *   GET /api/v1/attendance/summary      @RequireScope('client') only. The service
 *       resolves the caller's markable classes, but when the caller has NONE it
 *       falls back to a NULL class filter → the query aggregates EVERY class of
 *       the school. A student or parent token (no user_classes rows) therefore
 *       read present/absent/late per class for the whole school.
 *   GET /api/v1/school/attendance-trend @RequireScope('client') only, service
 *       scoped by campus only → day-by-day school-wide present/absent/late to
 *       any client-scoped role.
 *
 * Intended callers (caller matrix, not guessed): the attendance screens are the
 * teacher / staff / coordinator apps; the trend chart is the coordinator app
 * (`lib/coordinator/coordinator_screens.dart`). Students and parents carry a
 * `client` claim but own no attendance surface → they must be refused. Controls:
 * the school authority, coordinator (school-wide READ, no user_classes rows),
 * teacher (assigned class) and staff must keep working.
 */
describe('Attendance school-wide reads are not open to every client role (D-82)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  async function seedSchool(tag: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`${tag}-${Date.now()}`, `V ${tag}`],
    );
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-${Date.now()}`, 'D-82 Test School', v.rows[0].id],
    );
    return c.rows[0].id as string;
  }

  async function seedUser(clientId: string, roleKey: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const token = login.body?.accessToken as string | undefined;
    if (!token) throw new Error(`seedUser(${roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
    return { token, userId };
  }

  async function seedClass(clientId: string, createdBy: string, name: string) {
    const pr = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,'student_id','active',$3) RETURNING id`,
      [clientId, `D82 P ${Date.now()}`, createdBy],
    );
    const classId = randomUUID();
    await pool.query(
      `INSERT INTO classes (id, project_id, name, class_scope) VALUES ($1,$2,$3,NULL)`,
      [classId, pr.rows[0].id, name],
    );
    return classId;
  }

  /** Two classes with REAL attendance rows so a leak is observable, not hypothetical. */
  async function seedAttendance(clientId: string, classA: string, classB: string, by: string) {
    const today = new Date().toISOString().slice(0, 10);
    const rows: Array<[string, string, string]> = [
      [classA, 'present', 'A One'],
      [classA, 'absent', 'A Two'],
      [classB, 'present', 'B One'],
    ];
    for (const [classId, status, name] of rows) {
      const s = await pool.query(
        `INSERT INTO students (client_id, class_id, full_name, admission_no, roll_no)
         VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [clientId, classId, name, `ADM-${Date.now()}-${randomUUID().slice(0, 8)}`, 1],
      );
      await pool.query(
        `INSERT INTO attendance (client_id, student_id, class_id, att_date, status, marked_by)
         VALUES ($1,$2,$3,$4::date,$5,$6)`,
        [clientId, s.rows[0].id, classId, today, status, by],
      );
    }
  }

  it('RED/GREEN: student + parent are REFUSED the school-wide summary; authorities still read it', async () => {
    const clientId = await seedSchool('D82A');
    const admin = await seedUser(clientId, 'school_admin');
    const teacher = await seedUser(clientId, 'teacher');
    const student = await seedUser(clientId, 'student');
    const parent = await seedUser(clientId, 'parent');
    const classA = await seedClass(clientId, admin.userId, 'Class A');
    const classB = await seedClass(clientId, admin.userId, 'Class B');
    await seedAttendance(clientId, classA, classB, admin.userId);
    // The teacher OWNS class A only → its summary must stay class-scoped, never school-wide.
    await pool.query('INSERT INTO user_classes (user_id, class_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [teacher.userId, classA]);

    const summary = (token: string, qs = '') =>
      request(app.getHttpServer()).get(`/api/v1/attendance/summary${qs}`).set('Authorization', `Bearer ${token}`);

    // Controls — the approved callers.
    const adminRes = await summary(admin.token);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.scope).toBe('school');
    expect((adminRes.body.data.classes ?? adminRes.body.data.rows ?? []).length).toBeGreaterThanOrEqual(2);

    const teacherRes = await summary(teacher.token);
    expect(teacherRes.status).toBe(200);
    expect(teacherRes.body.data.scope).toBe('assigned_classes');
    expect(teacherRes.body.data.classes.map((c: any) => c.class_id)).toEqual([classA]);

    // The pre-fix leak branch: a scoped caller passing an OUT-OF-SCOPE ?class_id=
    // must not see the other class (it used to fall back to a NULL filter).
    const crossRes = await summary(teacher.token, `?class_id=${classB}`);
    expect(crossRes.status).toBe(200);
    expect(crossRes.body.data.classes.map((c: any) => c.class_id)).toEqual([classA]);

    // The coordinator's attendance tiles are a school-wide view → keeps the read
    // (its role holds no user_classes rows, so a scoped read would be a fake zero).
    const coordinator = await seedUser(clientId, 'school_coordinator');
    const coordRes = await summary(coordinator.token);
    expect(coordRes.status).toBe(200);
    expect(coordRes.body.data.scope).toBe('school');
    expect(coordRes.body.data.classes.length).toBeGreaterThanOrEqual(2);

    // Staff keeps the read (honest-empty when it holds no class assignment).
    const staff = await seedUser(clientId, 'staff');
    expect((await summary(staff.token)).status).toBe(200);

    // A teacher can still WRITE its own class — the GATE itself must never turn
    // 403. (The upsert below currently hits a pre-existing ON CONFLICT defect at
    // attendance.service.ts:311 — filed separately as D-83 — so the assertion here
    // is deliberately "passed the gate", not "write succeeded".)
    const ownStudent = await pool.query(
      `SELECT s.id FROM students s JOIN classes c ON c.id = s.class_id
        JOIN projects p ON p.id = c.project_id WHERE c.id = $1 AND p.client_id = $2 LIMIT 1`,
      [classA, clientId],
    );
    const okBulk = await request(app.getHttpServer())
      .post('/api/v1/attendance/bulk')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ class_id: classA, att_date: new Date(Date.now() - 86400000).toISOString().slice(0, 10), marks: [{ student_id: ownStudent.rows[0].id, status: 'present' }] });
    expect(okBulk.status).not.toBe(403);
    expect([200, 201]).toContain(okBulk.status);

    // An UNASSIGNED teacher (role HAS an attendance surface, no classes, C16) must
    // get honest-empty — never the school-wide aggregate (the pre-fix fallback).
    const unassigned = await seedUser(clientId, 'teacher');
    const unassignedRes = await summary(unassigned.token);
    expect(unassignedRes.status).toBe(200);
    expect(unassignedRes.body.data.classes).toEqual([]);

    // The defect — a role with NO attendance surface read the whole school.
    const studentRes = await summary(student.token);
    expect(studentRes.status).toBe(403);
    expect(studentRes.body.code).toBe('NOT_AUTHORISED');
    const parentRes = await summary(parent.token);
    expect(parentRes.status).toBe(403);
    expect(parentRes.body.code).toBe('NOT_AUTHORISED');

    // A driver token too (client-scoped, no attendance surface).
    const driver = await seedUser(clientId, 'driver');
    const driverRes = await summary(driver.token);
    expect(driverRes.status).toBe(403);
    expect(driverRes.body.code).toBe('NOT_AUTHORISED');

    // ...and the same roles cannot WRITE attendance either (same gate on bulkMark).
    const bulk = await request(app.getHttpServer())
      .post('/api/v1/attendance/bulk')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ class_id: classA, att_date: new Date().toISOString().slice(0, 10), marks: [{ student_id: randomUUID(), status: 'present' }] });
    expect(bulk.status).toBe(403);
    expect(bulk.body.code).toBe('NOT_AUTHORISED');

    // Anonymous is still 401, and a foreign school never sees these classes.
    expect((await request(app.getHttpServer()).get('/api/v1/attendance/summary')).status).toBe(401);
    const foreignId = await seedSchool('D82D');
    const foreignAdmin = await seedUser(foreignId, 'school_admin');
    const foreignRes = await summary(foreignAdmin.token);
    expect(foreignRes.status).toBe(200);
    expect(foreignRes.body.data.classes).toEqual([]);
  });

  it('RED/GREEN: student + parent are REFUSED the school-wide attendance trend; the coordinator still reads it', async () => {
    const clientId = await seedSchool('D82B');
    const admin = await seedUser(clientId, 'school_admin');
    const coordinator = await seedUser(clientId, 'school_coordinator');
    const student = await seedUser(clientId, 'student');
    const parent = await seedUser(clientId, 'parent');
    const classA = await seedClass(clientId, admin.userId, 'Class A');
    const classB = await seedClass(clientId, admin.userId, 'Class B');
    await seedAttendance(clientId, classA, classB, admin.userId);

    const trend = (token: string) =>
      request(app.getHttpServer()).get('/api/v1/school/attendance-trend?days=14').set('Authorization', `Bearer ${token}`);

    // Controls — the caller matrix (coordinator app chart + Principal console).
    const adminRes = await trend(admin.token);
    expect(adminRes.status).toBe(200);
    expect(Array.isArray(adminRes.body.data)).toBe(true);
    expect(adminRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect((await trend(coordinator.token)).status).toBe(200);
    // The Vice Principal app is the same school shell as the Principal's → keeps the read.
    expect((await trend((await seedUser(clientId, 'vice_principal')).token)).status).toBe(200);

    // The defect.
    expect((await trend(student.token)).status).toBe(403);
    expect((await trend(parent.token)).status).toBe(403);
    expect((await trend(await seedUser(clientId, 'driver').then((d) => d.token))).status).toBe(403);

    // Tenant isolation is untouched: a foreign school's authority reads its OWN (empty) trend.
    const foreignId = await seedSchool('D82C');
    const foreignAdmin = await seedUser(foreignId, 'school_admin');
    const foreignRes = await trend(foreignAdmin.token);
    expect(foreignRes.status).toBe(200);
    expect(foreignRes.body.data).toEqual([]);

    // Anonymous is still 401 (no id/scope oracle).
    expect((await request(app.getHttpServer()).get('/api/v1/school/attendance-trend')).status).toBe(401);
  });
});
