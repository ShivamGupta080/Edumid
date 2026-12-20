import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-79 (security, D-76 sweep surface): the complaints / C44-SLA routes were
 * gated by `@RequireScope('client')` ONLY (and the ops controller by no scope
 * decorator at all), while every client-scoped role — student, parent, teacher,
 * staff, driver — carries a `client` claim:
 *
 *   GET /complaints              — returned EVERY complaint of the school,
 *                                  INCLUDING `detail` (the grievance body).
 *   GET /complaints/:id          — returned any school complaint + its full
 *                                  complaint_events history (manager notes);
 *                                  detail()/loadOwn() are TENANT-scoped only.
 *   GET /complaints/sla/report   — school-wide SLA aggregate + escalation notes.
 *   GET /ops/sla/report          — same ledger incl. `escalation_history`, on a
 *                                  controller with no scope decorator.
 *   POST /ops/complaints/:id/sla/pause | /resume
 *                                — tenant-only, so any school token could stop a
 *                                  C44 timer on any complaint of the school.
 *
 * Contract (raise() docstring: "they may RAISE and VIEW their own, never handle
 * others'"): a non-manager sees ONLY its own complaints; the school ledger and
 * the C44 timers belong to the management set. The fix keeps the school-wide
 * view for COMPLAINT_MANAGE_ROLES (+ Super Admin), narrows every other role to
 * its own rows on list AND detail, and makes the SLA report / timers
 * manager-only. None of these routes has a shipped non-manager consumer (mobile
 * only POSTs /complaints; the school console uses /school/complaints, a
 * different module).
 */
describe('Complaints read-access role gate (D-79)', () => {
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
  let driver: { token: string; userId: string };
  let teacherComplaintId: string;
  let studentComplaintId: string;
  let parentComplaintId: string;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });

    // One world for the whole file: a unique vendor + school, seven roles, and a
    // complaint raised by each of teacher / student / parent.
    const tag = `d79-${Date.now()}`;
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active') RETURNING id`,
      [tag, 'D-79 Vendor'],
    );
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [tag, 'D-79 Test School', v.rows[0].id],
    );
    const clientId = c.rows[0].id as string;

    const roleId = async (key: string) =>
      (await pool.query('SELECT id FROM roles WHERE key = $1', [key])).rows[0].id as string;

    const seedUser = async (roleKey: string) => {
      const email = uniqueEmail(roleKey);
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
    driver = await seedUser('driver');

    const seedComplaint = async (raisedBy: string, subject: string) =>
      (
        await pool.query(
          `INSERT INTO complaints (id, client_id, subject, detail, status, raised_by, priority, reopen_count)
           VALUES ($1,$2,$3,$4,'open',$5,'Medium',0) RETURNING id`,
          [randomUUID(), clientId, subject, `${subject} private detail`, raisedBy],
        )
      ).rows[0].id as string;

    teacherComplaintId = await seedComplaint(teacher.userId, 'T-GRIEVANCE');
    studentComplaintId = await seedComplaint(student.userId, 'S-GRIEVANCE');
    parentComplaintId = await seedComplaint(parent.userId, 'P-GRIEVANCE');
  });

  afterAll(async () => { await app.close(); await pool.end(); });

  const get = (path: string, token?: string) => {
    const r = request(app.getHttpServer()).get(path);
    return token ? r.set('Authorization', `Bearer ${token}`) : r;
  };
  const ids = (body: any): string[] => (body?.data ?? []).map((c: any) => c.id);

  // ── list(): managers keep the school ledger ──────────────────────────────

  it('school_admin sees the WHOLE school ledger (control: no over-block)', async () => {
    const res = await get('/api/v1/complaints', admin.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(expect.arrayContaining([teacherComplaintId, studentComplaintId, parentComplaintId]));
  });

  it('school_coordinator (a manager role) sees the whole school ledger (control)', async () => {
    const res = await get('/api/v1/complaints', coordinator.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(expect.arrayContaining([teacherComplaintId, studentComplaintId, parentComplaintId]));
  });

  it('vice_principal (a manager role) sees the whole school ledger (control)', async () => {
    const res = await get('/api/v1/complaints', vp.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(expect.arrayContaining([teacherComplaintId, studentComplaintId, parentComplaintId]));
  });

  // ── list(): everyone else is narrowed to their OWN rows ──────────────────

  it('a STUDENT sees only their OWN complaints, never another raiser\'s', async () => {
    const res = await get('/api/v1/complaints', student.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual([studentComplaintId]);
    expect(JSON.stringify(res.body)).not.toContain('T-GRIEVANCE');
  });

  it('a PARENT sees exactly their OWN complaint', async () => {
    const res = await get('/api/v1/complaints', parent.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual([parentComplaintId]);
  });

  it('a TEACHER sees only their OWN complaint', async () => {
    const res = await get('/api/v1/complaints', teacher.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual([teacherComplaintId]);
  });

  it('STAFF and DRIVER (no own rows) get an empty ledger, not the school ledger', async () => {
    const s = await get('/api/v1/complaints', staff.token);
    expect(s.status).toBe(200);
    expect(ids(s.body)).toEqual([]);
    const d = await get('/api/v1/complaints', driver.token);
    expect(d.status).toBe(200);
    expect(ids(d.body)).toEqual([]);
  });

  // ── detail(): own row or manager, same rule as the list ──────────────────

  it('a STUDENT cannot read another raiser\'s complaint detail (404, no oracle)', async () => {
    const res = await get(`/api/v1/complaints/${teacherComplaintId}`, student.token);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('COMPLAINT_NOT_FOUND');
  });

  it('a PARENT cannot read another raiser\'s complaint detail (404)', async () => {
    const res = await get(`/api/v1/complaints/${studentComplaintId}`, parent.token);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('COMPLAINT_NOT_FOUND');
  });

  it('a STUDENT still reads their OWN complaint detail + history (control)', async () => {
    const res = await get(`/api/v1/complaints/${studentComplaintId}`, student.token);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(studentComplaintId);
    expect(Array.isArray(res.body.data.history)).toBe(true);
  });

  it('school_admin reads any school complaint detail (control)', async () => {
    const res = await get(`/api/v1/complaints/${teacherComplaintId}`, admin.token);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(teacherComplaintId);
  });

  // ── C44 SLA surfaces ─────────────────────────────────────────────────────

  it('school_admin reads the module SLA report (control)', async () => {
    const res = await get('/api/v1/complaints/sla/report', admin.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toContain(teacherComplaintId);
  });

  it('a STUDENT cannot read the school-wide module SLA report (403)', async () => {
    const res = await get('/api/v1/complaints/sla/report', student.token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a TEACHER cannot read the school-wide module SLA report (403)', async () => {
    const res = await get('/api/v1/complaints/sla/report', teacher.token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('school_admin reads the ops SLA ledger (control)', async () => {
    const res = await get('/api/v1/ops/sla/report', admin.token);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toContain(teacherComplaintId);
  });

  it('a STUDENT cannot read the ops SLA ledger incl. escalation history (403)', async () => {
    const res = await get('/api/v1/ops/sla/report', student.token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('a STUDENT cannot pause an SLA timer (403)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/ops/complaints/${studentComplaintId}/sla/pause`)
      .set('Authorization', `Bearer ${student.token}`)
      .send({ reason: 'not mine to pause' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('school_admin can still pause an SLA timer with a recorded reason (control)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/ops/complaints/${teacherComplaintId}/sla/pause`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ reason: 'awaiting customer information' });
    expect([200, 201]).toContain(res.status);
  });

  it('anon → 401 on every read route', async () => {
    expect((await get('/api/v1/complaints')).status).toBe(401);
    expect((await get('/api/v1/complaints/sla/report')).status).toBe(401);
    expect((await get('/api/v1/ops/sla/report')).status).toBe(401);
  });
});
