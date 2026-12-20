import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-97 (P1 SECURITY) — `GET /api/v1/school/delegations` (the R-2 delegation
 * LEDGER) carried `@RequireScope('client')` ONLY and the service applied no
 * role gate, so EVERY client-scoped role (student, parent, teacher, staff,
 * driver) read the campus's whole delegation list: who delegated which
 * authority to whom, with the Principal's and the delegate's `full_name`,
 * the authority string (`proof.approve`, …), the campus id and the
 * granted/revoked/expiry dates. That is an access-control map — exactly the
 * information an attacker uses to pick a delegate to target — and the same
 * school-wide-read shape as D-75 / D-84 / D-87 (a client-scope decorator is
 * NOT an authorization gate).
 *
 * Caller matrix (grep'd, not guessed): `grep -rn "delegation" mobile/lib`
 * returns ZERO `api.schoolDelegations()` call sites — the principal's
 * "Approval delegation" card is explicitly read-only/honest-blocked
 * (`principal_access.dart:700`, `principal_extras.dart:2130`) — and
 * `web/src` has no caller either. So there is no end-recipient consumer to
 * preserve and the fix is the role gate (the GRANTOR set), not an own-row
 * narrowing with no consumer.
 *
 * The controls below are green BEFORE the fix (the principal keeps its own
 * ledger, an anon caller 401s, a foreign campus gets an empty list); the five
 * end-recipient cases are RED before it (200 where 403 is required).
 */
describe('D-97 school delegation ledger access (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({
      connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5433/edumid',
    });
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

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
      [`${code}-${Date.now()}`, `Test School ${code}`, v.rows[0].id],
    );
    return c.rows[0].id as string;
  }

  async function seedUser(clientId: string, roleKey: string): Promise<{ token: string; userId: string }> {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (id, email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES (gen_random_uuid(), $1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, uniquePhone(), hash, `${roleKey} reader`, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
      userId,
      await roleId(roleKey),
    ]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    if (!login.body?.accessToken) {
      throw new Error(`seedUser(${roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
    }
    return { token: login.body.accessToken as string, userId };
  }

  const listDelegations = (token: string) =>
    request(app.getHttpServer()).get('/api/v1/school/delegations').set('Authorization', `Bearer ${token}`);

  it('principal keeps its campus ledger, every end-recipient role is refused, anon 401, foreign campus empty', async () => {
    const clientId = await seedSchool('D97-A');
    const principal = await seedUser(clientId, 'school_admin');
    const vp = await seedUser(clientId, 'vice_principal');
    const student = await seedUser(clientId, 'student');
    const parent = await seedUser(clientId, 'parent');
    const teacher = await seedUser(clientId, 'teacher');
    const staff = await seedUser(clientId, 'staff');
    const driver = await seedUser(clientId, 'driver');

    // A real grant, so the payload being protected is a REAL ledger row (not an empty list).
    const grant = await request(app.getHttpServer())
      .post('/api/v1/school/delegations')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({ delegate_id: vp.userId, authority: 'proof.approve' });
    expect(grant.status).toBe(201);

    // CONTROL 1 — the Principal (grantor set) still reads the whole ledger.
    const own = await listDelegations(principal.token);
    expect(own.status).toBe(200);
    const rows = own.body.data as Array<Record<string, string>>;
    expect(rows.some((r) => r.id === grant.body.data.id)).toBe(true);
    const row = rows.find((r) => r.id === grant.body.data.id)!;
    expect(row.authority).toBe('proof.approve');
    expect(row.delegate_name).toBeTruthy();

    // CONTROL 2 — no token at all.
    const anon = await request(app.getHttpServer()).get('/api/v1/school/delegations');
    expect(anon.status).toBe(401);

    // CONTROL 3 — empty-not-leak: another campus sees nothing.
    const foreignClient = await seedSchool('D97-B');
    const foreignPrincipal = await seedUser(foreignClient, 'school_admin');
    const foreign = await listDelegations(foreignPrincipal.token);
    expect(foreign.status).toBe(200);
    expect(foreign.body.data).toEqual([]);

    // CONTROL 4 — the whole grantor set still reads (a typo in one allow-list member
    // would silently deny every Super Principal, and nothing else would fail).
    for (const role of ['super_principal', 'super_admin'] as const) {
      const grantor = await seedUser(clientId, role);
      const res = await listDelegations(grantor.token);
      expect(`${role}:${res.status}`).toBe(`${role}:200`);
      expect((res.body.data as Array<Record<string, string>>).some((r) => r.id === grant.body.data.id)).toBe(true);
    }

    // DEFECT — the access-control map must not be readable by end-recipient roles.
    for (const [role, who] of [
      ['student', student],
      ['parent', parent],
      ['teacher', teacher],
      ['staff', staff],
      ['driver', driver],
    ] as const) {
      const res = await listDelegations(who.token);
      expect(`${role}:${res.status}`).toBe(`${role}:403`);
      // Pin the SOURCE of the 403: a role that lost its client claim would 403 at
      // ScopeGuard instead, which would pass a status-only assertion while the
      // service gate was broken.
      expect(`${role}:${res.body.code}`).toBe(`${role}:NOT_AUTHORISED`);
    }
  });

  it('a foreign-campus delegation id never leaks into the ledger (campus scoping survives the gate)', async () => {
    const clientA = await seedSchool('D97-C');
    const clientB = await seedSchool('D97-D');
    const principalA = await seedUser(clientA, 'school_admin');
    const principalB = await seedUser(clientB, 'school_admin');
    const vpB = await seedUser(clientB, 'vice_principal');

    const grantB = await request(app.getHttpServer())
      .post('/api/v1/school/delegations')
      .set('Authorization', `Bearer ${principalB.token}`)
      .send({ delegate_id: vpB.userId, authority: 'proof.approve' });
    expect(grantB.status).toBe(201);

    const listA = await listDelegations(principalA.token);
    expect(listA.status).toBe(200);
    expect((listA.body.data as Array<Record<string, string>>).some((r) => r.id === grantB.body.data.id)).toBe(false);
  });

  it('an end-recipient gets the SAME answer for a real and an unknown delegation id on revoke (no id oracle)', async () => {
    const clientId = await seedSchool('D97-E');
    const principal = await seedUser(clientId, 'school_admin');
    const vp = await seedUser(clientId, 'vice_principal');
    const student = await seedUser(clientId, 'student');

    const grant = await request(app.getHttpServer())
      .post('/api/v1/school/delegations')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({ delegate_id: vp.userId, authority: 'proof.approve' });
    expect(grant.status).toBe(201);

    const revoke = (token: string, id: string) =>
      request(app.getHttpServer())
        .post(`/api/v1/school/delegations/${id}/revoke`)
        .set('Authorization', `Bearer ${token}`);

    const realId = await revoke(student.token, grant.body.data.id);
    const unknownId = await revoke(student.token, '99999999-9999-4999-8999-999999999999');
    expect(`real:${realId.status}`).toBe('real:403');
    expect(`unknown:${unknownId.status}`).toBe('unknown:403');
    expect(`real:${realId.body.code}`).toBe('real:NOT_AUTHORISED');
    expect(`unknown:${unknownId.body.code}`).toBe('unknown:NOT_AUTHORISED');

    // CONTROL — the delegating Principal still revokes (the gate does not over-block).
    const ok = await revoke(principal.token, grant.body.data.id);
    expect(ok.status).toBe(200);
    expect(ok.body.data.is_active).toBe(false);
  });
});
