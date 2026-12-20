import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * P-141 bulk sign-off (batch wrapper around C36 single approval).
 * Each proof is validated + audited INDIVIDUALLY (C36: every approval records
 * user, role, timestamp, proof version) — the bulk route never skips a proof
 * without an explicit per-proof result. RBAC (`proof.approve`) + ABAC
 * (delegation) + campus scope apply to the whole request; per-proof campus
 * mismatches are reported in `rejected`, never silently dropped.
 */
describe('P-141 bulk proof sign-off (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function seedUser(roleKey: string, opts: { clientId?: string } = {}) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, opts.clientId ?? null],
    );
    const role = await pool.query('SELECT id FROM roles WHERE key=$1', [roleKey]);
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId: u.rows[0].id as string, email };
  }

  async function seedTwoCampuses() {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'main_vendor','active') RETURNING id`,
      [`mID${Date.now()}${Math.floor(Math.random() * 1e4)}`, 'Bulk Vendor'],
    );
    const vendorId = v.rows[0].id as string;
    const mk = async (code: string) => {
      const c = await pool.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
        [code, `Campus ${code}`, vendorId],
      );
      return c.rows[0].id as string;
    };
    return { vendorId, campusA: await mk(`BULK_A_${Date.now()}`), campusB: await mk(`BULK_B_${Date.now()}`) };
  }

  async function seedProofForCampus(campusId: string): Promise<string> {
    const creator = await seedUser('school_admin', { clientId: campusId });
    const proj = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [campusId, 'Bulk Project', creator.userId],
    );
    const proof = await pool.query(
      `INSERT INTO proofs (project_id, version, status) VALUES ($1,1,'draft') RETURNING id`,
      [proj.rows[0].id],
    );
    return proof.rows[0].id as string;
  }

  it('rejects a missing/empty proofIds body (400)', async () => {
    const { campusA } = await seedTwoCampuses();
    const principal = await seedUser('school_admin', { clientId: campusA });
    const missing = await request(app.getHttpServer())
      .post('/api/v1/school/proofs/bulk-sign-off')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({});
    expect(missing.status).toBe(400);
    const empty = await request(app.getHttpServer())
      .post('/api/v1/school/proofs/bulk-sign-off')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({ proofIds: [] });
    expect(empty.status).toBe(400);
  });

  it('principal bulk sign-off approves each pending proof individually (C36 audit)', async () => {
    const { campusA } = await seedTwoCampuses();
    const principal = await seedUser('school_admin', { clientId: campusA });
    const p1 = await seedProofForCampus(campusA);
    const p2 = await seedProofForCampus(campusA);
    const res = await request(app.getHttpServer())
      .post('/api/v1/school/proofs/bulk-sign-off')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({ proofIds: [p1, p2] });
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(2);
    expect(res.body.data.approved).toHaveLength(2);
    expect(res.body.data.rejected).toHaveLength(0);
    // Each proof got its own approval row (C36: every approval recorded).
    const reviews = await pool.query(
      `SELECT proof_id, reviewer_id, decision FROM proof_reviews WHERE proof_id = ANY($1)`,
      [[p1, p2]],
    );
    expect(reviews.rowCount).toBe(2);
    const statuses = await pool.query(
      `SELECT id, status FROM proofs WHERE id = ANY($1)`,
      [[p1, p2]],
    );
    for (const row of statuses.rows) expect(row.status).toBe('approved');
  });

  it('a foreign-campus proof is reported in rejected, never approved or leaked as success', async () => {
    const { campusA, campusB } = await seedTwoCampuses();
    const principal = await seedUser('school_admin', { clientId: campusA });
    const mine = await seedProofForCampus(campusA);
    const foreign = await seedProofForCampus(campusB);
    const res = await request(app.getHttpServer())
      .post('/api/v1/school/proofs/bulk-sign-off')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({ proofIds: [mine, foreign] });
    expect(res.status).toBe(200);
    expect(res.body.data.approved).toHaveLength(1);
    expect(res.body.data.approved[0].proof_id).toBe(mine);
    expect(res.body.data.rejected).toHaveLength(1);
    expect(res.body.data.rejected[0].proof_id).toBe(foreign);
    // Foreign proof must remain untouched.
    const f = await pool.query('SELECT status FROM proofs WHERE id=$1', [foreign]);
    expect(f.rows[0].status).not.toBe('approved');
  });

  it('re-approving an already-approved proof is skipped (idempotent)', async () => {
    const { campusA } = await seedTwoCampuses();
    const principal = await seedUser('school_admin', { clientId: campusA });
    const p = await seedProofForCampus(campusA);
    await request(app.getHttpServer())
      .post(`/api/v1/school/proofs/${p}/sign-off`)
      .set('Authorization', `Bearer ${principal.token}`)
      .send({});
    const res = await request(app.getHttpServer())
      .post('/api/v1/school/proofs/bulk-sign-off')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({ proofIds: [p] });
    expect(res.status).toBe(200);
    expect(res.body.data.approved).toHaveLength(0);
    expect(res.body.data.skipped).toHaveLength(1);
    expect(res.body.data.skipped[0].code).toBe('ALREADY_APPROVED');
  });

  it('school_coordinator cannot bulk sign-off (no proof.approve, C89)', async () => {
    const { campusA } = await seedTwoCampuses();
    const coord = await seedUser('school_coordinator', { clientId: campusA });
    const p = await seedProofForCampus(campusA);
    const res = await request(app.getHttpServer())
      .post('/api/v1/school/proofs/bulk-sign-off')
      .set('Authorization', `Bearer ${coord.token}`)
      .send({ proofIds: [p] });
    expect(res.status).toBe(403);
  });
});
