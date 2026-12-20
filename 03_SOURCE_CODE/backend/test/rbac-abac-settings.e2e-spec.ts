import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * M1 RBAC + ABAC + custom settings for the owner-added roles:
 *   web    → Admin (C23/§5.1 "Admin staff")
 *   school → Super Principal (ADR-004), Vice Principal (C88), School
 *            Coordinator (C89); Principal = school_admin (existing).
 * Covers: role/permission seeding, per-role+per-tenant settings (server-scoped),
 * campus-scope ABAC (cross-campus deny), and proof sign-off delegation
 * (VP denied without delegation, allowed with it; Principal native).
 */
describe('M1 RBAC + ABAC + settings (school & web roles)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  /** Create an active user with a single role + optional campus (client_id). */
  async function seedUser(roleKey: string, opts: { clientId?: string; vendorId?: string } = {}) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, owner_vendor_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, opts.clientId ?? null, opts.vendorId ?? null],
    );
    const role = await pool.query('SELECT id FROM roles WHERE key=$1', [roleKey]);
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId: u.rows[0].id as string, email };
  }

  /** Two campuses owned by one vendor. Returns { campusA, campusB }. */
  async function seedTwoCampuses() {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'main_vendor','active') RETURNING id`,
      [`mID${Date.now()}${Math.floor(Math.random() * 1e4)}`, 'Campus Vendor'],
    );
    const vendorId = v.rows[0].id as string;
    const mk = async (code: string) => {
      const c = await pool.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
        [code, `Campus ${code}`, vendorId],
      );
      return c.rows[0].id as string;
    };
    return { vendorId, campusA: await mk(`SCH_A_${Date.now()}`), campusB: await mk(`SCH_B_${Date.now()}`) };
  }

  async function seedCampusUserWithDelegation(authority: string, campusId: string, roleKey = 'vice_principal') {
    const principal = await seedUser('school_admin', { clientId: campusId });
    const vp = await seedUser(roleKey, { clientId: campusId });
    // No delegation yet.
    return { principal, vp, campusId };
  }

  // ─── RBAC: roles + permission matrix seeded ───────────────────────────────
  it('new roles are seeded with their permission bundles', async () => {
    const counts = await pool.query(
      `SELECT r.key, count(p.id)::int AS c
         FROM roles r LEFT JOIN role_permissions rp ON rp.role_id = r.id
         LEFT JOIN permissions p ON p.id = rp.permission_id
        WHERE r.key IN ('admin','super_principal','vice_principal','school_coordinator')
        GROUP BY r.key`,
    );
    const map = Object.fromEntries(counts.rows.map((r) => [r.key, r.c]));
    expect(map['admin']).toBeGreaterThan(0);
    expect(map['super_principal']).toBeGreaterThan(0);
    expect(map['vice_principal']).toBeGreaterThan(0);
    expect(map['school_coordinator']).toBeGreaterThan(0);
    // Coordinator must NOT hold proof.approve (final sign-off, C89).
    const coordProof = await pool.query(
      `SELECT 1 FROM role_permissions rp JOIN roles r ON r.id=rp.role_id
         JOIN permissions p ON p.id=rp.permission_id
        WHERE r.key='school_coordinator' AND p.key='proof.approve'`,
    );
    expect(coordProof.rowCount).toBe(0);
  });

  // ─── Custom settings: per-role + per-tenant, server-scoped ────────────────
  it('school_admin manages its OWN campus settings (client scope from token)', async () => {
    const { campusA } = await seedTwoCampuses();
    const principal = await seedUser('school_admin', { clientId: campusA });
    const res = await request(app.getHttpServer())
      .put('/api/v1/settings/client')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({ key: 'theme.accent', value: { color: '#0b5' } });
    expect(res.status).toBe(200);
    expect(res.body.data.key).toBe('theme.accent');
    // Read back.
    const list = await request(app.getHttpServer())
      .get('/api/v1/settings/client').set('Authorization', `Bearer ${principal.token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.some((s: any) => s.key === 'theme.accent')).toBe(true);
  });

  it('role without settings.manage cannot write settings (RBAC)', async () => {
    const { campusA } = await seedTwoCampuses();
    const coord = await seedUser('school_coordinator', { clientId: campusA });
    const res = await request(app.getHttpServer())
      .put('/api/v1/settings/client')
      .set('Authorization', `Bearer ${coord.token}`)
      .send({ key: 'x', value: 1 });
    expect(res.status).toBe(403);
  });

  it('platform scope settings require Super Admin/Admin', async () => {
    const { campusA } = await seedTwoCampuses();
    const principal = await seedUser('school_admin', { clientId: campusA });
    // A campus principal cannot write platform settings.
    const denied = await request(app.getHttpServer())
      .put('/api/v1/settings/platform')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({ key: 'global.flag', value: true });
    expect(denied.status).toBe(403);
    const sa = await seedUser('super_admin');
    const ok = await request(app.getHttpServer())
      .put('/api/v1/settings/platform')
      .set('Authorization', `Bearer ${sa.token}`)
      .send({ key: 'global.flag', value: true });
    expect(ok.status).toBe(200);
  });

  // ─── ABAC: campus scope (cross-campus deny) ───────────────────────────────
  it('vice principal cannot sign off a proof in another campus (ABAC campus)', async () => {
    const { campusA, campusB } = await seedTwoCampuses();
    // VP assigned campus A; proof belongs to campus B.
    const principal = await seedUser('school_admin', { clientId: campusA });
    const vp = await seedUser('vice_principal', { clientId: campusA });
    const proofB = await seedProofForCampus(campusB);
    // Even with a delegation, campus B is outside VP's scope → denied.
    await pool.query(
      `INSERT INTO delegations (principal_id, delegate_id, authority, client_id, is_active)
       VALUES ($1,$2,'proof.approve',$3,TRUE)`,
      [principal.userId, vp.userId, campusA],
    );
    const res = await request(app.getHttpServer())
      .post(`/api/v1/school/proofs/${proofB}/sign-off`)
      .set('Authorization', `Bearer ${vp.token}`);
    expect([403, 404]).toContain(res.status); // campus deny (403) or empty-not-leak (404)
  });

  it('vice principal sign-off denied WITHOUT delegation (403 NOT_DELEGATED)', async () => {
    const { campusA } = await seedTwoCampuses();
    const vp = await seedUser('vice_principal', { clientId: campusA });
    const proofId = await seedProofForCampus(campusA);
    const res = await request(app.getHttpServer())
      .post(`/api/v1/school/proofs/${proofId}/sign-off`)
      .set('Authorization', `Bearer ${vp.token}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_DELEGATED');
  });

  it('vice principal sign-off ALLOWED with an active delegation', async () => {
    const { campusA } = await seedTwoCampuses();
    const principal = await seedUser('school_admin', { clientId: campusA });
    const vp = await seedUser('vice_principal', { clientId: campusA });
    const proofId = await seedProofForCampus(campusA);
    await pool.query(
      `INSERT INTO delegations (principal_id, delegate_id, authority, client_id, is_active)
       VALUES ($1,$2,'proof.approve',$3,TRUE)`,
      [principal.userId, vp.userId, campusA],
    );
    const res = await request(app.getHttpServer())
      .post(`/api/v1/school/proofs/${proofId}/sign-off`)
      .set('Authorization', `Bearer ${vp.token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('approved');
  });

  it('revoking a delegation immediately blocks the VP (next-request enforcement)', async () => {
    const { campusA } = await seedTwoCampuses();
    const principal = await seedUser('school_admin', { clientId: campusA });
    const vp = await seedUser('vice_principal', { clientId: campusA });
    const proofId = await seedProofForCampus(campusA);
    const del = await pool.query(
      `INSERT INTO delegations (principal_id, delegate_id, authority, client_id, is_active)
       VALUES ($1,$2,'proof.approve',$3,TRUE) RETURNING id`,
      [principal.userId, vp.userId, campusA],
    );
    const ok = await request(app.getHttpServer())
      .post(`/api/v1/school/proofs/${proofId}/sign-off`).set('Authorization', `Bearer ${vp.token}`);
    expect(ok.status).toBe(201);
    // Revoke → next request denied (no token caching of attributes).
    await pool.query(`UPDATE delegations SET is_active = FALSE, revoked_at = now() WHERE id = $1`, [del.rows[0].id]);
    const proof2 = await seedProofForCampus(campusA);
    const denied = await request(app.getHttpServer())
      .post(`/api/v1/school/proofs/${proof2}/sign-off`).set('Authorization', `Bearer ${vp.token}`);
    expect(denied.status).toBe(403);
  });

  it('principal (school_admin) signs off natively — no delegation needed', async () => {
    const { campusA } = await seedTwoCampuses();
    const principal = await seedUser('school_admin', { clientId: campusA });
    const proofId = await seedProofForCampus(campusA);
    const res = await request(app.getHttpServer())
      .post(`/api/v1/school/proofs/${proofId}/sign-off`)
      .set('Authorization', `Bearer ${principal.token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('approved');
  });

  it('school_coordinator cannot sign off proofs (no proof.approve permission)', async () => {
    const { campusA } = await seedTwoCampuses();
    const coord = await seedUser('school_coordinator', { clientId: campusA });
    const proofId = await seedProofForCampus(campusA);
    const res = await request(app.getHttpServer())
      .post(`/api/v1/school/proofs/${proofId}/sign-off`)
      .set('Authorization', `Bearer ${coord.token}`);
    expect(res.status).toBe(403); // RBAC: lacks proof.approve
  });

  // ─── helpers ──────────────────────────────────────────────────────────────
  /** Seed a vendor + campus + project + a draft proof; return the proof id. */
  async function seedProofForCampus(campusId: string): Promise<string> {
    const creator = await seedUser('school_admin', { clientId: campusId });
    const proj = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [campusId, 'Project X', creator.userId],
    );
    const proof = await pool.query(
      `INSERT INTO proofs (project_id, version, status) VALUES ($1,1,'draft') RETURNING id`,
      [proj.rows[0].id],
    );
    return proof.rows[0].id as string;
  }
});
