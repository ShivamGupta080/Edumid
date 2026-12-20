import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { randomUUID } from 'node:crypto';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-81 (security + defect): `POST /notifications/send` — the notification
 * ORIGINATOR — had no caller-authority gate at all.
 *
 * The controller carries neither `@RequireScope` nor `@RequirePermission`
 * (documented "mixed-actor route"), and `NotificationsService.send()` never
 * consults `user.role` — only `dispatch()`/`deliveryLogs()` do (`isAdmin`).
 * The module's own contract says "POST /notifications/send — authorised
 * internal callers (system/role)", yet ANY authenticated token (student,
 * parent, teacher, driver) passed. Because the caller also supplies the
 * title/body, that is a notification-SPOOFING surface inside the tenant.
 *
 * Two further defects live in the same recipient resolver:
 *  • explicit `user_ids` were used AS GIVEN with no tenant narrowing, so a
 *    school-A caller could write a notification into a school-B user's feed
 *    (cross-tenant WRITE; `notifications.user_id` has no FK to enforce it).
 *  • the `audience_role` path queried columns that DO NOT EXIST
 *    (`users.role`, `users.is_active`, `users.vendor_id`) → pg 42703 → HTTP
 *    500, so the tenant-audience path has never worked. It is invisible to
 *    the unit spec because that spec mocks the pool.
 *
 * The allow-list is the module's documented "internal callers" set, so the
 * controls below pin that no approved flow is over-blocked: school_admin,
 * super_admin and a vendor_admin all still send.
 */
describe('POST /notifications/send caller authority + recipient scoping (D-81)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    // The event catalogue row this spec sends on (seeded by migration 0024;
    // re-asserted idempotently so the spec is self-contained).
    await pool.query(
      `INSERT INTO notification_events (event_key, category, channels, title_template, body_template)
       VALUES ('approval.granted','approval','in_app,email','Approval update','Your approval request has been updated.')
       ON CONFLICT (event_key) DO NOTHING`,
    );
  });
  // Cleanup MUST run before the pool is ended (Jest runs afterAll hooks in
  // declaration order), so the single teardown below owns both.

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  /** A unique vendor + school (`clients.school_code` partial UNIQUE index is live-only). */
  async function seedSchool(tag: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`${tag}-${Date.now()}`, `V ${tag}`],
    );
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${tag}-${Date.now()}`, `D-81 ${tag} School`, v.rows[0].id],
    );
    return { vendorId: v.rows[0].id as string, clientId: c.rows[0].id as string };
  }

  async function seedUser(opts: { clientId?: string; vendorId?: string; roleKey: string }) {
    const email = uniqueEmail(opts.roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, owner_vendor_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, opts.roleKey, opts.clientId ?? null, opts.vendorId ?? null],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(opts.roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    const token = login.body?.accessToken as string | undefined;
    if (!token) throw new Error(`seedUser(${opts.roleKey}) login failed: ${login.status} ${JSON.stringify(login.body)}`);
    return { token, userId, email };
  }

  const send = (token: string | null, body: Record<string, unknown>) => {
    const r = request(app.getHttpServer()).post('/api/v1/notifications/send').send(body);
    return token ? r.set('Authorization', `Bearer ${token}`) : r;
  };

  const rowsFor = async (userId: string) => {
    const r = await pool.query('SELECT id FROM notifications WHERE user_id = $1', [userId]);
    return r.rowCount ?? 0;
  };

  const seededUserIds: string[] = [];
  const seededEmails: string[] = [];
  const seededClients: string[] = [];
  const seededVendors: string[] = [];

  afterAll(async () => {
    if (seededUserIds.length) await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [seededUserIds]);
    if (seededEmails.length) {
      await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE email = ANY($1::text[]))', [seededEmails]);
      await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [seededEmails]);
    }
    if (seededClients.length) await pool.query('DELETE FROM clients WHERE id = ANY($1::uuid[])', [seededClients]);
    if (seededVendors.length) await pool.query('DELETE FROM vendors WHERE id = ANY($1::uuid[])', [seededVendors]);
    await app.close();
    await pool.end();
  });

  it('control: the school Principal still sends an in-app notification to a user in their own school', async () => {
    const a = await seedSchool('D81A');
    seededClients.push(a.clientId); seededVendors.push(a.vendorId);
    const principal = await seedUser({ clientId: a.clientId, roleKey: 'school_admin' });
    const student = await seedUser({ clientId: a.clientId, roleKey: 'student' });
    seededUserIds.push(principal.userId, student.userId); seededEmails.push(principal.email, student.email);

    const res = await send(principal.token, { event_key: 'approval.granted', user_ids: [student.userId] });
    expect(res.status).toBe(201);
    expect(res.body.data.recipients).toBe(1);
    expect(await rowsFor(student.userId)).toBeGreaterThan(0);
  });

  it('control: no token → 401', async () => {
    const res = await send(null, { event_key: 'approval.granted', user_ids: ['00000000-0000-4000-8000-000000000000'] });
    expect(res.status).toBe(401);
  });

  it('control: platform Super Admin still sends', async () => {
    const a = await seedSchool('D81B');
    seededClients.push(a.clientId); seededVendors.push(a.vendorId);
    const target = await seedUser({ clientId: a.clientId, roleKey: 'student' });
    const sa = await seedUser({ clientId: a.clientId, roleKey: 'super_admin' });
    seededUserIds.push(target.userId, sa.userId); seededEmails.push(target.email, sa.email);

    const res = await send(sa.token, { event_key: 'approval.granted', user_ids: [target.userId] });
    expect(res.status).toBe(201);
  });

  it.each(['student', 'parent', 'teacher', 'driver'])(
    'D-81: a %s token may NOT originate a notification → 403',
    async (roleKey) => {
      const a = await seedSchool(`D81C${roleKey.slice(0, 2)}`);
      seededClients.push(a.clientId); seededVendors.push(a.vendorId);
      const caller = await seedUser({ clientId: a.clientId, roleKey });
      const victim = await seedUser({ clientId: a.clientId, roleKey: 'student' });
      seededUserIds.push(caller.userId, victim.userId); seededEmails.push(caller.email, victim.email);

      const res = await send(caller.token, {
        event_key: 'approval.granted',
        user_ids: [victim.userId],
        title: 'Fee payment overdue',
        body: 'Pay immediately or your child will be removed from the roll.',
      });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('NOT_AUTHORISED');
      expect(await rowsFor(victim.userId)).toBe(0);
    },
  );

  it('D-81: explicit user_ids are narrowed to the caller’s tenant (no cross-tenant write)', async () => {
    const a = await seedSchool('D81D');
    const b = await seedSchool('D81E');
    seededClients.push(a.clientId, b.clientId); seededVendors.push(a.vendorId, b.vendorId);
    const principalA = await seedUser({ clientId: a.clientId, roleKey: 'school_admin' });
    const studentB = await seedUser({ clientId: b.clientId, roleKey: 'student' });
    seededUserIds.push(principalA.userId, studentB.userId); seededEmails.push(principalA.email, studentB.email);

    const res = await send(principalA.token, { event_key: 'approval.granted', user_ids: [studentB.userId] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('NO_RECIPIENTS');
    expect(await rowsFor(studentB.userId)).toBe(0);
  });

  it('D-81: an unknown-but-valid uuid resolves to no recipients (400), never a row', async () => {
    const a = await seedSchool('D81F');
    seededClients.push(a.clientId); seededVendors.push(a.vendorId);
    const principal = await seedUser({ clientId: a.clientId, roleKey: 'school_admin' });
    seededUserIds.push(principal.userId); seededEmails.push(principal.email);

    const ghost = randomUUID(); // unique per run — a fixed id inherits rows from an earlier run
    seededUserIds.push(ghost);
    const res = await send(principal.token, { event_key: 'approval.granted', user_ids: [ghost] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('NO_RECIPIENTS');
    expect(await rowsFor(ghost)).toBe(0);
  });

  it('D-81: audience_role resolves the caller’s OWN tenant (was pg 42703 → 500)', async () => {
    const a = await seedSchool('D81G');
    const b = await seedSchool('D81H');
    seededClients.push(a.clientId, b.clientId); seededVendors.push(a.vendorId, b.vendorId);
    const principalA = await seedUser({ clientId: a.clientId, roleKey: 'school_admin' });
    const studentA = await seedUser({ clientId: a.clientId, roleKey: 'student' });
    const studentB = await seedUser({ clientId: b.clientId, roleKey: 'student' });
    seededUserIds.push(principalA.userId, studentA.userId, studentB.userId);
    seededEmails.push(principalA.email, studentA.email, studentB.email);

    const res = await send(principalA.token, { event_key: 'approval.granted', audience_role: 'student' });
    expect(res.status).toBe(201);
    expect(res.body.data.recipients).toBeGreaterThanOrEqual(1);
    expect(await rowsFor(studentA.userId)).toBeGreaterThan(0);
    expect(await rowsFor(studentB.userId)).toBe(0);
  });

  it('D-81: a vendor_admin still sends to a user in their own vendor org', async () => {
    const a = await seedSchool('D81I');
    seededClients.push(a.clientId); seededVendors.push(a.vendorId);
    const vAdmin = await seedUser({ vendorId: a.vendorId, roleKey: 'vendor_admin' });
    const vStaff = await seedUser({ vendorId: a.vendorId, roleKey: 'vendor_staff' });
    seededUserIds.push(vAdmin.userId, vStaff.userId); seededEmails.push(vAdmin.email, vStaff.email);

    const res = await send(vAdmin.token, { event_key: 'approval.granted', user_ids: [vStaff.userId] });
    expect(res.status).toBe(201);
    expect(res.body.data.recipients).toBe(1);
  });
});
