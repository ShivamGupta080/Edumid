import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-04 (owner-approved 2026-12-07): platform-scope admin aggregates.
 * The /internal-admin console's Dashboard KPIs (open tickets, pending
 * verifications, active clients, orders in production, SLA breaches) had no
 * backing admin-scope endpoint. This builds GET /api/v1/admin/aggregates for
 * super_admin, returning REAL DB counts (no invented data, directive §1.7).
 */
describe('Admin platform aggregates (D-04)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function seedUser(roleKey: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE) RETURNING id`,
      [email, uniquePhone(), hash, roleKey],
    );
    const role = await pool.query('SELECT id FROM roles WHERE key=$1', [roleKey]);
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const token = login.body?.accessToken as string | undefined;
    // D-72: without this guard a login that answers 401/429 hands the test `Bearer undefined`,
    // and the failure surfaces as an opaque "expected 403, received 401" at the assertion site.
    // Fail HERE with the real status and body so a recurrence is attributable.
    if (!token) {
      throw new Error(`seedUser(${roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
    }
    return { token };
  }

  it('super_admin reads platform aggregates (real DB counts)', async () => {
    const { token } = await seedUser('super_admin');
    const res = await request(app.getHttpServer())
      .get('/api/v1/admin/aggregates').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const d = res.body.data;
    // every field present and numeric (real count, never null)
    for (const k of ['activeClients', 'totalStudents', 'totalVendors', 'ordersInProduction', 'openTickets', 'pendingVerifications', 'slaBreaches', 'totalRevenue']) {
      expect(typeof d[k]).toBe('number');
    }
    expect(d.activeClients).toBeGreaterThan(0);
    expect(d.totalStudents).toBeGreaterThan(0);
    expect(d.totalVendors).toBeGreaterThan(0);
  });

  it('non-super_admin (vendor_admin) → 403', async () => {
    const { token } = await seedUser('vendor_admin');
    const res = await request(app.getHttpServer())
      .get('/api/v1/admin/aggregates').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('anon → 401', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/admin/aggregates');
    expect(res.status).toBe(401);
  });
});
