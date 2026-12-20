import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-87 (security, D-76/D-79 class): `GET /school/complaints`
 * (SchoolDataController -> SchoolDataService.complaints) carried
 * `@RequireScope('client')` ONLY and the service applied no role gate and no
 * own-row filter — `WHERE client_id = ANY(...)` returned EVERY complaint of
 * the school, INCLUDING the free-text `detail` grievance body.
 *
 * This is a DIFFERENT module from the `/complaints` routes D-79 gated: the
 * school console (owner/principal/coordinator screens) reads
 * `/school/complaints` (`mobile/lib/api.dart:629 schoolComplaints`), and the
 * D-79 spec header records it as "a different module". D-79 therefore did not
 * cover it.
 *
 * Caller matrix (grep of mobile/lib + web/src): ONLY school-authority apps
 * call `schoolComplaints()` — `coordinator_screens.dart:181,1341`,
 * `owner_screens.dart:340,1205`. No student / parent / teacher / staff /
 * driver screen reads this ledger. So the fix is the school-wide-read gate
 * the sibling routes already use (`assertAdminOrCoordinator`), not an
 * own-row narrowing with no consumer.
 *
 * Contract: managers (school_admin, super_principal, admin, vice_principal,
 * school_coordinator; + super_admin bypass) keep the whole ledger; every
 * other client-scoped role is refused (403), never handed the grievance body.
 */
describe('School complaints read-access role gate (D-87)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  let admin: { token: string; userId: string };
  let coordinator: { token: string; userId: string };
  let vp: { token: string; userId: string };
  let teacher: { token: string; userId: string };
  let student: { token: string; userId: string };
  let parent: { token: string; userId: string };
  let staff: { token: string; userId: string };
  let teacherComplaintId: string;
  let studentComplaintId: string;
  let clientId: string;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });

    const tag = `d87-${Date.now()}`;
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active') RETURNING id`,
      [tag, 'D-87 Vendor'],
    );
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [tag, 'D-87 Test School', v.rows[0].id],
    );
    clientId = c.rows[0].id as string;

    const roleId = async (key: string) =>
      (await pool.query('SELECT id FROM roles WHERE key = $1', [key])).rows[0].id as string;

    const seedUser = async (roleKey: string) => {
      const email = uniqueEmail(`d87-${roleKey}`);
      const u = await pool.query(
        `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
         VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
        [email, uniquePhone(), await argon2.hash(password), roleKey, clientId],
      );
      const userId = u.rows[0].id as string;
      await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
        userId,
        await roleId(roleKey),
      ]);
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
      const token = login.body?.accessToken as string | undefined;
      if (!token) throw new Error(`seedUser(${roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
      return { token, userId };
    };

    admin = await seedUser('school_admin');
    coordinator = await seedUser('school_coordinator');
    vp = await seedUser('vice_principal');
    teacher = await seedUser('teacher');
    student = await seedUser('student');
    parent = await seedUser('parent');
    staff = await seedUser('staff');

    const seedComplaint = async (raisedBy: string, subject: string) =>
      (
        await pool.query(
          `INSERT INTO complaints (id, client_id, subject, detail, status, raised_by, priority, reopen_count)
           VALUES ($1,$2,$3,$4,'open',$5,'Medium',0) RETURNING id`,
          [randomUUID(), clientId, subject, `${subject} private grievance detail`, raisedBy],
        )
      ).rows[0].id as string;

    teacherComplaintId = await seedComplaint(teacher.userId, 'D87-T-GRIEVANCE');
    studentComplaintId = await seedComplaint(student.userId, 'D87-S-GRIEVANCE');
  });

  afterAll(async () => {
    // FK-ordered cleanup of ONLY the rows this run created (client delete
    // cascades users/roles/complaints through the client_id relation).
    if (clientId) {
      await pool.query('DELETE FROM complaints WHERE client_id = $1', [clientId]);
      await pool.query(
        `DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = $1)`,
        [clientId],
      );
      await pool.query('DELETE FROM users WHERE client_id = $1', [clientId]);
      await pool.query('DELETE FROM clients WHERE id = $1', [clientId]);
    }
    await app.close();
    await pool.end();
  });

  const get = (path: string, token?: string) => {
    const r = request(app.getHttpServer()).get(path);
    return token ? r.set('Authorization', `Bearer ${token}`) : r;
  };
  const ids = (body: any): string[] => (body?.data ?? []).map((c: any) => c.id);

  // ── managers keep the school ledger (controls: no over-block) ────────────

  it('school_admin sees the WHOLE school grievance ledger (control)', async () => {
    const res = await get('/api/v1/school/complaints', admin.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(expect.arrayContaining([teacherComplaintId, studentComplaintId]));
  });

  it('school_coordinator (manager role, a shipped caller) sees the ledger (control)', async () => {
    const res = await get('/api/v1/school/complaints', coordinator.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(expect.arrayContaining([teacherComplaintId, studentComplaintId]));
  });

  it('vice_principal (manager role) sees the ledger (control)', async () => {
    const res = await get('/api/v1/school/complaints', vp.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(expect.arrayContaining([teacherComplaintId, studentComplaintId]));
  });

  // ── every non-authority client-scoped role is refused ───────────────────

  it('a STUDENT is refused the school grievance ledger (403, no detail leak)', async () => {
    const res = await get('/api/v1/school/complaints', student.token);
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).not.toContain('D87-T-GRIEVANCE');
  });

  it('a PARENT is refused the school grievance ledger (403)', async () => {
    const res = await get('/api/v1/school/complaints', parent.token);
    expect(res.status).toBe(403);
  });

  it('a TEACHER is refused the school grievance ledger (403)', async () => {
    const res = await get('/api/v1/school/complaints', teacher.token);
    expect(res.status).toBe(403);
  });

  it('STAFF is refused the school grievance ledger (403)', async () => {
    const res = await get('/api/v1/school/complaints', staff.token);
    expect(res.status).toBe(403);
  });

  it('an anonymous caller gets 401 (control)', async () => {
    const res = await get('/api/v1/school/complaints');
    expect(res.status).toBe(401);
  });
});
