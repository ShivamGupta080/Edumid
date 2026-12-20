import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * Commerce (school-side lists + the ID-card formset) and the custom settings
 * store (C23 per-tenant config) (e2e) — D-73b.
 *
 * Both modules had ZERO coverage at BOTH tiers (no `*.spec.ts`, no e2e), so
 * `POST /forms` (a jsonb upsert) and `PUT /settings/:scope` (an ON CONFLICT
 * against an EXPRESSION index) had never executed their SQL. D-71 is the
 * precedent: a mocked pool cannot prove a query parses or that an ON CONFLICT
 * arbiter matches the real index, so an unexercised write route can 500 on
 * every call and still look healthy.
 *
 * Asserts the contracts: the principal's own-school lists, the formset upsert
 * being idempotent (one row per client, not a duplicate), cross-school
 * isolation, the scope guard on the client-only lists, and the settings
 * scope/role gates (a teacher holds settings.view? no — 403; a principal can
 * write its OWN campus namespace but never the platform one).
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('Commerce lists + formset + settings store (e2e) — D-73b', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  const made = {
    vendors: [] as string[],
    clients: [] as string[],
    users: [] as string[],
  };

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({
      connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid',
    });
  });

  afterAll(async () => {
    const q = (sql: string, params: unknown[]) => pool.query(sql, params).catch(() => undefined);
    if (made.clients.length) {
      await q('DELETE FROM form_settings WHERE client_id = ANY($1::uuid[])', [made.clients]);
      await q('DELETE FROM settings WHERE scope = ANY($1::text[]) AND scope_id = ANY($2::uuid[])', [
        ['client', 'role', 'vendor'],
        made.clients,
      ]);
    }
    if (made.users.length) {
      await q('DELETE FROM user_roles WHERE user_id = ANY($1::uuid[])', [made.users]);
      await q('DELETE FROM users WHERE id = ANY($1::uuid[])', [made.users]);
    }
    if (made.clients.length) await q('DELETE FROM clients WHERE id = ANY($1::uuid[])', [made.clients]);
    if (made.vendors.length) await q('DELETE FROM vendors WHERE id = ANY($1::uuid[])', [made.vendors]);
    await app.close();
    await pool.end();
  });

  let seq = 0;
  const tag = (p: string) => `${p}${Date.now().toString(36).slice(-5)}${(++seq).toString(36)}`;

  async function seedVendor() {
    const code = `mID73b${Date.now().toString(36).slice(-5)}${(++seq).toString(36)}`.slice(0, 24);
    const r = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'main_vendor','active') RETURNING id`,
      [code, `D73b ${code}`],
    );
    made.vendors.push(r.rows[0].id);
    return r.rows[0].id as string;
  }

  async function seedClient(ownerVendorId: string) {
    const code = `sc73b${Date.now().toString(36).slice(-6)}${(++seq).toString(36)}`.slice(0, 24);
    const r = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [code, `D73b School ${code}`, ownerVendorId],
    );
    made.clients.push(r.rows[0].id);
    return r.rows[0].id as string;
  }

  async function seedLogin(roleKey: string, scope: { vendorId?: string; clientId?: string }) {
    const email = uniqueEmail(`d73b-${roleKey}`);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status,
                          email_verified, phone_verified, owner_vendor_id, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, `D73b ${roleKey}`, scope.vendorId ?? null, scope.clientId ?? null],
    );
    const userId = u.rows[0].id as string;
    made.users.push(userId);
    const role = await pool.query('SELECT id FROM roles WHERE key = $1', [roleKey]);
    expect(role.rows[0]?.id).toBeTruthy();
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
      userId,
      role.rows[0].id,
    ]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(login.status).toBe(200);
    return { token: login.body.accessToken as string, userId };
  }

  // ───────────────────────── commerce lists ─────────────────────────

  it('GET /client/orders, /client/quotes and /client/shipments answer a principal with an own-school list', async () => {
    const vendorId = await seedVendor();
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('school_admin', { clientId });

    for (const path of ['/api/v1/client/orders', '/api/v1/client/quotes', '/api/v1/client/shipments']) {
      const res = await request(app.getHttpServer()).get(path).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    }
  });

  it('the client-only lists refuse a vendor caller (403) and an anonymous caller (401)', async () => {
    const vendorId = await seedVendor();
    const vendor = await seedLogin('vendor_admin', { vendorId });

    const anon = await request(app.getHttpServer()).get('/api/v1/client/orders');
    expect(anon.status).toBe(401);

    const scoped = await request(app.getHttpServer())
      .get('/api/v1/client/orders')
      .set('Authorization', `Bearer ${vendor.token}`);
    expect([401, 403]).toContain(scoped.status);
  });

  it('POST /forms upserts ONE row per client (idempotent), readable back through GET /forms', async () => {
    const vendorId = await seedVendor();
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('school_admin', { clientId });

    const first = await request(app.getHttpServer())
      .post('/api/v1/forms')
      .set('Authorization', `Bearer ${token}`)
      .send({ settings: { fields: ['full_name', 'class'], orientation: 'portrait' } });
    expect(first.status).toBe(201);
    expect(first.body.data.id).toMatch(UUID_RE);
    expect(first.body.data.settings.orientation).toBe('portrait');

    const second = await request(app.getHttpServer())
      .post('/api/v1/forms')
      .set('Authorization', `Bearer ${token}`)
      .send({ settings: { fields: ['full_name'], orientation: 'landscape' } });
    expect(second.status).toBe(201);
    // ON CONFLICT (client_id) DO UPDATE — the SAME row is updated, never a duplicate.
    expect(second.body.data.id).toBe(first.body.data.id);

    const rows = await pool.query('SELECT count(*)::int AS n FROM form_settings WHERE client_id = $1', [clientId]);
    expect(rows.rows[0].n).toBe(1);

    const list = await request(app.getHttpServer())
      .get('/api/v1/forms')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    const row = list.body.data.find((f: any) => f.id === first.body.data.id);
    expect(row).toBeTruthy();
    expect(row.settings.orientation).toBe('landscape');
  });

  it('POST /forms rejects a non-object settings payload (400) and never writes a row', async () => {
    const vendorId = await seedVendor();
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('school_admin', { clientId });

    const asArray = await request(app.getHttpServer())
      .post('/api/v1/forms')
      .set('Authorization', `Bearer ${token}`)
      .send({ settings: [1, 2, 3] });
    expect(asArray.status).toBe(400);
    expect(asArray.body.code).toBe('INVALID_SETTINGS');

    const absent = await request(app.getHttpServer())
      .post('/api/v1/forms')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(absent.status).toBe(400);
    expect(absent.body.code).toBe('INVALID_SETTINGS');

    const n = await pool.query('SELECT count(*)::int AS n FROM form_settings WHERE client_id = $1', [clientId]);
    expect(n.rows[0].n).toBe(0);
  });

  it('a school never reads another school form settings (empty-not-leak)', async () => {
    const vendorId = await seedVendor();
    const clientA = await seedClient(vendorId);
    const clientB = await seedClient(vendorId);
    const a = await seedLogin('school_admin', { clientId: clientA });
    const b = await seedLogin('school_admin', { clientId: clientB });

    const saved = await request(app.getHttpServer())
      .post('/api/v1/forms')
      .set('Authorization', `Bearer ${a.token}`)
      .send({ settings: { owner: 'school-a' } });
    expect(saved.status).toBe(201);

    const bList = await request(app.getHttpServer()).get('/api/v1/forms').set('Authorization', `Bearer ${b.token}`);
    expect(bList.status).toBe(200);
    expect(bList.body.data.find((f: any) => f.id === saved.body.data.id)).toBeUndefined();
  });

  // ───────────────────────── settings store (C23) ─────────────────────────

  it('PUT /settings/client upserts one key in the caller OWN campus namespace, readable back', async () => {
    const vendorId = await seedVendor();
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('school_admin', { clientId });

    const put = await request(app.getHttpServer())
      .put('/api/v1/settings/client')
      .set('Authorization', `Bearer ${token}`)
      .send({ key: tag('theme.'), value: { accent: '#00696e' } });
    expect([200, 201]).toContain(put.status);
    expect(put.body.data.key).toBeTruthy();

    const list = await request(app.getHttpServer())
      .get('/api/v1/settings/client')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    const row = list.body.data.find((s: any) => s.key === put.body.data.key);
    expect(row).toBeTruthy();
    expect(row.value.accent).toBe('#00696e');

    // scope_id is the VERIFIED token client, never a body value
    const stored = await pool.query('SELECT scope_id FROM settings WHERE key = $1 AND scope = $2', [
      put.body.data.key,
      'client',
    ]);
    expect(stored.rows[0].scope_id).toBe(clientId);
  });

  it('PUT /settings/client is idempotent per key (last writer wins, one row)', async () => {
    const vendorId = await seedVendor();
    const clientId = await seedClient(vendorId);
    const { token } = await seedLogin('school_admin', { clientId });
    const key = tag('gate.');

    const a = await request(app.getHttpServer())
      .put('/api/v1/settings/client')
      .set('Authorization', `Bearer ${token}`)
      .send({ key, value: { enabled: false } });
    expect([200, 201]).toContain(a.status);
    const b = await request(app.getHttpServer())
      .put('/api/v1/settings/client')
      .set('Authorization', `Bearer ${token}`)
      .send({ key, value: { enabled: true } });
    expect([200, 201]).toContain(b.status);

    const rows = await pool.query(
      `SELECT count(*)::int AS n, max(value::text) AS v FROM settings WHERE scope = 'client' AND scope_id = $1 AND key = $2`,
      [clientId, key],
    );
    expect(rows.rows[0].n).toBe(1);
    expect(rows.rows[0].v).toContain('true');
  });

  it('settings are gated by permission and scope: teacher 403, platform scope 403, bad scope 400', async () => {
    const vendorId = await seedVendor();
    const clientId = await seedClient(vendorId);
    const teacher = await seedLogin('teacher', { clientId });
    const principal = await seedLogin('school_admin', { clientId });

    const teacherRead = await request(app.getHttpServer())
      .get('/api/v1/settings/client')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(teacherRead.status).toBe(403);

    const platform = await request(app.getHttpServer())
      .put('/api/v1/settings/platform')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({ key: 'x.y', value: { a: 1 } });
    expect(platform.status).toBe(403);
    expect(platform.body.code).toBe('SCOPE');

    const bad = await request(app.getHttpServer())
      .get('/api/v1/settings/not-a-scope')
      .set('Authorization', `Bearer ${principal.token}`);
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('BAD_SCOPE');

    const missingKey = await request(app.getHttpServer())
      .put('/api/v1/settings/client')
      .set('Authorization', `Bearer ${principal.token}`)
      .send({ value: { a: 1 } });
    expect(missingKey.status).toBe(400);
    expect(missingKey.body.code).toBe('BAD_KEY');
  });
});
