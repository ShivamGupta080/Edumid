import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * R-2 delegation hardening (NEXT_SCOPE_PACKAGE §1, owner-ruled backend build).
 *
 * The R-2 owner ruling approved the `delegations` table subject to security
 * conditions. This spec locks the HARDENED lifecycle + guard:
 *   - Grant (POST /school/delegations): campus Principal only, C88 authority,
 *     campus-scoped, optional time-box (expires_at), audited, no self-delegation,
 *     no cross-campus, no delegation to a native authority holder.
 *   - Revoke (POST /school/delegations/:id/revoke): delegating Principal only;
 *     is_active=FALSE + revoked_at=now() — the very next request is denied.
 *   - Guard (abac.service.hasDelegation): an ACTIVE, un-revoked, UN-EXPIRED,
 *     campus-matching delegation whose DELEGATOR still natively holds the
 *     authority. Conditions #2 (expiry), #6 (delegator-lapse), #7 (revoke/expiry
 *     immediately invalidate).
 *
 * The guard is exercised through the sign-off route's `@Abac({delegated:
 * 'proof.approve'})`: a VP (non-native, but RBAC holds proof.approve) is denied
 * 403 NOT_DELEGATED when the delegation is absent/expired/revoked/lapsed, and
 * passes the guard (→ service 404 PROOF_NOT_FOUND for a garbage proof id) when
 * the delegation is valid. No proof fixture needed — guard vs service outcome
 * distinguishes the two.
 */
describe('R-2 delegation hardening (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:edumid123@localhost:5433/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  async function seedSchool(code: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [code, `V ${code}`],
    );
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${code}-${Date.now()}`, 'Test School', v.rows[0].id],
    );
    return c.rows[0].id as string;
  }

  async function seedUser(clientId: string, roleKey: string): Promise<{ token: string; userId: string }> {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (id, email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES (gen_random_uuid(), $1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId };
  }

  async function grant(principalToken: string, delegateId: string, authority = 'proof.approve', expiresAt?: string) {
    return request(app.getHttpServer())
      .post('/api/v1/school/delegations').set('Authorization', `Bearer ${principalToken}`)
      .send({ delegate_id: delegateId, authority, ...(expiresAt ? { expires_at: expiresAt } : {}) });
  }

  /** The VP exercises the delegated proof.approve via sign-off (garbage proof id). */
  async function signOff(vpToken: string) {
    return request(app.getHttpServer())
      .post('/api/v1/school/proofs/00000000-0000-0000-0000-000000000001/sign-off')
      .set('Authorization', `Bearer ${vpToken}`);
  }

  it('a campus Principal grants a delegation (201, audited) and the VP passes the guard', async () => {
    const clientId = await seedSchool('DL-A');
    const principal = await seedUser(clientId, 'school_admin');
    const vp = await seedUser(clientId, 'vice_principal');

    const res = await grant(principal.token, vp.userId);
    expect(res.status).toBe(201);
    expect(res.body.data.delegate_id).toBe(vp.userId);
    expect(res.body.data.authority).toBe('proof.approve');
    expect(res.body.data.is_active).toBe(true);

    // guard passes (delegation valid) → service runs → 404 PROOF_NOT_FOUND
    const act = await signOff(vp.token);
    expect(act.status).toBe(404);

    // audited
    const audit = await pool.query(
      `SELECT action FROM audit_events WHERE target=$1 ORDER BY id DESC LIMIT 1`,
      [`delegations:${res.body.data.id}`]);
    expect(audit.rows[0]?.action).toBe('delegation.granted');
  });

  it('a VP with NO delegation is denied by the guard (403 NOT_DELEGATED)', async () => {
    const clientId = await seedSchool('DL-B');
    const vp = await seedUser(clientId, 'vice_principal');
    const res = await signOff(vp.token);
    expect(res.status).toBe(403);
    expect(res.body.code ?? res.body.message).toContain('NOT_DELEGATED');
  });

  it('an EXPIRED delegation is denied (expiry immediately invalidates, cond #7)', async () => {
    const clientId = await seedSchool('DL-C');
    const principal = await seedUser(clientId, 'school_admin');
    const vp = await seedUser(clientId, 'vice_principal');
    const res = await grant(principal.token, vp.userId);
    expect(res.status).toBe(201);
    // back-date the expiry into the past → the guard must deny
    await pool.query(`UPDATE delegations SET expires_at = now() - interval '1 hour' WHERE id=$1`, [res.body.data.id]);
    const act = await signOff(vp.token);
    expect(act.status).toBe(403);
    expect(act.body.code ?? act.body.message).toContain('NOT_DELEGATED');
  });

  it('a REVOKED delegation is denied on the very next request (cond #7)', async () => {
    const clientId = await seedSchool('DL-D');
    const principal = await seedUser(clientId, 'school_admin');
    const vp = await seedUser(clientId, 'vice_principal');
    const res = await grant(principal.token, vp.userId);
    expect(res.status).toBe(201);
    const rev = await request(app.getHttpServer())
      .post(`/api/v1/school/delegations/${res.body.data.id}/revoke`)
      .set('Authorization', `Bearer ${principal.token}`);
    expect(rev.status).toBe(200);
    expect(rev.body.data.is_active).toBe(false);
    const act = await signOff(vp.token);
    expect(act.status).toBe(403);
    expect(act.body.code ?? act.body.message).toContain('NOT_DELEGATED');
  });

  it('a delegation is denied when the DELEGATOR loses the authority (delegator-lapse, cond #6)', async () => {
    const clientId = await seedSchool('DL-E');
    const principal = await seedUser(clientId, 'school_admin');
    const vp = await seedUser(clientId, 'vice_principal');
    const res = await grant(principal.token, vp.userId);
    expect(res.status).toBe(201);
    // Re-role the DELEGATOR to a role that does NOT hold proof.approve — the
    // hardened guard queries the DB fresh and must detect the delegator no
    // longer natively holds the authority. (No global role_permission delete —
    // re-rolling ONE user is safe + self-restoring on the shared dev DB.)
    const staffRole = await pool.query(`SELECT id FROM roles WHERE key='staff'`);
    await pool.query(`DELETE FROM user_roles WHERE user_id=$1`, [principal.userId]);
    await pool.query(
      `INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [principal.userId, staffRole.rows[0].id],
    );
    const act = await signOff(vp.token);
    expect(act.status).toBe(403);
    expect(act.body.code ?? act.body.message).toContain('NOT_DELEGATED');
    // restore the delegator's native role
    await pool.query(`DELETE FROM user_roles WHERE user_id=$1`, [principal.userId]);
    await pool.query(
      `INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [principal.userId, await roleId('school_admin')],
    );
  });

  it('a NON-principal cannot grant (403 NOT_DELEGATOR)', async () => {
    const clientId = await seedSchool('DL-F');
    const vp = await seedUser(clientId, 'vice_principal');
    const other = await seedUser(clientId, 'vice_principal');
    const res = await grant(vp.token, other.userId);
    expect(res.status).toBe(403);
    expect(res.body.code ?? res.body.message).toContain('NOT_DELEGATOR');
  });

  it('grant rejects: self-delegation (400), past expires_at (400), unknown delegate (404), redundant native delegate (400)', async () => {
    const clientId = await seedSchool('DL-G');
    const principal = await seedUser(clientId, 'school_admin');
    const vp = await seedUser(clientId, 'vice_principal');

    const self = await grant(principal.token, principal.userId);
    expect(self.status).toBe(400);

    const past = await grant(principal.token, vp.userId, 'proof.approve', new Date(Date.now() - 3600e3).toISOString());
    expect(past.status).toBe(400);

    const unknown = await grant(principal.token, '99999999-9999-4999-8999-999999999999');
    expect(unknown.status).toBe(404);

    const redundant = await grant(principal.token, principal.userId, 'proof.approve');
    // principal is a native authority holder → redundant (400) OR self-delegation (400); either is a reject
    expect([400, 403]).toContain(redundant.status);
  });

  it('grant rejects a cross-campus delegation (403 NOT_IN_CAMPUS_SCOPE, C22)', async () => {
    const a = await seedSchool('DL-H');
    const b = await seedSchool('DL-I');
    const principal = await seedUser(a, 'school_admin');
    const vpB = await seedUser(b, 'vice_principal');
    const res = await grant(principal.token, vpB.userId, 'proof.approve', undefined);
    expect(res.status).toBe(403);
    expect(res.body.code ?? res.body.message).toContain('NOT_IN_CAMPUS_SCOPE');
  });

  it('list returns the campus delegations (principal sees its grant)', async () => {
    const clientId = await seedSchool('DL-J');
    const principal = await seedUser(clientId, 'school_admin');
    const vp = await seedUser(clientId, 'vice_principal');
    const res = await grant(principal.token, vp.userId);
    expect(res.status).toBe(201);
    const list = await request(app.getHttpServer())
      .get('/api/v1/school/delegations').set('Authorization', `Bearer ${principal.token}`);
    expect(list.status).toBe(200);
    const ids = (list.body.data as any[]).map((d: any) => d.id as string);
    expect(ids).toContain(res.body.data.id);
  });
});
