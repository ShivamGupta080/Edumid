import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/** M4 — templates + immutable versions + proofs (C8/C81/C36) e2e. */
describe('M4 templates & proofs (e2e)', () => {
  // cold first connection (createApp + argon2 + pool spin-up) can exceed jest's 5s default — see e2e skill
  jest.setTimeout(60000);
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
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
    // a project for proof tests
    const email = `tp-${vendorCode.toLowerCase()}-${suffix}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const project = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by) VALUES ($1,'P','id_card','draft',$2) RETURNING id`,
      [clientId, u.rows[0].id],
    );
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return {
      token: login.body.accessToken as string,
      clientId,
      projectId: project.rows[0].id as string,
    };
  }

  it('create template → approve version (immutable) → re-approve blocked', async () => {
    const { token, clientId } = await seedVendor('mID6001', 'sc6001');
    const created = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/templates`).set('Authorization', `Bearer ${token}`)
      .send({ name: 'Card v1', design_json: { layout: 'A' } });
    expect(created.status).toBe(201);
    const tid = created.body.data.template_id;

    const approved = await request(app.getHttpServer())
      .post(`/api/v1/templates/${tid}/versions/1/approve`).set('Authorization', `Bearer ${token}`);
    expect(approved.body.data.approved_at).toBeTruthy();

    // re-approve same version → immutable
    const again = await request(app.getHttpServer())
      .post(`/api/v1/templates/${tid}/versions/1/approve`).set('Authorization', `Bearer ${token}`);
    expect(again.status).toBe(400);
    expect(again.body.code).toBe('IMMUTABLE');
  });

  it('proof draft → review approved / changes_requested', async () => {
    const { token, projectId } = await seedVendor('mID6002', 'sc6002');
    const proof = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/proofs`).set('Authorization', `Bearer ${token}`)
      .send({ version: 1 });
    expect(proof.status).toBe(201);
    const pid = proof.body.data.id;

    const rev = await request(app.getHttpServer())
      .post(`/api/v1/proofs/${pid}/review`).set('Authorization', `Bearer ${token}`)
      .send({ decision: 'changes_requested', remarks: 'Fix logo' });
    expect(rev.body.data.status).toBe('changes_requested');

    // new proof approved
    const proof2 = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/proofs`).set('Authorization', `Bearer ${token}`).send({});
    const rev2 = await request(app.getHttpServer())
      .post(`/api/v1/proofs/${proof2.body.data.id}/review`).set('Authorization', `Bearer ${token}`)
      .send({ decision: 'approved' });
    expect(rev2.body.data.status).toBe('approved');

    // bad decision rejected
    const bad = await request(app.getHttpServer())
      .post(`/api/v1/proofs/${pid}/review`).set('Authorization', `Bearer ${token}`)
      .send({ decision: 'nope' });
    expect(bad.status).toBe(400);
  });

  it('tenant isolation: foreign vendor cannot review a proof', async () => {
    const a = await seedVendor('mID6003', 'sc6003');
    const b = await seedVendor('mID6004', 'sc6004');
    const proof = await request(app.getHttpServer())
      .post(`/api/v1/projects/${a.projectId}/proofs`).set('Authorization', `Bearer ${a.token}`).send({});
    const pid = proof.body.data.id;
    const foreign = await request(app.getHttpServer())
      .post(`/api/v1/proofs/${pid}/review`).set('Authorization', `Bearer ${b.token}`)
      .send({ decision: 'approved' });
    expect([403, 404]).toContain(foreign.status);
  });
});
