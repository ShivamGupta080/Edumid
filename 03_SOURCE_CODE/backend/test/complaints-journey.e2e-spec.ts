import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * J8 — Complaint journey (C37 lifecycle, C44 SLA, C56 reopen).
 * PRS C37: open → (assign/triage) → resolve → confirm-close, with the resolution
 * confirmed by the complainant/school side BEFORE closing (a resolved complaint
 * is not auto-closed; `confirmed` is an audit EVENT, not a status). Every
 * transition is audited (complaint_events) and persisted.
 *
 * Driven against the REAL HTTP surface (supertest) with REAL login tokens and
 * asserted against REAL DB rows (complaints + complaint_events) — not mocks.
 * Also asserts cross-tenant isolation (empty-not-leak): a complaint raised by
 * school A is invisible to school B's client-scoped token.
 */
describe('J8 complaint journey: open → assign → resolve → confirm-close (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  jest.setTimeout(60000);

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5433/edumid' });
  }, 60000);
  afterAll(async () => { await app.close(); await pool.end(); });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  /** Vendor (sub_vendor) + client (linked to that vendor) + vendor_admin token. */
  async function seedVendor(schoolCode: string) {
    const suffix = Date.now();
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`jr-${schoolCode}`, `V ${schoolCode}`],
    );
    const vendorId = v.rows[0].id as string;
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, servicing_vendor_id, status)
       VALUES ($1,$2,$3,$3,'active') RETURNING id`,
      [`${schoolCode}-${suffix}-${Math.floor(Math.random() * 1e6)}`, 'Journey School', vendorId],
    );
    const clientId = c.rows[0].id as string;
    const email = uniqueEmail('j8v');
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Vendor Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, await roleId('vendor_admin')]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, vendorId, clientId, userId: u.rows[0].id as string };
  }

  /** School-side client-scoped user token. */
  async function seedSchoolUser(clientId: string, roleKey: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId };
  }

  it('drives the full C37 lifecycle with real persistence', async () => {
    const vendor = await seedVendor('J8A');
    const principal = await seedSchoolUser(vendor.clientId, 'school_admin');

    // 1. Raise (open) — C37
    const raise = await request(app.getHttpServer())
      .post('/api/v1/complaints').set('Authorization', `Bearer ${principal.token}`)
      .send({ subject: 'ID card quality defect', detail: 'Cards have a misaligned print.', priority: 'High' });
    expect(raise.status).toBe(201);
    const id = raise.body.data.id as string;
    expect(raise.body.data.status).toBe('open');
    expect(raise.body.data.priority).toBe('High');

    // 2. List — visible to the own school (C37)
    const list = await request(app.getHttpServer())
      .get('/api/v1/complaints').set('Authorization', `Bearer ${principal.token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.some((c: any) => c.id === id)).toBe(true);

    // 3. SLA report (C44) — own school, 200
    const sla = await request(app.getHttpServer())
      .get('/api/v1/complaints/sla/report').set('Authorization', `Bearer ${principal.token}`);
    expect(sla.status).toBe(200);

    // 4. Assign / triage (C37) — to the servicing vendor
    const assign = await request(app.getHttpServer())
      .patch(`/api/v1/complaints/${id}/assign`).set('Authorization', `Bearer ${principal.token}`)
      .send({ vendorId: vendor.vendorId, note: 'triaged to vendor' });
    expect(assign.status).toBe(200);

    // 5. Resolve (C37 — NO auto-close; status stays resolved until confirmed)
    const resolve = await request(app.getHttpServer())
      .post(`/api/v1/complaints/${id}/resolve`).set('Authorization', `Bearer ${principal.token}`)
      .send({ note: 'resolved via journey' });
    expect(resolve.status).toBe(200);
    expect(resolve.body.data.status).toBe('resolved');

    // 6. Confirm-close (C37 — confirmed is an EVENT, then closed)
    const close = await request(app.getHttpServer())
      .post(`/api/v1/complaints/${id}/confirm-close`).set('Authorization', `Bearer ${principal.token}`)
      .send({ note: 'school confirms resolution' });
    expect(close.status).toBe(200);
    expect(close.body.data.status).toBe('closed');

    // 7. Detail — audit history intact (C37/C56)
    const detail = await request(app.getHttpServer())
      .get(`/api/v1/complaints/${id}`).set('Authorization', `Bearer ${principal.token}`);
    expect(detail.status).toBe(200);
    const actions = (detail.body.data.history ?? []).map((e: any) => e.action);
    for (const a of ['created', 'assigned', 'resolved', 'confirmed', 'closed']) {
      expect(actions).toContain(a);
    }

    // 8. REAL persistence — DB rows
    const row = await pool.query('SELECT status, resolved_at, closed_at FROM complaints WHERE id = $1', [id]);
    expect(row.rows[0].status).toBe('closed');
    expect(row.rows[0].resolved_at).not.toBeNull();
    expect(row.rows[0].closed_at).not.toBeNull();
    const evCount = await pool.query('SELECT count(*)::int AS n FROM complaint_events WHERE complaint_id = $1', [id]);
    expect(evCount.rows[0].n).toBeGreaterThanOrEqual(5);
  });

  // detail() reads `WHERE c.id = $1` on its own inline path, so a garbage /
  // non-UUID id must be rejected by the UUID-format guard BEFORE pg sees it —
  // otherwise pg raises 22P02 `invalid input syntax for type uuid` and the
  // route 500s. Live proof of the empty-not-leak convention (404, never 500).
  it('detail returns 404 (never 500) for a garbage / non-UUID complaint id', async () => {
    const vendor = await seedVendor('J8G');
    const principal = await seedSchoolUser(vendor.clientId, 'school_admin');
    const garbage = await request(app.getHttpServer())
      .get('/api/v1/complaints/not-a-uuid').set('Authorization', `Bearer ${principal.token}`);
    expect(garbage.status).toBe(404);
  });

  it('is tenant-isolated: another school cannot see or close the complaint (empty-not-leak)', async () => {
    const vendorA = await seedVendor('J8B');
    const principalA = await seedSchoolUser(vendorA.clientId, 'school_admin');
    const vendorB = await seedVendor('J8C');
    const principalB = await seedSchoolUser(vendorB.clientId, 'school_admin');

    const raise = await request(app.getHttpServer())
      .post('/api/v1/complaints').set('Authorization', `Bearer ${principalA.token}`)
      .send({ subject: 'School A issue', detail: 'only A should see this' });
    expect(raise.status).toBe(201);
    const id = raise.body.id as string;

    // School B list must NOT include A's complaint (empty-not-leak)
    const listB = await request(app.getHttpServer())
      .get('/api/v1/complaints').set('Authorization', `Bearer ${principalB.token}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.some((c: any) => c.id === id)).toBe(false);

    // School B cannot resolve A's complaint (404 empty-not-leak, not a 500/200)
    const resolveB = await request(app.getHttpServer())
      .post(`/api/v1/complaints/${id}/resolve`).set('Authorization', `Bearer ${principalB.token}`)
      .send({ note: 'not yours' });
    expect(resolveB.status).toBe(404);
  });
});
