import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-101 (security — D-84/D-85/D-86/D-82/D-75 class, same module): three
 * `school-data` READ routes carried `@RequireScope('client')` and nothing else,
 * so every client-scoped role (student / parent / driver included) read them:
 *
 *   GET /school/classes                — every class of the school + its
 *                                        `studentCount` (school-wide roster shape)
 *   GET /school/classes/:id/impact     — a uuid guard + campus scope, no role
 *                                        predicate (a class-existence probe for
 *                                        any client-scoped token)
 *   GET /school/projects               — the campus's design/template inventory
 *
 * Caller matrix (grep `mobile/lib` + `web/src`, not guessed):
 *   /school/classes   → principal (principal_app, principal_addclass,
 *                       principal_extras, principal_forms, principal_members,
 *                       principal_ops, principal_quick_flows, notice_compose),
 *                       the principal+VP shell (school_app.dart:456),
 *                       coordinator (coordinator_screens.dart:174,736),
 *                       owner (owner_screens.dart:688), TEACHER
 *                       (teacher_app.dart:295, teacher_ops.dart:68,2155,
 *                       teacher_screens.dart:1328), STAFF
 *                       (staff_screens.dart:534 — a class count),
 *                       web school console (web/src/lib/api.ts:532,990).
 *   classImpact       → the Principal's delete confirmation only
 *                       (principal_addclass.dart:117); the gate is the school-OFFICE
 *                       set, so the VP/Coordinator (who already read the class list)
 *                       keep it — the write side uses the tighter admin-manage set.
 *   /school/projects  → the principal+VP shell (school_live.dart:55) and the
 *                       Super Principal app (sp_live.dart:849); the Owner tile reads
 *                       the cross-campus `GET /projects`, NOT this route.
 *   student / parent / driver → ZERO callers of any of the three.
 *   `super_admin` (Owner) is NOT in the allow-list — it is admitted by the
 *   `isSuperAdmin()` bypass, and is pinned by a control test so a bypass change
 *   cannot silently 403 the Owner app.
 *
 * So the allow-list is derived from the real consumers: `classes` keeps
 * teacher + staff (a blanket school-authority gate would break the teacher and
 * staff home screens — the D-86 lesson), while `classImpact` and `projects`
 * are school-office only. Student / parent / driver are the leak.
 */
describe('school-data class/project reads are not readable by every client-scoped role (D-101)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  let clientId = '';
  let foreignClientId = '';
  let classId = '';
  let foreignClassId = '';
  const tokens: Record<string, string> = {};
  const userIds: string[] = [];
  let vendorId = '';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });

    // One school + one project + one class + one FOREIGN class: one shared world.
    // `vendors.vendor_code` / `clients.school_code` are varchar(24) — keep the tag short.
    const tag = `D101${String(Date.now()).slice(-9)}`;
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [tag, `V ${tag}`],
    );
    vendorId = v.rows[0].id as string;
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-S`, 'D-101 Test School', vendorId],
    );
    clientId = c.rows[0].id as string;

    const admin = await seedUser('school_admin');
    const project = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [clientId, 'D-101 Project', admin.userId],
    );
    const cls = await pool.query(
      `INSERT INTO classes (project_id, name, class_scope) VALUES ($1,$2,'school') RETURNING id`,
      [project.rows[0].id, 'D-101 Class A'],
    );
    classId = cls.rows[0].id as string;

    // A class belonging to ANOTHER school — proves the campus scope still holds
    // (a cross-tenant id must answer 404, never the impact of a foreign class).
    const c2 = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-F`, 'D-101 Foreign School', vendorId],
    );
    foreignClientId = c2.rows[0].id as string;
    const p2 = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [c2.rows[0].id, 'D-101 Foreign Project', admin.userId],
    );
    const cls2 = await pool.query(
      `INSERT INTO classes (project_id, name, class_scope) VALUES ($1,$2,'school') RETURNING id`,
      [p2.rows[0].id, 'FOREIGN Class'],
    );
    foreignClassId = cls2.rows[0].id as string;

    for (const role of ['vice_principal', 'school_coordinator', 'teacher', 'staff', 'student', 'parent', 'driver', 'super_admin']) {
      await seedUser(role);
    }
    tokens.school_admin = admin.token;
  });

  afterAll(async () => {
    // Cleanup FIRST, then close the app/pool. Scope every delete to THIS run's own
    // uuids — a `name LIKE 'D-101%'` sweep also matches rows a previously failed
    // run left behind and then trips their FK.
    // FK order: classes → projects (projects.created_by → users) → users → clients
    // (users.client_id → clients) → vendors (clients.owner_vendor_id → vendors).
    try {
      const mine = [clientId, foreignClientId].filter(Boolean);
      if (mine.length) {
        await pool.query('DELETE FROM classes WHERE project_id IN (SELECT id FROM projects WHERE client_id = ANY($1::uuid[]))', [mine]);
        await pool.query('DELETE FROM projects WHERE client_id = ANY($1::uuid[])', [mine]);
        await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = ANY($1::uuid[]))', [mine]);
        await pool.query('DELETE FROM users WHERE client_id = ANY($1::uuid[])', [mine]);
        await pool.query('DELETE FROM clients WHERE id = ANY($1::uuid[])', [mine]);
      }
      if (vendorId) await pool.query('DELETE FROM vendors WHERE id = $1', [vendorId]);
    } finally {
      await app.close();
      await pool.end();
    }
  });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  async function seedUser(roleKey: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, owner_vendor_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, clientId, vendorId],
    );
    const userId = u.rows[0].id as string;
    userIds.push(userId);
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const token = login.body?.accessToken as string | undefined;
    if (!token) throw new Error(`seedUser(${roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
    tokens[roleKey] = token;
    return { token, userId };
  }

  const get = (token: string, path: string) =>
    request(app.getHttpServer()).get(path).set('Authorization', `Bearer ${token}`);

  it('CONTROLS: Principal, Vice Principal and Coordinator keep all three reads', async () => {
    for (const role of ['school_admin', 'vice_principal', 'school_coordinator']) {
      const classes = await get(tokens[role], '/api/v1/school/classes');
      expect(classes.status).toBe(200);
      const row = (classes.body.data as any[]).find((x) => x.id === classId);
      expect(row).toBeDefined();
      expect(row.studentCount).toBe(0);

      const impact = await get(tokens[role], `/api/v1/school/classes/${classId}/impact`);
      expect(impact.status).toBe(200);
      expect(impact.body.data.studentCount).toBe(0);

      const projects = await get(tokens[role], '/api/v1/school/projects');
      expect(projects.status).toBe(200);
      expect(Array.isArray(projects.body.data)).toBe(true);
    }
  });

  it('CONTROLS: teacher and staff keep /school/classes (their home screens count classes)', async () => {
    for (const role of ['teacher', 'staff']) {
      const res = await get(tokens[role], '/api/v1/school/classes');
      expect(res.status).toBe(200);
      expect((res.body.data as any[]).some((x) => x.id === classId)).toBe(true);
    }
  });

  it('CONTROLS: the Owner (super_admin, outside the allow-list) still reads via the bypass, and deleted=1 inherits the gate', async () => {
    // `super_admin` is deliberately NOT in SCHOOL_CLASSES_ROLES — it is admitted by
    // the isSuperAdmin() bypass, and the Owner app IS a shipped caller
    // (`owner_screens.dart:688`). Pin it, so a change to that bypass cannot
    // silently 403 the Owner (the run-186 failure mode).
    for (const path of ['/api/v1/school/classes', `/api/v1/school/classes/${classId}/impact`, '/api/v1/school/projects']) {
      expect((await get(tokens.super_admin, path)).status).toBe(200);
    }

    // `?deleted=1` is the SAME method (deleted class names + deletedBy/restoredBy),
    // so it must inherit the gate — pinned so a future method split cannot reopen it.
    const adminDeleted = await get(tokens.school_admin, '/api/v1/school/classes?deleted=1');
    expect(adminDeleted.status).toBe(200);
    const teacherDeleted = await get(tokens.teacher, '/api/v1/school/classes?deleted=1');
    expect(teacherDeleted.status).toBe(200);
    for (const role of ['student', 'parent', 'driver']) {
      const res = await get(tokens[role], '/api/v1/school/classes?deleted=1');
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('NOT_AUTHORISED');
    }
  });

  it('RED: teacher and staff are refused the class-deletion impact probe and the template inventory', async () => {
    for (const role of ['teacher', 'staff']) {
      const impact = await get(tokens[role], `/api/v1/school/classes/${classId}/impact`);
      expect(impact.status).toBe(403);
      expect(impact.body.code).toBe('NOT_AUTHORISED');

      // 403 outranks the uuid guard: a refused caller cannot tell a real class id
      // from a garbage one (no class-existence oracle).
      const garbage = await get(tokens[role], '/api/v1/school/classes/not-a-uuid/impact');
      expect(garbage.status).toBe(403);
      expect(garbage.body.code).toBe('NOT_AUTHORISED');

      const projects = await get(tokens[role], '/api/v1/school/projects');
      expect(projects.status).toBe(403);
      expect(projects.body.code).toBe('NOT_AUTHORISED');
    }
  });

  it('RED: student, parent and driver are refused all three reads', async () => {
    // The denial must hold for the REAL D-021 token shape: a school-provisioned
    // login carries BOTH the client claim and the school's vendor claim (run-182
    // lesson — a gate keyed on `user.vendor` would have let it through).
    const claims = JSON.parse(Buffer.from(tokens.student.split('.')[1], 'base64url').toString());
    expect(claims.role).toBe('student');
    expect(claims.client).toBe(clientId);
    expect(claims.vendor).toBe(vendorId);

    for (const role of ['student', 'parent', 'driver']) {
      for (const path of [
        '/api/v1/school/classes',
        `/api/v1/school/classes/${classId}/impact`,
        '/api/v1/school/projects',
      ]) {
        const res = await get(tokens[role], path);
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('NOT_AUTHORISED');
      }
    }
  });

  it('CONTROLS: anonymous is 401 and a foreign class still answers 404 (no over-block, no leak)', async () => {
    for (const path of ['/api/v1/school/classes', `/api/v1/school/classes/${classId}/impact`, '/api/v1/school/projects']) {
      expect((await request(app.getHttpServer()).get(path)).status).toBe(401);
    }
    const foreign = await get(tokens.school_admin, `/api/v1/school/classes/${foreignClassId}/impact`);
    expect(foreign.status).toBe(404);
    expect(foreign.body.code).toBe('CLASS_NOT_FOUND');
    const absent = await get(tokens.school_admin, `/api/v1/school/classes/${randomUUID()}/impact`);
    expect(absent.status).toBe(404);
  });
});
