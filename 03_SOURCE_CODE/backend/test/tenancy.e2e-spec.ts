import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

describe('Tenant scoping / empty-not-leak (e2e)', () => {
  // cold first connection (createApp + argon2 + pool spin-up) can exceed jest's 5s default — see e2e skill
  jest.setTimeout(60000);
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:edumid@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  /** Seed a vendor with N clients and an active vendor_admin user. Returns login token. */
  async function seedVendorWithClients(vendorCode: string, clients: { schoolCode: string; name: string }[]) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status)
       VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `Vendor ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    for (const c of clients) {
      await pool.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, status)
         VALUES ($1,$2,$3,'active') ON CONFLICT DO NOTHING`,
        [c.schoolCode, c.name, vendorId],
      );
    }
    const email = `admin-${vendorCode.toLowerCase()}-${Date.now()}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return login.body.accessToken as string;
  }

  it('a vendor sees ONLY its own clients (empty-not-leak)', async () => {
    const tokenA = await seedVendorWithClients('mID2001', [
      { schoolCode: `SCH-A-${Date.now()}`, name: 'School A1' },
      { schoolCode: `SCH-A2-${Date.now()}`, name: 'School A2' },
    ]);
    const res = await request(app.getHttpServer())
      .get('/api/v1/clients').set('Authorization', `Bearer ${tokenA}`);
    expect(res.status).toBe(200);
    const names = (res.body.data as any[]).map((c) => c.name);
    expect(names).toContain('School A1');
    expect(names).toContain('School A2');
    expect(names.some((n) => n.startsWith('School B'))).toBe(false);
  });

  it('cross-tenant: vendor B never sees vendor A clients', async () => {
    await seedVendorWithClients('mID2002', [
      { schoolCode: `SCH-B-${Date.now()}`, name: 'School B1' },
    ]);
    const tokenB = await seedVendorWithClients('mID2003', [
      { schoolCode: `SCH-BB-${Date.now()}`, name: 'School BB1' },
    ]);
    const res = await request(app.getHttpServer())
      .get('/api/v1/clients').set('Authorization', `Bearer ${tokenB}`);
    expect(res.status).toBe(200);
    const names = (res.body.data as any[]).map((c) => c.name);
    expect(names).toContain('School BB1');
    expect(names).not.toContain('School B1'); // belongs to another vendor
  });

  it('a user with no vendor scope gets an EMPTY list (never another tenant)', async () => {
    const email = `novendor-${Date.now()}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified)
       VALUES ($1,$2,$3,'NoVendor','active',TRUE,TRUE) RETURNING id`,
      [email, uniquePhone(), hash],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const token = login.body.accessToken;
    const res = await request(app.getHttpServer())
      .get('/api/v1/clients').set('Authorization', `Bearer ${token}`);
    // Empty-not-leak: either 403 (denied by scope guard) OR 200 with empty data.
    // Both are safe — the caller never sees another tenant's rows.
    if (res.status === 200) {
      expect(res.body.data).toEqual([]);
    } else {
      expect(res.status).toBe(403);
    }
  });

  it('rejects an unauthenticated request (401)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/clients');
    expect(res.status).toBe(401);
  });
});
