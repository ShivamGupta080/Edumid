import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * M7 reports export (e2e) — C28: exports need EXPLICIT permission + audit.
 * `GET /school/reports/export?format=csv` returns the LIVE report data as a
 * real CSV file (no sample-only), gated by `report.view_scoped`, and records
 * an `reports.exported` audit event. A role without the permission gets 403.
 */
describe('M7 reports export (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  /** Seed vendor + client + a client-scoped user with the given role key. */
  async function seedSchool(code: string, roleKey: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`exp-${code}`, `V ${code}`],
    );
    const vendorId = v.rows[0].id;
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`exp-${code}-${Date.now()}`, `School ${code}`, vendorId],
    );
    const clientId = c.rows[0].id;
    const email = `exp-${code.toLowerCase()}-${Date.now()}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, uniquePhone(), hash, `User ${code}`, clientId],
    );
    await pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE key = $2 ON CONFLICT DO NOTHING`,
      [u.rows[0].id, roleKey],
    );
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, clientId, userId: u.rows[0].id as string };
  }

  async function grantReportView() {
    await pool.query(
      `INSERT INTO role_permissions (role_id, permission_id)
       SELECT r.id, p.id FROM roles r, permissions p
       WHERE r.key='school_admin' AND p.key='report.view_scoped'
         AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id=r.id AND rp.permission_id=p.id)`,
    );
  }

  it('403 for a role WITHOUT report.view_scoped (C28 explicit permission)', async () => {
    // teacher is client-scoped. Migration 0038 (authorized Phase-B RBAC repair) grants
    // `report.view_scoped` to teacher as BASELINE, so to exercise the C28 deny path we
    // revoke it for this teacher, prove the guard 403s, then RESTORE the baseline grant
    // (so the shared dev DB keeps the intended teacher permission). The guard itself is
    // correct — it denies exactly when the permission is absent.
    const { token } = await seedSchool('e403', 'teacher');
    await pool.query(
      `DELETE FROM role_permissions
         WHERE role_id = (SELECT id FROM roles WHERE key='teacher')
           AND permission_id = (SELECT id FROM permissions WHERE key='report.view_scoped')`,
    );
    let res;
    try {
      res = await request(app.getHttpServer())
        .get('/api/v1/school/reports/export?format=csv')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN');
    } finally {
      // restore the 0038 baseline grant (additive, idempotent)
      await pool.query(
        `INSERT INTO role_permissions (role_id, permission_id)
           SELECT r.id, p.id FROM roles r, permissions p
           WHERE r.key='teacher' AND p.key='report.view_scoped'
             AND NOT EXISTS (SELECT 1 FROM role_permissions rp
                             WHERE rp.role_id=r.id AND rp.permission_id=p.id)`,
      );
    }
  });

  it('400 for an unsupported format', async () => {
    const { token } = await seedSchool('e400', 'school_admin');
    await grantReportView();
    const res = await request(app.getHttpServer())
      .get('/api/v1/school/reports/export?format=xml')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BAD_FORMAT');
  });

  it('200 real CSV export with report sections + audits reports.exported', async () => {
    const { token, userId } = await seedSchool('e200', 'school_admin');
    await grantReportView();
    const res = await request(app.getHttpServer())
      .get('/api/v1/school/reports/export?format=csv')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    // Real report sections present (headers always emitted, rows may be empty).
    expect(res.text).toContain('Students per class');
    expect(res.text).toContain('Teachers');
    expect(res.text).toContain('Attendance today');
    const aud = await pool.query(
      `SELECT 1 FROM audit_events WHERE action='reports.exported' AND actor_id=$1`,
      [userId],
    );
    expect(aud.rowCount).toBeGreaterThan(0);
  });

  it('defaults to csv when format is omitted', async () => {
    const { token } = await seedSchool('edef', 'school_admin');
    await grantReportView();
    const res = await request(app.getHttpServer())
      .get('/api/v1/school/reports/export')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
  });
});
