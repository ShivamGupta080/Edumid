import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * Teacher console (e2e) — D-74.
 *
 * The `teacher` module was the LAST role console with ZERO coverage at both
 * tiers: 13 routes, no `*.spec.ts` in the module and no e2e spec hitting
 * `/teacher/`. It is a core ID-card surface (K1 teacher verification, the proof
 * queue, the correction first-approval leg, and the school ticket list), so the
 * whole console had never been exercised through the real HTTP stack.
 *
 * Two things a mock cannot prove are asserted here:
 *   1. TENANT ISOLATION — every queue is bounded by the caller's `client_id`,
 *      and the roster is bounded by BOTH the caller's `user_classes` and their
 *      `client_id`, so school B's students/proofs never appear in school A.
 *   2. CONSOLE AUTHORIZATION — these routes are school-wide reads, so they must
 *      be reachable only by a role that holds the corresponding permission
 *      (teacher / principal / coordinator / VP). A `student` or `parent` token
 *      is client-scoped too, and without a permission gate it reaches every
 *      queue and the school's pending correction list — other students' PII.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('Teacher console (e2e) — D-74', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  const made = {
    vendors: [] as string[],
    clients: [] as string[],
    users: [] as string[],
    projects: [] as string[],
    classes: [] as string[],
    students: [] as string[],
    proofs: [] as string[],
    corrections: [] as string[],
    complaints: [] as string[],
  };

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({
      connectionString: process.env.DATABASE_URL || 'postgres://edumid:edumid@localhost:5432/edumid',
    });
  });

  afterAll(async () => {
    const q = (sql: string, params: unknown[]) => pool.query(sql, params).catch(() => undefined);
    if (made.complaints.length) await q('DELETE FROM complaints WHERE id = ANY($1::uuid[])', [made.complaints]);
    if (made.corrections.length)
      await q('DELETE FROM correction_requests WHERE id = ANY($1::uuid[])', [made.corrections]);
    if (made.proofs.length) await q('DELETE FROM proofs WHERE id = ANY($1::uuid[])', [made.proofs]);
    if (made.students.length) await q('DELETE FROM students WHERE id = ANY($1::uuid[])', [made.students]);
    if (made.users.length) await q('DELETE FROM user_classes WHERE user_id = ANY($1::uuid[])', [made.users]);
    if (made.classes.length) await q('DELETE FROM classes WHERE id = ANY($1::uuid[])', [made.classes]);
    if (made.projects.length) await q('DELETE FROM projects WHERE id = ANY($1::uuid[])', [made.projects]);
    if (made.users.length) {
      await q('DELETE FROM user_roles WHERE user_id = ANY($1::uuid[])', [made.users]);
      await q('DELETE FROM users WHERE id = ANY($1::uuid[])', [made.users]);
    }
    if (made.clients.length) await q('DELETE FROM clients WHERE id = ANY($1::uuid[])', [made.clients]);
    if (made.vendors.length) await q('DELETE FROM vendors WHERE id = ANY($1::uuid[])', [made.vendors]);
    await app.close();
    await pool.end();
  });

  let seq = 0;
  const tag = () => `${Date.now().toString(36).slice(-5)}${(++seq).toString(36)}`;

  async function seedVendor(): Promise<string> {
    const code = `mID74${tag()}`.slice(0, 24);
    const r = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'main_vendor','active') RETURNING id`,
      [code, `D74 vendor ${code}`],
    );
    made.vendors.push(r.rows[0].id);
    return r.rows[0].id as string;
  }

  async function seedClient(vendorId: string, label: string): Promise<{ id: string; code: string }> {
    const code = `D74${label}${tag()}`.slice(0, 24);
    const r = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [code, `D74 School ${label} ${code}`, vendorId],
    );
    made.clients.push(r.rows[0].id);
    return { id: r.rows[0].id as string, code };
  }

  async function seedUser(clientId: string, roleKey: string) {
    const email = uniqueEmail(`d74${roleKey}`);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status,
                          email_verified, phone_verified, owner_vendor_id, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,NULL,$5) RETURNING id`,
      [email, uniquePhone(), hash, `D74 ${roleKey}`, clientId],
    );
    const userId = u.rows[0].id as string;
    made.users.push(userId);
    const role = await pool.query('SELECT id FROM roles WHERE key = $1', [roleKey]);
    expect(role.rows[0]?.id).toBeTruthy();
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2)', [userId, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(login.status).toBe(200);
    return { token: login.body.accessToken as string, userId, email };
  }

  // ── The two campuses this suite compares ──────────────────────────────────
  let schoolA: { id: string; code: string };
  let schoolB: { id: string; code: string };
  let teacherA: { token: string; userId: string };
  let studentA: { token: string; userId: string };
  let parentA: { token: string; userId: string };
  let classA = '';
  let classB = '';
  let admissionA = '';
  let admissionB = '';
  let proofA = '';
  let proofB = '';
  let correctionA = '';
  let complaintA = '';
  let teacherC: { token: string; userId: string };

  beforeAll(async () => {
    const vendor = await seedVendor();
    schoolA = await seedClient(vendor, 'A');
    schoolB = await seedClient(vendor, 'B');

    teacherA = await seedUser(schoolA.id, 'teacher');
    const teacherB = await seedUser(schoolB.id, 'teacher');
    // teacherC has NO user_classes — proves class scoping, not an open roster.
    teacherC = await seedUser(schoolA.id, 'teacher');
    studentA = await seedUser(schoolA.id, 'student');
    parentA = await seedUser(schoolA.id, 'parent');

    // Projects own the classes (classes.project_id is NOT NULL).
    const pA = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [schoolA.id, `D74 project A ${tag()}`, teacherA.userId],
    );
    made.projects.push(pA.rows[0].id);
    const pB = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [schoolB.id, `D74 project B ${tag()}`, teacherB.userId],
    );
    made.projects.push(pB.rows[0].id);

    const cA = await pool.query(
      `INSERT INTO classes (project_id, name) VALUES ($1,$2) RETURNING id`,
      [pA.rows[0].id, `D74 5A ${tag()}`],
    );
    made.classes.push(cA.rows[0].id);
    classA = cA.rows[0].id;
    const cB = await pool.query(
      `INSERT INTO classes (project_id, name) VALUES ($1,$2) RETURNING id`,
      [pB.rows[0].id, `D74 6B ${tag()}`],
    );
    made.classes.push(cB.rows[0].id);
    classB = cB.rows[0].id;

    // The teacher's assignment — the roster is scoped by THIS table.
    await pool.query('INSERT INTO user_classes (user_id, class_id) VALUES ($1,$2)', [teacherA.userId, classA]);
    await pool.query('INSERT INTO user_classes (user_id, class_id) VALUES ($1,$2)', [teacherB.userId, classB]);

    admissionA = `D74A${tag()}`;
    const sA = await pool.query(
      `INSERT INTO students (client_id, class_id, admission_no, roll_no, full_name, profile)
       VALUES ($1,$2,$3,7,$4,'{}'::jsonb) RETURNING id`,
      [schoolA.id, classA, admissionA, `D74 Student A ${tag()}`],
    );
    made.students.push(sA.rows[0].id);
    admissionB = `D74B${tag()}`;
    const sB = await pool.query(
      `INSERT INTO students (client_id, class_id, admission_no, roll_no, full_name, profile)
       VALUES ($1,$2,$3,9,$4,'{}'::jsonb) RETURNING id`,
      [schoolB.id, classB, admissionB, `D74 Student B ${tag()}`],
    );
    made.students.push(sB.rows[0].id);

    // A proof awaiting teacher verification in each campus.
    const prA = await pool.query(
      `INSERT INTO proofs (project_id, version, status) VALUES ($1,1,'sent') RETURNING id`,
      [pA.rows[0].id],
    );
    made.proofs.push(prA.rows[0].id);
    proofA = prA.rows[0].id;
    const prB = await pool.query(
      `INSERT INTO proofs (project_id, version, status) VALUES ($1,1,'sent') RETURNING id`,
      [pB.rows[0].id],
    );
    made.proofs.push(prB.rows[0].id);
    proofB = prB.rows[0].id;

    // A pending correction (school A only) — the PII the exposure leaked.
    const cr = await pool.query(
      `INSERT INTO correction_requests (student_id, class_id, client_id, field, old_value, new_value,
                                        raised_by, raised_by_role, status)
       VALUES ($1,$2,$3,'full_name',$4,$5,$6,'parent','pending') RETURNING id`,
      [sA.rows[0].id, classA, schoolA.id, 'Old Name D74', 'New Name D74', parentA.userId],
    );
    made.corrections.push(cr.rows[0].id);
    correctionA = cr.rows[0].id;

    const cp = await pool.query(
      `INSERT INTO complaints (client_id, subject, status, priority, raised_by)
       VALUES ($1,$2,'open','Medium',$3) RETURNING id`,
      [schoolA.id, `D74 complaint ${tag()}`, teacherA.userId],
    );
    made.complaints.push(cp.rows[0].id);
    complaintA = cp.rows[0].id;
  }, 120000);

  const get = (path: string, token?: string) => {
    const r = request(app.getHttpServer()).get(`/api/v1/teacher${path}`);
    return token ? r.set('Authorization', `Bearer ${token}`) : r;
  };

  // ── Teacher: the console works ────────────────────────────────────────────
  it('GET /teacher/profile returns the caller’s own account', async () => {
    const res = await get('/profile', teacherA.token);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(teacherA.userId);
    expect(res.body.data.role).toBe('teacher');
  });

  it('GET /teacher/classes returns the teacher’s own classes only', async () => {
    const res = await get('/classes', teacherA.token);
    expect(res.status).toBe(200);
    const ids = (res.body.data as Array<{ id: string }>).map((c) => c.id);
    expect(ids).toContain(classA);
    expect(ids).not.toContain(classB);
  });

  it('GET /teacher/students returns the roster of the teacher’s own classes only', async () => {
    const res = await get('/students', teacherA.token);
    expect(res.status).toBe(200);
    const admissions = (res.body.data as Array<{ admissionNo: string }>).map((s) => s.admissionNo);
    expect(admissions).toContain(admissionA);
    expect(admissions).not.toContain(admissionB);
  });

  it('GET /teacher/verify-queue lists this campus’s sent proofs and no other campus’s', async () => {
    const res = await get('/verify-queue', teacherA.token);
    expect(res.status).toBe(200);
    const ids = (res.body.data as Array<{ id: string }>).map((p) => p.id);
    expect(ids).toContain(proofA);
    expect(ids).not.toContain(proofB);
  });

  it('GET /teacher/proof-queue lists this campus’s proofs', async () => {
    const res = await get('/proof-queue', teacherA.token);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(JSON.stringify(res.body.data)).toContain(proofA);
    expect(JSON.stringify(res.body.data)).not.toContain(proofB);
  });

  it('GET /teacher/corrections lists the campus pending corrections', async () => {
    const res = await get('/corrections', teacherA.token);
    expect(res.status).toBe(200);
    const ids = (res.body.data as Array<{ id: string }>).map((c) => c.id);
    expect(ids).toContain(correctionA);
  });

  it('GET /teacher/tickets lists the campus complaints', async () => {
    const res = await get('/tickets', teacherA.token);
    expect(res.status).toBe(200);
    const ids = (res.body.data as Array<{ id: string }>).map((c) => c.id);
    expect(ids).toContain(complaintA);
  });

  it('GET /teacher/reprint-queue answers 200 with an array', async () => {
    const res = await get('/reprint-queue', teacherA.token);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  // ── New routes: attendance/classes + products ──
  it('GET /teacher/attendance/classes lists the teacher’s own assignable classes', async () => {
    const res = await get('/attendance/classes', teacherA.token);
    expect(res.status).toBe(200);
    const ids = (res.body.data as Array<{ id: string }>).map((c) => c.id);
    expect(ids).toContain(classA);
    expect(ids).not.toContain(classB);
    expect((res.body.data as any[]).every((c) => typeof c.status === 'string')).toBe(true);
  });

  it('GET /teacher/attendance/classes is 200 + [] when the teacher has no assigned class', async () => {
    const res = await get('/attendance/classes', teacherC.token);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('GET /teacher/products answers 200 with the honest empty shape', async () => {
    const res = await get('/products', teacherA.token);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta).toEqual({ available: false, reason: 'no-products-table' });
  });

  it('GET /teacher/students is 200 + [] for a teacher with no assigned class — no roster leak', async () => {
    const res = await get('/students', teacherC.token);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('GET /teacher/notifications answers the caller’s own inbox envelope', async () => {
    const res = await get('/notifications', teacherA.token);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.notifications)).toBe(true);
    expect(typeof res.body.data.unread).toBe('number');
  });

  it.each(['/subjects', '/timetable', '/deadlines', '/social-cards'])(
    'GET /teacher%s is an HONEST EMPTY (meta.available = false), never fake data',
    async (path) => {
      const res = await get(path, teacherA.token);
      expect(res.status).toBe(200);
      expect(res.body.meta?.available).toBe(false);
      expect(res.body.data).toEqual([]);
    },
  );

  // ── Unauthenticated ───────────────────────────────────────────────────────
  it.each(['/students', '/proof-queue', '/corrections', '/tickets'])(
    'GET /teacher%s without a token is a 401',
    async (path) => {
      const res = await get(path);
      expect(res.status).toBe(401);
    },
  );

  // ── The authorization boundary: these are SCHOOL-WIDE reads ───────────────
  // A student/parent token is client-scoped too, so without a permission gate
  // it reads every queue plus other students' pending correction PII.
  it.each(['/students', '/verify-queue', '/proof-queue', '/reprint-queue', '/corrections', '/tickets'])(
    'GET /teacher%s with a STUDENT token is a 403 (not the campus roster/queues)',
    async (path) => {
      const res = await get(path, studentA.token);
      expect(res.status).toBe(403);
      expect(res.body).not.toHaveProperty('data');
    },
  );

  it.each(['/students', '/proof-queue', '/corrections', '/tickets'])(
    'GET /teacher%s with a PARENT token is a 403',
    async (path) => {
      const res = await get(path, parentA.token);
      expect(res.status).toBe(403);
    },
  );

  it('a foreign proof id never leaks through the verify queue', async () => {
    expect(UUID_RE.test(proofB)).toBe(true);
    const res = await get('/verify-queue', teacherA.token);
    expect(JSON.stringify(res.body)).not.toContain(proofB);
  });
});
