import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-84 (security — D-82/D-75 class): GET /api/v1/school/reports hands the WHOLE
 * school's report rollup to any caller holding `report.view_scoped`.
 *
 * The payload is school-wide on all three live groups:
 *   • student    — students per class for EVERY class of the school
 *   • attendance — per-class present/absent/total for EVERY class today
 *   • teacher    — the school's whole teacher roster + each teacher's classes
 * The route is `@RequireScope('client')` + `@RequirePermission('report.view_scoped')`,
 * and that key is also held by `teacher` and `staff` — staff by canonical migration
 * 0052, teacher by migrations_chain_draft/0038_phase_b_rbac_repair.sql — whose
 * grant is named SCOPED. The service applies only a CAMPUS filter, so those roles
 * read the school-wide aggregate — exactly what D-82 removed from /attendance/summary.
 *
 * Caller matrix (read from the code, not guessed): the only screens that call
 * `api.schoolReports()` are `lib/owner/owner_screens.dart` (Owner) and
 * `lib/principal/principal_members.dart` (Principal). No teacher, staff or
 * coordinator screen reads this route, so an own-class narrowing would be invented
 * payload semantics with no consumer — the honest fix is the role gate, using the
 * same school-wide READ set D-82 fixed (coordinator included: it is a school-wide
 * read role that owns no user_classes rows).
 */
describe('GET /school/reports is not a school-wide read for every report role (D-84)', () => {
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

  /**
   * Make the spec self-contained: the teacher's `report.view_scoped` grant exists
   * only in the draft migration chain (0038_phase_b_rbac_repair), so a clean DB
   * would 403 at the permission guard with code FORBIDDEN and the service gate
   * would never be exercised. Grant it here so the assertion is about the D-84
   * role gate, not about DB drift.
   */
  async function grant(roleKey: string, permKey: string) {
    await pool.query(
      `INSERT INTO role_permissions (role_id, permission_id)
       SELECT r.id, p.id FROM roles r, permissions p
        WHERE r.key = $1 AND p.key = $2
          AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id)`,
      [roleKey, permKey],
    );
  }

  async function seedSchool(tag: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`${tag}-${Date.now()}`, `V ${tag}`],
    );
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-${Date.now()}`, 'D-84 Test School', v.rows[0].id],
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
      [clientId, `D84 P ${Date.now()}`, createdBy],
    );
    const classId = randomUUID();
    await pool.query(
      `INSERT INTO classes (id, project_id, name, class_scope) VALUES ($1,$2,$3,NULL)`,
      [classId, pr.rows[0].id, name],
    );
    return classId;
  }

  /** Two classes with real students + today's attendance, so a leak is observable. */
  async function seedData(clientId: string, classA: string, classB: string, by: string) {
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
         VALUES ($1,$2,$3,CURRENT_DATE,$4,$5)`,
        [clientId, s.rows[0].id, classId, status, by],
      );
    }
  }

  const reports = (token: string) =>
    request(app.getHttpServer()).get('/api/v1/school/reports').set('Authorization', `Bearer ${token}`);

  it('RED/GREEN: teacher + staff are REFUSED the school-wide report; the Principal, VP and Coordinator still read it', async () => {
    const clientId = await seedSchool('D84A');
    const admin = await seedUser(clientId, 'school_admin');
    const vp = await seedUser(clientId, 'vice_principal');
    const coordinator = await seedUser(clientId, 'school_coordinator');
    const teacher = await seedUser(clientId, 'teacher');
    const staff = await seedUser(clientId, 'staff');
    const classA = await seedClass(clientId, admin.userId, 'Class A');
    const classB = await seedClass(clientId, admin.userId, 'Class B');
    await seedData(clientId, classA, classB, admin.userId);
    // The teacher OWNS class A only — it must never see class B in a school rollup.
    await pool.query('INSERT INTO user_classes (user_id, class_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [teacher.userId, classA]);
    // Both scoped roles must HOLD the key so the request reaches the service gate.
    await grant('teacher', 'report.view_scoped');
    await grant('staff', 'report.view_scoped');

    // Controls — the caller matrix (Owner/Principal apps) + the school-wide read roles.
    const adminRes = await reports(admin.token);
    expect(adminRes.status).toBe(200);
    const groups = adminRes.body.data.groups;
    expect(groups.student.map((r: any) => r.classId).sort()).toEqual([classA, classB].sort());
    expect(groups.attendance.length).toBe(2);
    expect(groups.attendance.find((r: any) => r.classId === classA)).toMatchObject({ present: 1, absent: 1, total: 2 });
    expect(groups.teacher.length).toBeGreaterThanOrEqual(1);

    expect((await reports(vp.token)).status).toBe(200);
    expect((await reports(coordinator.token)).status).toBe(200);

    // The defect — `report.view_scoped` holders with no school-wide read authority.
    const teacherRes = await reports(teacher.token);
    expect(teacherRes.status).toBe(403);
    expect(teacherRes.body.code).toBe('NOT_AUTHORISED');
    const staffRes = await reports(staff.token);
    expect(staffRes.status).toBe(403);
    expect(staffRes.body.code).toBe('NOT_AUTHORISED');

    // Anonymous is still 401.
    expect((await request(app.getHttpServer()).get('/api/v1/school/reports')).status).toBe(401);

    // Tenant isolation is untouched: a foreign school's Principal sees ONLY its own
    // report — a dropped campusFilter would surface D84A's classes here.
    const foreignId = await seedSchool('D84B');
    const foreignAdmin = await seedUser(foreignId, 'school_admin');
    const foreignClass = await seedClass(foreignId, foreignAdmin.userId, 'Foreign Class');
    await seedData(foreignId, foreignClass, foreignClass, foreignAdmin.userId);
    const foreignRes = await reports(foreignAdmin.token);
    expect(foreignRes.status).toBe(200);
    expect(foreignRes.body.data.groups.student.map((r: any) => r.classId)).toEqual([foreignClass]);
    expect(foreignRes.body.data.groups.attendance.map((r: any) => r.classId)).toEqual([foreignClass]);
  });

  it('the export route keeps working for the Principal (same live data, same gate)', async () => {
    const clientId = await seedSchool('D84C');
    const admin = await seedUser(clientId, 'school_admin');
    const teacher = await seedUser(clientId, 'teacher');
    const classA = await seedClass(clientId, admin.userId, 'Class A');
    await seedData(clientId, classA, classA, admin.userId);

    const ok = await request(app.getHttpServer())
      .get('/api/v1/school/reports/export?format=json')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(ok.status).toBe(200);
    expect(Array.isArray(ok.body.data.student)).toBe(true);

    // A teacher cannot reach the same data through the export door: this 403 comes
    // from the PERMISSION guard (teacher holds no `report.export`) and never reaches
    // reports(); the service-level D-84 gate on this door is covered by the unit spec
    // and by the role gate in reports(), which the export path calls.
    const denied = await request(app.getHttpServer())
      .get('/api/v1/school/reports/export?format=json')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(denied.status).toBe(403);
  });
});
