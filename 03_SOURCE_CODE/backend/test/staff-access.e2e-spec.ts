import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-75 (security): the staff module's school-wide reads were gated by
 * `@RequireScope('client')` ONLY. Every client-scoped role — including
 * `student`, `parent` and `teacher` — carries a `client` claim, so any of them
 * could read
 *   GET /api/staff/wallet            — the SCHOOL's prepaid wallet balance + ledger size
 *   GET /api/staff/bus-manifest/:id  — up to 500 students of the school
 *                                      (id, name, admission_no, roll_no, class, status)
 * with a 200. `gateScan` in the same module already carries a TASK-1 role gate;
 * these two did not, so the staff module enforced the role in one place and
 * forgot it in two.
 *
 * The allow-list is the SAME one `gateScan` uses (staff + school authorities),
 * so the module keeps ONE policy. The controls below pin that the gate is not
 * over-blocking: `staff` and `school_admin` still read both routes.
 */
describe('Staff module role gate (D-75)', () => {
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

  /** A unique vendor + school (the `clients.school_code` partial UNIQUE index is live-only). */
  async function seedSchool(tag: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`${tag}-${Date.now()}`, `V ${tag}`],
    );
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-${Date.now()}`, 'D-75 Test School', v.rows[0].id],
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

  /** students.class_id has an FK → classes.id, and classes → projects, so seed a real class. */
  async function seedClass(clientId: string, createdBy: string) {
    const pr = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,'D75 P','student_id','active',$2) RETURNING id`,
      [clientId, createdBy],
    );
    const classId = randomUUID();
    await pool.query(
      `INSERT INTO classes (id, project_id, name, class_scope) VALUES ($1,$2,'Class 7-B','class')`,
      [classId, pr.rows[0].id],
    );
    const s = await pool.query(
      `INSERT INTO students (client_id, class_id, admission_no, roll_no, full_name, profile, custom_fields)
       VALUES ($1,$2,$3,7,'D75 Student',$4,'{}') RETURNING id`,
      [clientId, classId, `D75-${Date.now()}`, JSON.stringify({ class_name: 'Class 7-B' })],
    );
    return { classId, studentId: s.rows[0].id as string };
  }

  it('staff still reads the school wallet (control: no over-block)', async () => {
    const clientId = await seedSchool('stf1');
    const { token } = await seedUser(clientId, 'staff');
    const res = await request(app.getHttpServer())
      .get('/api/v1/staff/wallet').set('Authorization', `Bearer ${token}`);
    // 200 with a wallet row, or an honest empty (no-wallet-for-school) — both are authorized reads.
    expect(res.status).toBe(200);
  });

  it('school_admin (Principal) still reads the school wallet (control)', async () => {
    const clientId = await seedSchool('stf2');
    const { token } = await seedUser(clientId, 'school_admin');
    const res = await request(app.getHttpServer())
      .get('/api/v1/staff/wallet').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('staff still reads a route boarding manifest (control)', async () => {
    const clientId = await seedSchool('stf3');
    const { token, userId } = await seedUser(clientId, 'staff');
    const { classId } = await seedClass(clientId, userId);
    const res = await request(app.getHttpServer())
      .get(`/api/v1/staff/bus-manifest/${classId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.route_resolved_as).toBe('class');
    expect(res.body.data.students.length).toBeGreaterThan(0);
  });

  it('a STUDENT token cannot read the school wallet (403)', async () => {
    const clientId = await seedSchool('stf4');
    const { token } = await seedUser(clientId, 'student');
    const res = await request(app.getHttpServer())
      .get('/api/v1/staff/wallet').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a PARENT token cannot read the school wallet (403)', async () => {
    const clientId = await seedSchool('stf5');
    const { token } = await seedUser(clientId, 'parent');
    const res = await request(app.getHttpServer())
      .get('/api/v1/staff/wallet').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a STUDENT token cannot read the school roster through bus-manifest (403)', async () => {
    const clientId = await seedSchool('stf6');
    const { token, userId } = await seedUser(clientId, 'student');
    const { classId } = await seedClass(clientId, userId);
    const res = await request(app.getHttpServer())
      .get(`/api/v1/staff/bus-manifest/${classId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a PARENT token cannot read the school roster through bus-manifest (403)', async () => {
    const clientId = await seedSchool('stf7');
    const { token, userId } = await seedUser(clientId, 'parent');
    const { classId } = await seedClass(clientId, userId);
    const res = await request(app.getHttpServer())
      .get(`/api/v1/staff/bus-manifest/${classId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a TEACHER token cannot read the school roster through bus-manifest (403)', async () => {
    const clientId = await seedSchool('stf8');
    const { token, userId } = await seedUser(clientId, 'teacher');
    const { classId } = await seedClass(clientId, userId);
    const res = await request(app.getHttpServer())
      .get(`/api/v1/staff/bus-manifest/${classId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('anon → 401 on both routes', async () => {
    const w = await request(app.getHttpServer()).get('/api/v1/staff/wallet');
    expect(w.status).toBe(401);
    const m = await request(app.getHttpServer()).get(`/api/v1/staff/bus-manifest/${randomUUID()}`);
    expect(m.status).toBe(401);
  });
});
