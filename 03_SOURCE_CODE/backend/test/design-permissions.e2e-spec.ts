import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * M2 — Design Seed (owner-authorized): additive permission seeding + role grants
 * for the existing design module. Verifies authorized / unauthorized / isolation
 * access on the vendor-scoped design.create route (Layer 1, tables exist from
 * migration 0003). RED before the seed migration; GREEN after.
 */
describe('M2 design permission seed (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  /** Create a user with the given role key + optional vendor/client scope claims. */
  async function seedRoleUser(
    roleKey: string,
    opts: { vendorId?: string; clientId?: string } = {},
  ) {
    const email = `dseed-${roleKey}-${Date.now()}-${Math.floor(Math.random() * 1e9)}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, opts.vendorId ?? null, opts.clientId ?? null],
    );
    const role = await pool.query('SELECT id FROM roles WHERE key = $1', [roleKey]);
    await pool.query(
      'INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [u.rows[0].id, role.rows[0].id],
    );
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId: u.rows[0].id as string };
  }

  async function seedVendor(code: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'main_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [code, `V ${code}`],
    );
    return v.rows[0].id as string;
  }

  it('authorized vendor role can create a master design (design.create granted)', async () => {
    const vendorId = await seedVendor(`dv-${Date.now()}-${Math.floor(Math.random() * 1e4)}`);
    const mv = await seedRoleUser('main_vendor', { vendorId });
    const res = await request(app.getHttpServer())
      .post('/api/v1/api/designs')
      .set('Authorization', `Bearer ${mv.token}`)
      .send({ name: 'RED design', product: 'id_card', design_json: { bg: '#fff' } });
    expect(res.status).toBe(201);
  });

  it('a role without design.create gets 403', async () => {
    const t = await seedRoleUser('teacher');
    const res = await request(app.getHttpServer())
      .post('/api/v1/api/designs')
      .set('Authorization', `Bearer ${t.token}`)
      .send({ name: 'x' });
    expect(res.status).toBe(403);
  });

  it('vendor/client isolation: a vendor-design-permission holder with NO vendor scope is 403', async () => {
    // Post-seed main_vendor holds design.create, but with no vendor claim the
    // ScopeGuard('vendor') must reject — isolation preserved, access not widened.
    const mv = await seedRoleUser('main_vendor', {});
    const res = await request(app.getHttpServer())
      .post('/api/v1/api/designs')
      .set('Authorization', `Bearer ${mv.token}`)
      .send({ name: 'x' });
    expect(res.status).toBe(403);
  });
});
