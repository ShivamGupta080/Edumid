import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-85 (security — D-84/D-82/D-75 class): GET /api/v1/school/tracking/exceptions
 * hands the school's whole exception + reprint queue to any caller holding
 * `report.view_scoped`. The payload is school-wide: reported issues
 * (missing / damaged / misprinted) with `student_name`, `tracking_no`,
 * `order_no`, `project_name` and `school_name`, plus every open reprint request
 * — up to 200 rows. The controller is `@RequireScope('client')` +
 * `@RequirePermission('report.view_scoped')` and `trackingExceptions()` applies
 * only `campusFilter()`, so teacher and staff (who hold the key) read it all.
 *
 * Caller matrix (verified by grep, not assumed): ZERO callers of
 * `tracking/exceptions` exist in `mobile/lib` or `web/src`, so no shipped flow
 * loses access when the route is gated — the deny-by-default set is the same
 * school-wide read set D-82/D-84 use (`assertAdminOrCoordinator`).
 */
describe('GET /school/tracking/exceptions is not a school-wide read for every report role (D-85)', () => {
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

  /** The teacher's grant lives only in the draft chain (0038), so seed it here. */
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
      [`${tag}-${Date.now()}`, 'D-85 Test School', v.rows[0].id],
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

  /** One real reported issue: project → print order → shipment → receipt. */
  async function seedIssue(clientId: string, by: string) {
    const pr = await pool.query(
      `INSERT INTO projects (client_id, name, created_by) VALUES ($1,$2,$3) RETURNING id`,
      [clientId, `D85 P ${Date.now()}`, by],
    );
    const po = await pool.query(
      `INSERT INTO print_orders (project_id, order_no) VALUES ($1,$2) RETURNING id`,
      [pr.rows[0].id, `PO-${Date.now()}-${randomUUID().slice(0, 6)}`],
    );
    const sh = await pool.query(
      `INSERT INTO shipments (print_order_id, channel_code) VALUES ($1,'COURIER') RETURNING id`,
      [po.rows[0].id],
    );
    await pool.query(
      `INSERT INTO delivery_receipts (shipment_id, level, action, issue_type, note, actor_id)
       VALUES ($1,'principal','report_issue','damaged',$2,$3)`,
      [sh.rows[0].id, 'D-85 seeded damage', by],
    );
    return po.rows[0].id as string;
  }

  const exceptions = (token: string) =>
    request(app.getHttpServer()).get('/api/v1/school/tracking/exceptions').set('Authorization', `Bearer ${token}`);

  it('RED/GREEN: teacher + staff are REFUSED the school-wide exception queue; the Principal and Coordinator still read it', async () => {
    const clientId = await seedSchool('D85A');
    const admin = await seedUser(clientId, 'school_admin');
    const coordinator = await seedUser(clientId, 'school_coordinator');
    const teacher = await seedUser(clientId, 'teacher');
    const staff = await seedUser(clientId, 'staff');
    const orderId = await seedIssue(clientId, admin.userId);
    // Both scoped roles must HOLD the key so the request reaches the service.
    await grant('teacher', 'report.view_scoped');
    await grant('staff', 'report.view_scoped');

    // Controls — the school-wide read roles keep the queue, with the real row visible.
    const adminRes = await exceptions(admin.token);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.issues.length).toBeGreaterThanOrEqual(1);
    const issue = adminRes.body.data.issues.find((r: any) => r.order_id === orderId);
    expect(issue).toMatchObject({ issue_type: 'damaged', school_id: clientId });
    expect(issue.project_name).toBeTruthy();
    expect((await exceptions(coordinator.token)).status).toBe(200);

    // The defect — `report.view_scoped` holders with no school-wide read authority.
    const teacherRes = await exceptions(teacher.token);
    expect(teacherRes.status).toBe(403);
    expect(teacherRes.body.code).toBe('NOT_AUTHORISED');
    const staffRes = await exceptions(staff.token);
    expect(staffRes.status).toBe(403);
    expect(staffRes.body.code).toBe('NOT_AUTHORISED');

    // Anonymous is still 401.
    expect((await request(app.getHttpServer()).get('/api/v1/school/tracking/exceptions')).status).toBe(401);

    // Tenant isolation: a foreign school's Principal never sees D85A's issue.
    const foreignId = await seedSchool('D85B');
    const foreignAdmin = await seedUser(foreignId, 'school_admin');
    const foreignRes = await exceptions(foreignAdmin.token);
    expect(foreignRes.status).toBe(200);
    expect(foreignRes.body.data.issues.every((r: any) => r.school_id === foreignId)).toBe(true);
  });
});
