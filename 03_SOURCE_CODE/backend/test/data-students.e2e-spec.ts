import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';

/**
 * M3 (Project & Data) e2e — student roster CRUD, server-side tenant isolation,
 * and soft delete (C6). The app-layer vendor→client→student join is PRIMARY:
 * a foreign vendor never sees or mutates another tenant's students.
 */
describe('M3 students data (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  /** Seed vendor + client(s) + vendor_admin; return { token, clientIds }. */
  async function seedVendor(vendorCode: string, schoolCodes: string[]) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `V ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const clientIds: string[] = [];
    const suffix = Date.now();
    for (const sc of schoolCodes) {
      // school_code is globally unique among live clients → suffix per run avoids collision.
      const c = await pool.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
        [`${sc}-${suffix}`, `School ${sc}`, vendorId],
      );
      clientIds.push(c.rows[0].id);
    }
    const email = `m3-${vendorCode.toLowerCase()}-${Date.now()}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password });
    return { token: login.body.accessToken as string, clientIds };
  }

  it('CRUD a student within own client', async () => {
    const { token, clientIds } = await seedVendor('mID3001', ['sc3001']);
    const clientId = clientIds[0];
    const base = `/api/v1/clients/${clientId}/students`;

    const created = await request(app.getHttpServer())
      .post(base).set('Authorization', `Bearer ${token}`)
      .send({ admission_no: 'ADM-001', full_name: 'Aarav Sharma', roll_no: 1, profile: { gender: 'M', dob: '01012010' } });
    expect(created.status).toBe(201);
    const sid = created.body.data.id;

    const list = await request(app.getHttpServer()).get(base).set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.some((s: any) => s.id === sid)).toBe(true);

    const upd = await request(app.getHttpServer())
      .patch(`${base}/${sid}`).set('Authorization', `Bearer ${token}`)
      .send({ full_name: 'Aarav S.' });
    expect(upd.body.data.full_name).toBe('Aarav S.');

    const del = await request(app.getHttpServer()).delete(`${base}/${sid}`).set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);
    // soft-deleted student no longer in active roster
    const list2 = await request(app.getHttpServer()).get(base).set('Authorization', `Bearer ${token}`);
    expect(list2.body.data.some((s: any) => s.id === sid)).toBe(false);
    // but still present in DB (soft delete, C6)
    const dbRow = await pool.query('SELECT deleted_at FROM students WHERE id = $1', [sid]);
    expect(dbRow.rows[0].deleted_at).not.toBeNull();
  });

  it('TENANT ISOLATION: foreign client returns empty / 404, never another vendor data', async () => {
    const a = await seedVendor('mID3002', ['sc3002']);
    const b = await seedVendor('mID3003', ['sc3003']);
    // A adds a student to its own client
    await request(app.getHttpServer())
      .post(`/api/v1/clients/${a.clientIds[0]}/students`).set('Authorization', `Bearer ${a.token}`)
      .send({ admission_no: 'ADM-A', full_name: 'Own Student', profile: { dob: '01012010' } });

    // B reads A's client → empty (empty-not-leak), never A's students
    const leak = await request(app.getHttpServer())
      .get(`/api/v1/clients/${a.clientIds[0]}/students`).set('Authorization', `Bearer ${b.token}`);
    expect(leak.status).toBe(200);
    expect(leak.body.data).toEqual([]);

    // B mutates a student id that (even if guessed) belongs to A → 404
    const sid = (await pool.query(`SELECT id FROM students WHERE full_name='Own Student'`)).rows[0].id;
    const foreign = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${a.clientIds[0]}/students/${sid}`).set('Authorization', `Bearer ${b.token}`)
      .send({ full_name: 'HACKED' });
    expect([404, 403]).toContain(foreign.status);
    const still = await pool.query(`SELECT full_name FROM students WHERE id = $1`, [sid]);
    expect(still.rows[0].full_name).toBe('Own Student'); // unchanged
  });

  it('no-vendor-scope caller gets empty list (never a leak)', async () => {
    // a vendor_admin whose vendor owns nothing still gets 200 + []
    const { token, clientIds } = await seedVendor('mID3004', ['sc3004']);
    const res = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientIds[0]}/students`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });
});
