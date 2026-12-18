import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';

/**
 * D-105(b) (security — D-84/D-85/D-86/D-101/D-104 class, same module): the two
 * school ROSTER reads were protected by PERMISSION ROWS ONLY, with no service
 * role gate:
 *
 *   GET /school/students        `@RequireScope('client')` + `@RequirePermission('student.view')`
 *   GET /school/teachers|staff  `@RequireScope('client')` + `@RequirePermission('staff.view')`
 *
 * A permission key is not a role gate: the moment the key is granted to another
 * role, that role reads the school-wide roster (child names, admission numbers,
 * guardian, blood group, per-student ID-card stage) — the exact D-84…D-101 class.
 *
 * Caller matrix (grep `mobile/lib` + `web/src`, re-measured this run, not inherited):
 *   /school/students  → principal (app, extras, members, notice_compose), the
 *                       principal+VP shell (school_app.dart:189,450), coordinator,
 *                       owner, sp (Super Principal), STAFF (staff_screens.dart:531,
 *                       965,1168) and TEACHER (teacher_screens.dart:893),
 *                       + web `school/students/page.tsx`.
 *   /school/teachers|staff → coordinator, owner, principal (members/extras/
 *                       quick_flows/notice_compose) on mobile, plus web
 *                       `school/team/page.tsx:39` which whitelists
 *                       `school_admin, principal, teacher, staff` — so the
 *                       directory gate must NOT drop teacher/staff (that would
 *                       break a shipped web screen; caught in independent review).
 *
 * So both reads admit the same measured consumer set; student / parent / driver
 * have ZERO callers of either and are the leak.
 *
 * RED is proven against the REAL future-grant scenario: the spec GRANTS
 * `student.view` to `driver` itself, so the RED cannot pass for the wrong reason
 * (today a driver is 403'd by PermissionsGuard, which would make a plain
 * student→403 assertion green on the UNFIXED code — the masked-RED trap).
 */
describe('school roster/directory reads carry a service role gate (D-105b)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  let clientId = '';
  let vendorId = '';
  let classId = '';
  let studentId = '';
  const tokens: Record<string, string> = {};
  const seededDriverGrants: string[] = [];

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });

    const tag = `D105${String(Date.now()).slice(-9)}`;
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [tag, `V ${tag}`],
    );
    vendorId = v.rows[0].id as string;
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-S`, 'D-105 Test School', vendorId],
    );
    clientId = c.rows[0].id as string;

    const admin = await seedUser('school_admin');
    const project = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [clientId, 'D-105 Project', admin.userId],
    );
    const cls = await pool.query(
      `INSERT INTO classes (project_id, name, class_scope) VALUES ($1,$2,'school') RETURNING id`,
      [project.rows[0].id, 'D-105 Class A'],
    );
    classId = cls.rows[0].id as string;
    const st = await pool.query(
      `INSERT INTO students (client_id, class_id, admission_no, full_name, roll_no, profile)
       VALUES ($1,$2,$3,$4,1,$5::jsonb) RETURNING id`,
      [clientId, classId, `${tag}-ADM1`, 'Roster Child', JSON.stringify({ gender: 'F', guardian: 'Demo Guardian', bloodGroup: 'O+' })],
    );
    studentId = st.rows[0].id as string;

    for (const role of ['vice_principal', 'school_coordinator', 'teacher', 'staff', 'student', 'parent', 'driver', 'super_admin']) {
      await seedUser(role);
    }
    tokens.school_admin = admin.token;

    // Simulate the FUTURE grant the queue row warns about: a driver that holds
    // `student.view` / `staff.view`. Restored (deleted) in afterAll.
    const pre = await pool.query(
      `SELECT p.key FROM role_permissions rp
         JOIN roles r ON r.id = rp.role_id
         JOIN permissions p ON p.id = rp.permission_id
        WHERE r.key = 'driver' AND p.key IN ('student.view','staff.view')`,
    );
    const existing = pre.rows.map((r: any) => r.key as string);
    for (const key of ['student.view', 'staff.view']) {
      if (existing.includes(key)) continue; // never touch a pre-existing grant
      await pool.query(
        `INSERT INTO role_permissions (role_id, permission_id)
         SELECT r.id, p.id FROM roles r, permissions p
          WHERE r.key = 'driver' AND p.key = $1 ON CONFLICT DO NOTHING`,
        [key],
      );
      seededDriverGrants.push(key);
    }

    // The service role gate (SCHOOL_ROSTER_READ_ROLES) admits Principal/VP/
    // Coordinator/teacher/staff and the product grants them the read keys through
    // the TRACKED chain (0067_missing_role_grants.sql: teacher student.view+staff.view,
    // VP/Coordinator staff.view). No in-test grant is seeded for them here, so the
    // GREEN assertions below prove the real chain reaches the D-105b service gate.
  });

  afterAll(async () => {
    try {
      if (clientId) {
        // FK order: students → classes → projects → user_roles → users → clients → vendors.
        await pool.query('DELETE FROM students WHERE client_id = $1', [clientId]);
        await pool.query('DELETE FROM classes WHERE project_id IN (SELECT id FROM projects WHERE client_id = $1)', [clientId]);
        await pool.query('DELETE FROM projects WHERE client_id = $1', [clientId]);
        await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = $1)', [clientId]);
        await pool.query('DELETE FROM users WHERE client_id = $1', [clientId]);
        await pool.query('DELETE FROM clients WHERE id = $1', [clientId]);
      }
      // Restore the grant table to exactly what this run found.
      for (const key of seededDriverGrants) {
        await pool.query(
          `DELETE FROM role_permissions
            WHERE role_id = (SELECT id FROM roles WHERE key = 'driver')
              AND permission_id = (SELECT id FROM permissions WHERE key = $1)`,
          [key],
        );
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
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password });
    const token = login.body?.accessToken as string | undefined;
    if (!token) throw new Error(`seedUser(${roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
    tokens[roleKey] = token;
    return { token, userId };
  }

  const get = (token: string, path: string) =>
    request(app.getHttpServer()).get(path).set('Authorization', `Bearer ${token}`);

  it('CONTROLS: Principal, Vice Principal and Coordinator keep both reads', async () => {
    for (const role of ['school_admin', 'vice_principal', 'school_coordinator']) {
      const roster = await get(tokens[role], '/api/v1/school/students');
      expect(roster.status).toBe(200);
      const row = (roster.body.data as any[]).find((x) => x.id === studentId);
      expect(row).toBeDefined();
      expect(row.fullName).toBe('Roster Child');

      const teachers = await get(tokens[role], '/api/v1/school/teachers');
      expect(teachers.status).toBe(200);
      expect((teachers.body.data as any[]).some((x) => x.fullName === 'teacher')).toBe(true);
    }
  });

  it('CONTROLS: teacher and staff keep the roster (their shipped callers read it)', async () => {
    for (const role of ['teacher', 'staff']) {
      const roster = await get(tokens[role], '/api/v1/school/students');
      expect(roster.status).toBe(200);
      expect((roster.body.data as any[]).some((x) => x.id === studentId)).toBe(true);
    }
  });

  it('CONTROLS: the Owner (super_admin) still reads both via the bypass', async () => {
    expect((await get(tokens.super_admin, '/api/v1/school/students')).status).toBe(200);
    expect((await get(tokens.super_admin, '/api/v1/school/teachers')).status).toBe(200);
    expect((await get(tokens.super_admin, '/api/v1/school/staff')).status).toBe(200);
  });

  it('RED: a role holding `student.view` is still refused the school-wide roster', async () => {
    // The driver token carries BOTH claims (D-021 shape) — a gate keyed on the
    // vendor/client claim would let it through (run-182 lesson). It now holds
    // `student.view`, so ONLY the service role gate can refuse it.
    const claims = JSON.parse(Buffer.from(tokens.driver.split('.')[1], 'base64url').toString());
    expect(claims.role).toBe('driver');
    expect(claims.client).toBe(clientId);
    expect(claims.vendor).toBe(vendorId);
    expect(seededDriverGrants).toContain('student.view');

    const res = await get(tokens.driver, '/api/v1/school/students');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');

    const unassigned = await get(tokens.driver, '/api/v1/school/students?unassigned=1');
    expect(unassigned.status).toBe(403);
    expect(unassigned.body.code).toBe('NOT_AUTHORISED');
  });

  it('CONTROLS: teacher and staff keep the directory too (web /school/team whitelists them)', async () => {
    for (const role of ['teacher', 'staff']) {
      for (const path of ['/api/v1/school/teachers', '/api/v1/school/staff']) {
        const res = await get(tokens[role], path);
        expect(res.status).toBe(200);
      }
    }
  });

  it('CONTROLS: no-permission roles are still refused by the permission guard; anonymous is 401', async () => {
    for (const role of ['student', 'parent']) {
      expect((await get(tokens[role], '/api/v1/school/students')).status).toBe(403);
    }
    // driver holds student.view AND (seeded) staff.view → both reads pass the
    // permission guard and are refused by the SERVICE role gate: both must
    // refuse, never 200.
    expect((await get(tokens.driver, '/api/v1/school/staff')).status).toBe(403);
    expect((await get(tokens.driver, '/api/v1/school/staff')).body.code).toBe('NOT_AUTHORISED');
    for (const path of ['/api/v1/school/students', '/api/v1/school/teachers', '/api/v1/school/staff']) {
      expect((await request(app.getHttpServer()).get(path)).status).toBe(401);
    }
  });
});
