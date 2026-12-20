import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-76 sweep — `photos` + `templates` module (D-95).
 *
 * `photos.controller.ts` (11 routes) and `templates.controller.ts` (5 routes) put
 * `@RequireScope('vendor')` on every route and nothing else. `ScopeGuard`
 * resolves the `vendor` claim as `users.owner_vendor_id`, and D-021-provisioned
 * STUDENT logins (plus every signup-approved principal) carry the school's
 * owner_vendor_id AS that claim — so a real student token satisfies
 * `@RequireScope('vendor')`, and `PhotosService` / `TemplatesService` then scope
 * to `user.vendor`, which for a school token is the school's OWN vendor.
 *
 * Result on the unfixed code: a student token could LIST the school's photo
 * assets (student photos), REGISTER a photo, approve/reject another child's
 * photo, run bulk-match (writing `students.photo_asset_id`) and read/create the
 * school's ID-card templates and proofs — the D-93/D-94 shape on a new module.
 *
 * Caller matrix (grep'd, not guessed): the photos/templates surface is consumed
 * ONLY by the vendor-side web consoles — `web/src/app/vendor/photo-studio/page.tsx`
 * and `web/src/app/data-clerk/page.tsx`; `mobile/lib` honest-blocks it (principal,
 * teacher and vendor screens all say "vendor/client flow only"). `web/src/app/
 * clients/[clientId]/page.tsx` does POST a photo, but that page's own reads
 * (`listClients` D-94, `listStudents` D-94) already 403 for a school token, so
 * its `school_admin` branch is unreachable — not a consumer this fix strands.
 *
 * Contract change to record (owner review, D-95a): `templates.controller.ts`
 * documents a school-side sign-off ("a VP/Coordinator approves a version only
 * when the Principal delegated `proof.approve` — C36/C88/C89") and decorates 3
 * routes with `@Abac({campus:true})`, whose CAMPUS_GATED set is entirely
 * school-side roles. After this gate no campus-gated role can reach those
 * routes, so that ABAC decoration is dead. Nothing is stranded — no web/mobile
 * caller exists — and the shipped school-side sign-off is
 * `POST /school/proofs/:proofId/sign-off` (`school-proof.controller.ts`,
 * `@RequireScope('client')` with its own ABAC). Recorded for the owner.
 *
 * Gate: `assertVendorSide(user)` as the FIRST statement of every entry point —
 * a caller carrying a CLIENT claim is school-side (D-91's discriminator) and is
 * refused 403 NOT_AUTHORISED; vendor-side callers keep the tenant scoping the
 * service already applies; `super_admin` bypasses.
 */
describe('Photos/templates vendor-side authority (D-95) (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  const clients: string[] = [];
  const vendors: string[] = [];

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5433/edumid' });
  });

  afterAll(async () => {
    const ids = [...new Set(clients)];
    if (ids.length) {
      await pool.query('DELETE FROM photo_review_events WHERE photo_id IN (SELECT id FROM photo_assets WHERE client_id = ANY($1::uuid[]))', [ids]);
      await pool.query('DELETE FROM photo_assets WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM students WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = ANY($1::uuid[]))', [ids]);
      await pool.query('DELETE FROM users WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM clients WHERE id = ANY($1::uuid[])', [ids]);
    }
    if (vendors.length) {
      await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE owner_vendor_id = ANY($1::uuid[]))', [vendors]);
      await pool.query('DELETE FROM users WHERE owner_vendor_id = ANY($1::uuid[])', [vendors]);
      await pool.query('DELETE FROM vendors WHERE id = ANY($1::uuid[])', [vendors]);
    }
    await app.close();
    await pool.end();
  });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  /** One school (client) owned by a unique vendor, per run. */
  async function seedSchool(code: string) {
    const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'main_vendor','active') RETURNING id`,
      [`${code}-${suffix}`, `V ${code}`],
    );
    vendors.push(v.rows[0].id as string);
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${code}-${suffix}`, `School ${code}`, v.rows[0].id],
    );
    clients.push(c.rows[0].id as string);
    return { clientId: c.rows[0].id as string, vendorId: v.rows[0].id as string };
  }

  /** A real photo asset on the school, owned (through the client) by its vendor. */
  async function seedPhoto(clientId: string, url: string) {
    const r = await pool.query(
      `INSERT INTO photo_assets (client_id, source, original_url, match_key, ai_status, review_status)
       VALUES ($1,'upload',$2,NULL,'success','pending') RETURNING id`,
      [clientId, url],
    );
    return r.rows[0].id as string;
  }

  async function seedUser(clientId: string | null, roleKey: string, vendorId: string | null = null) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, owner_vendor_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, `${roleKey}-seed`, clientId, vendorId],
    );
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
      u.rows[0].id,
      await roleId(roleKey),
    ]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(login.status).toBe(200);
    return login.body.accessToken as string;
  }

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  it('D-95: a D-021-shaped STUDENT token cannot read or write the photo studio', async () => {
    const { clientId, vendorId } = await seedSchool('PVA1');
    const photoId = await seedPhoto(clientId, 's3://pva1/child.jpg');

    // The student is provisioned the way D-021 does it: the school's
    // owner_vendor_id rides as the `vendor` claim — the claim
    // @RequireScope('vendor') accepts. The denials below therefore prove the
    // bypass is closed for the REAL token shape, not one the product never makes.
    const student = await seedUser(clientId, 'student', vendorId);
    const claims = JSON.parse(Buffer.from(student.split('.')[1], 'base64url').toString('utf8'));
    expect(claims.vendor).toBe(vendorId);
    expect(claims.client).toBe(clientId);

    const base = `/api/v1/clients/${clientId}/photos`;

    // READ: the school's photo ledger (student photos, match keys).
    const list = await request(app.getHttpServer()).get(base).set(auth(student));
    expect(list.status).toBe(403);
    expect(list.body.code).toBe('NOT_AUTHORISED');

    // WRITE: register a photo on the school.
    const register = await request(app.getHttpServer())
      .post(base)
      .set(auth(student))
      .send({ original_url: 's3://pva1/injected.jpg' });
    expect(register.status).toBe(403);
    expect(register.body.code).toBe('NOT_AUTHORISED');

    // WRITE: approve another child's photo (C20/C29 gate).
    const review = await request(app.getHttpServer())
      .patch(`${base}/${photoId}/review`)
      .set(auth(student))
      .send({ decision: 'approved' });
    expect(review.status).toBe(403);
    expect(review.body.code).toBe('NOT_AUTHORISED');

    // WRITE: bulk-match photos onto student records.
    const bulkMatch = await request(app.getHttpServer()).post(`${base}/bulk-match`).set(auth(student));
    expect(bulkMatch.status).toBe(403);
    expect(bulkMatch.body.code).toBe('NOT_AUTHORISED');

    // The ID-card template surface (same module, same scope-only decorator).
    const templates = await request(app.getHttpServer()).get(`/api/v1/clients/${clientId}/templates`).set(auth(student));
    expect(templates.status).toBe(403);

    // No row was written by any refused call.
    const rows = await pool.query('SELECT count(*)::int AS n FROM photo_assets WHERE client_id = $1', [clientId]);
    expect(rows.rows[0].n).toBe(1);
  });

  it('D-95: every client-carrying school role is refused on the photos surface', async () => {
    const { clientId, vendorId } = await seedSchool('PVA2');
    const photoId = await seedPhoto(clientId, 's3://pva2/child.jpg');
    const principal = await seedUser(clientId, 'school_admin', vendorId);
    const teacher = await seedUser(clientId, 'teacher');
    const parent = await seedUser(clientId, 'parent');

    // Two legitimate denial doors, both 403: ScopeGuard (`SCOPE`) when the
    // account carries no vendor claim at all, and assertVendorSide
    // (`NOT_AUTHORISED`) when it does (the D-021 shape). Neither reaches a query.
    for (const token of [principal, teacher, parent]) {
      const routes = [
        `/api/v1/clients/${clientId}/photos`,
        `/api/v1/clients/${clientId}/templates`,
      ];
      for (const route of routes) {
        const res = await request(app.getHttpServer()).get(route).set(auth(token));
        expect([route, res.status]).toEqual([route, 403]);
        expect(['SCOPE', 'NOT_AUTHORISED']).toContain(res.body.code);
      }
      const review = await request(app.getHttpServer())
        .patch(`/api/v1/clients/${clientId}/photos/${photoId}/review`)
        .set(auth(token))
        .send({ decision: 'approved' });
      expect(review.status).toBe(403);
    }

    // The D-021-shaped principal (vendor claim present) is refused by the
    // SERVICE gate specifically — that is the bypass this fix closes.
    const d021Shape = await request(app.getHttpServer()).get(`/api/v1/clients/${clientId}/photos`).set(auth(principal));
    expect(d021Shape.body.code).toBe('NOT_AUTHORISED');

    // The photo is untouched (no approval leaked through).
    const row = await pool.query('SELECT review_status FROM photo_assets WHERE id = $1', [photoId]);
    expect(row.rows[0].review_status).toBe('pending');
  });

  it('D-95 control: the vendor app’s own callers keep every route', async () => {
    const { clientId, vendorId } = await seedSchool('PVA3');
    const photoId = await seedPhoto(clientId, 's3://pva3/child.jpg');
    const vendorStaff = await seedUser(null, 'vendor_staff', vendorId);
    const vendorAdmin = await seedUser(null, 'vendor_admin', vendorId);

    const base = `/api/v1/clients/${clientId}/photos`;

    const list = await request(app.getHttpServer()).get(base).set(auth(vendorStaff));
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(1);
    expect(list.body.data[0].id).toBe(photoId);

    const register = await request(app.getHttpServer())
      .post(base)
      .set(auth(vendorStaff))
      .send({ original_url: 's3://pva3/new.jpg' });
    expect(register.status).toBe(201);

    const review = await request(app.getHttpServer())
      .patch(`${base}/${photoId}/review`)
      .set(auth(vendorStaff))
      .send({ decision: 'approved' });
    expect(review.status).toBe(200);
    expect(review.body.data.review_status).toBe('approved');

    // vendor_admin keeps the surface too (the second real vendor-app role).
    const adminList = await request(app.getHttpServer()).get(base).set(auth(vendorAdmin));
    expect(adminList.status).toBe(200);

    const templates = await request(app.getHttpServer()).get(`/api/v1/clients/${clientId}/templates`).set(auth(vendorStaff));
    expect(templates.status).toBe(200);
  });

  it('D-95 control: a foreign vendor sees nothing (empty-not-leak / 404) and anon gets 401', async () => {
    const a = await seedSchool('PVA4');
    const b = await seedSchool('PVA5');
    await seedPhoto(b.clientId, 's3://pva5/child.jpg');
    const vendorA = await seedUser(null, 'vendor_staff', a.vendorId);

    // `list` answers empty-not-leak for a client it does not own (pre-existing
    // contract, unchanged by this fix) — no row of school B is returned.
    const foreign = await request(app.getHttpServer()).get(`/api/v1/clients/${b.clientId}/photos`).set(auth(vendorA));
    expect(foreign.status).toBe(200);
    expect(foreign.body.data).toEqual([]);

    // A write against a foreign client is a 404 CLIENT_NOT_FOUND.
    const foreignWrite = await request(app.getHttpServer())
      .post(`/api/v1/clients/${b.clientId}/photos`)
      .set(auth(vendorA))
      .send({ original_url: 's3://pva5/foreign.jpg' });
    expect(foreignWrite.status).toBe(404);
    expect(foreignWrite.body.code).toBe('CLIENT_NOT_FOUND');

    const anon = await request(app.getHttpServer()).get(`/api/v1/clients/${b.clientId}/photos`);
    expect(anon.status).toBe(401);
  });
});
