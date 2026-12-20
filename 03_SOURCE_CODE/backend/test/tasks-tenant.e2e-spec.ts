import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * M9 IDOR fix — vendor-scoped task create must NOT write cross-tenant.
 * The vendor path of POST /tasks accepted a body client_id that was only
 * existence-checked, never matched against user.vendor → vendor A could create
 * a task on vendor B's client. Fixed: vendor must own/serve the client.
 */
describe('tasks create — cross-tenant write blocked (M9 IDOR)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  }, 60000);
  afterAll(async () => { await app.close(); await pool.end(); });

  async function seedVendor(vendorCode: string, schoolCode: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `V ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const suffix = Date.now();
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${schoolCode}-${suffix}`, `School`, vendorId],
    );
    const clientId = c.rows[0].id as string;
    const email = `t-${vendorCode.toLowerCase()}-${suffix}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, clientId, vendorId };
  }

  it('vendor A creating a task on vendor B\'s client is BLOCKED (404, was a cross-tenant write)', async () => {
    const a = await seedVendor('idA', 'scA');
    const b = await seedVendor('idB', 'scB');
    // Vendor A tries to create a task on vendor B's client → must be 404.
    const res = await request(app.getHttpServer())
      .post('/api/v1/tasks').set('Authorization', `Bearer ${a.token}`)
      .send({ client_id: b.clientId, title: 'cross-tenant attempt' });
    expect(res.status).toBe(404);
  });

  it('vendor A creating a task on its OWN client succeeds (201)', async () => {
    const a = await seedVendor('idC', 'scC');
    const res = await request(app.getHttpServer())
      .post('/api/v1/tasks').set('Authorization', `Bearer ${a.token}`)
      .send({ client_id: a.clientId, title: 'own client task' });
    expect(res.status).toBe(201);
  });

  it('vendor A creating a task on a NONEXISTENT client is BLOCKED (404)', async () => {
    const a = await seedVendor('idD', 'scD');
    const res = await request(app.getHttpServer())
      .post('/api/v1/tasks').set('Authorization', `Bearer ${a.token}`)
      .send({ client_id: '00000000-0000-4000-8000-000000000000', title: 'ghost client' });
    expect(res.status).toBe(404);
  });
});
