import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-86 (security — D-84/D-85/D-82/D-75 class): GET /api/v1/school/overview
 * carries NO permission decorator and NO role gate, so every client-scoped role
 * reads the school's dashboard aggregate — `counts { students, staff, classes }`,
 * `attendanceToday`, `pendingProofs`, the principal's name and the school row.
 *
 * Caller matrix (grep, mobile/lib): principal shell `school_app.dart:444`,
 * `owner_screens.dart:349`, `coordinator_screens.dart:167,462`,
 * `sp_live.dart:73`, `principal_app.dart:488`, `principal_extras.dart:38` and
 * — importantly — the TEACHER data-home (`teacher_app.dart:280`,
 * `teacher_screens.dart:2729`), which reads it for the school NAME. So a blanket
 * school-authority gate would break the teacher home: the allow-list must
 * include `teacher`. Student / parent / driver / staff have NO caller (the
 * student screen honest-blocks the row: `student_screens.dart:1197`), so those
 * four roles are the leak.
 */
describe('GET /school/overview is not readable by every client-scoped role (D-86)', () => {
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
      [`${tag}-${Date.now()}`, 'D-86 Test School', v.rows[0].id],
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
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const token = login.body?.accessToken as string | undefined;
    if (!token) throw new Error(`seedUser(${roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
    return { token, userId: u.rows[0].id as string };
  }

  const overview = (token: string) =>
    request(app.getHttpServer()).get('/api/v1/school/overview').set('Authorization', `Bearer ${token}`);

  it('RED/GREEN: student + parent + driver + staff are REFUSED; Principal, VP, Coordinator and TEACHER still read it', async () => {
    const clientId = await seedSchool('D86A');
    const admin = await seedUser(clientId, 'school_admin');
    const vp = await seedUser(clientId, 'vice_principal');
    const coordinator = await seedUser(clientId, 'school_coordinator');
    const teacher = await seedUser(clientId, 'teacher');
    const student = await seedUser(clientId, 'student');
    const parent = await seedUser(clientId, 'parent');
    const driver = await seedUser(clientId, 'driver');
    const staff = await seedUser(clientId, 'staff');

    // Controls — every real caller keeps the read (the teacher data-home needs the school name).
    const adminRes = await overview(admin.token);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.schoolName).toBe('D-86 Test School');
    expect(adminRes.body.data.counts).toBeDefined();
    for (const u of [vp, coordinator, teacher]) {
      expect((await overview(u.token)).status).toBe(200);
    }

    // The defect — roles with no caller read the school's dashboard aggregate.
    for (const u of [student, parent, driver, staff]) {
      const res = await overview(u.token);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('NOT_AUTHORISED');
    }

    // Anonymous is still 401.
    expect((await request(app.getHttpServer()).get('/api/v1/school/overview')).status).toBe(401);
  });
});
