import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-76 sweep — `bulk-import` WRITE authority (D-91).
 *
 * The controller is `@RequireScopeAny('vendor', 'client', 'platform')` on all
 * five routes and its docstring claims "Role + campus + vendor scope enforced
 * server-side in BulkImportService on every call". Only the SCOPE and the
 * CAMPUS were enforced: `BulkImportService.resolveClient()` returns
 * `[user.client]` for ANY school-side role (`resolveReadCampuses`), so the
 * `allowed.length === 0` guard never fires for a teacher / staff / driver /
 * parent / student token and the module hands back `user.client`. There is no
 * role predicate anywhere in the module, so every client-scoped token could:
 *
 *   GET  /bulk-import/fields?section=student   → the import field list
 *   POST /bulk-import/preview                  → parse + clean an arbitrary file
 *   POST /bulk-import/commit                   → WRITE students / users for the school
 *   GET  /bulk-import/batches                  → the school's import history
 *   GET  /bulk-import/skipped-report/:batchId  → another batch's skipped rows (CSV)
 *
 * Authority is derived from the CALLER MATRIX, not from a role list in C55:
 * `BulkUploadScreen` is mounted by `owner/owner_app.dart:113`,
 * `principal/principal_app.dart:118` and `sp/sp_app.dart:276` only — no
 * teacher / staff / driver / parent / student app mounts it. The vendor console
 * imports for its own clients and keeps its `clientId`-belongs-to-vendor check.
 *
 * Gate: `assertImportAuthority(user)` as the FIRST statement of all five
 * methods (403 before campus resolution, before body validation and before any
 * query), with `user.vendor` (vendor console) and `super_admin` exempt.
 */
describe('Bulk-import write authority (D-91) (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  const clients: string[] = [];
  const vendors: string[] = [];

  const BODY = {
    section: 'student',
    rows: [{ adm: 'ADM-1', name: 'Import Child', dob: '01-01-2010', cls: '1', sec: 'A' }],
    mapping: { adm: 'id', name: 'name', dob: 'dob', cls: 'cls', sec: 'sec' },
  };

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });

  afterAll(async () => {
    const ids = [...new Set(clients)];
    if (ids.length) {
      // FK order: a commit (even a skipped one) leaves a batch row; the wizard
      // may also have created classes/students on the allowed-path controls.
      await pool.query('DELETE FROM bulk_import_batches WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM students WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM classes WHERE project_id IN (SELECT id FROM projects WHERE client_id = ANY($1::uuid[]))', [ids]);
      await pool.query('DELETE FROM projects WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM form_settings WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = ANY($1::uuid[]))', [ids]);
      await pool.query('DELETE FROM users WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM clients WHERE id = ANY($1::uuid[])', [ids]);
    }
    if (vendors.length) {
      await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE owner_vendor_id = ANY($1::uuid[]))', [vendors]);
      await pool.query('DELETE FROM users WHERE owner_vendor_id = ANY($1::uuid[])', [vendors]);
      await pool.query('DELETE FROM vendors WHERE id = ANY($1::uuid[])', [vendors]);
    }
    await app.close(); await pool.end();
  });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  async function seedSchool(code: string) {
    // Unique per run: a fixed vendor_code + ON CONFLICT DO UPDATE made two
    // concurrent runs share one vendor row, and afterAll then deleted the other
    // run's vendor (and cascaded its clients).
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active') RETURNING id`,
      [`${code}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, `V ${code}`],
    );
    vendors.push(v.rows[0].id as string);
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${code}-${Date.now()}-${Math.floor(Math.random() * 1e4)}`, `School ${code}`, v.rows[0].id],
    );
    clients.push(c.rows[0].id as string);
    return { clientId: c.rows[0].id as string, vendorId: v.rows[0].id as string };
  }

  async function seedUser(clientId: string | null, roleKey: string, vendorId: string | null = null) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, owner_vendor_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, `${roleKey}-seed`, clientId, vendorId],
    );
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(login.status).toBe(200);
    return login.body.accessToken as string;
  }

  it('D-91: student / parent / teacher / driver cannot drive the import wizard (all 5 routes)', async () => {
    const { clientId, vendorId } = await seedSchool('BIA1');
    // The student is seeded the way D-021 provisions them: carrying the school's
    // owner_vendor_id as its vendor claim. That claim is exactly what a
    // `user.vendor`-keyed gate would have exempted (reviewer finding), so the
    // denial below proves the bypass is closed rather than a shape the product
    // never produces.
    const denied = [
      await seedUser(clientId, 'student', vendorId),
      await seedUser(clientId, 'parent'),
      await seedUser(clientId, 'teacher'),
      await seedUser(clientId, 'driver'),
    ];

    const claims = JSON.parse(Buffer.from(denied[0].split('.')[1], 'base64url').toString('utf8'));
    expect(claims.vendor).toBe(vendorId); // the vendor claim IS present on a student
    expect(claims.client).toBe(clientId);

    for (const token of denied) {
      const auth = { Authorization: `Bearer ${token}` };

      const fields = await request(app.getHttpServer()).get('/api/v1/bulk-import/fields?section=student').set(auth);
      expect(fields.status).toBe(403);
      expect(fields.body.code).toBe('NOT_AUTHORISED');

      const batches = await request(app.getHttpServer()).get('/api/v1/bulk-import/batches').set(auth);
      expect(batches.status).toBe(403);

      const preview = await request(app.getHttpServer()).post('/api/v1/bulk-import/preview').set(auth).send(BODY);
      expect(preview.status).toBe(403);

      const commit = await request(app.getHttpServer()).post('/api/v1/bulk-import/commit').set(auth).send(BODY);
      expect(commit.status).toBe(403);

      const skipped = await request(app.getHttpServer())
        .get('/api/v1/bulk-import/skipped-report/11111111-1111-4111-8111-111111111111').set(auth);
      expect(skipped.status).toBe(403);
    }

    // The write never happened: no batch row was recorded for this school.
    const b = await pool.query('SELECT count(*)::int AS n FROM bulk_import_batches WHERE client_id = $1', [clientId]);
    expect(b.rows[0].n).toBe(0);
  });

  it('D-91: the 403 precedes CAMPUS RESOLUTION and any query (not just the write)', async () => {
    const { clientId } = await seedSchool('BIA2');
    const teacher = await seedUser(clientId, 'teacher');
    // A campusId that is NOT the caller's own: the OLD code reached
    // resolveClient() and answered 403 NOT_IN_CAMPUS_SCOPE (after a clients
    // SELECT); the gate must answer first, with its own code.
    const res = await request(app.getHttpServer())
      .post('/api/v1/bulk-import/preview')
      .set('Authorization', `Bearer ${teacher}`)
      .send({ ...BODY, campusId: '11111111-1111-4111-8111-111111111111' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('the Principal keeps the wizard, and a commit writes a batch row (control)', async () => {
    const { clientId } = await seedSchool('BIA3');
    const principal = await seedUser(clientId, 'school_admin');
    const auth = { Authorization: `Bearer ${principal}` };

    const fields = await request(app.getHttpServer()).get('/api/v1/bulk-import/fields?section=student').set(auth);
    expect(fields.status).toBe(200);

    const preview = await request(app.getHttpServer()).post('/api/v1/bulk-import/preview').set(auth).send(BODY);
    expect(preview.status).toBe(200);
    expect(preview.body.data.rows).toHaveLength(1);

    // decisions[0] = 'skip' proves the COMMIT path is reachable end-to-end
    // (it inserts a bulk_import_batches row) without writing a student.
    const commit = await request(app.getHttpServer())
      .post('/api/v1/bulk-import/commit').set(auth).send({ ...BODY, decisions: { 0: 'skip' } });
    expect(commit.status).toBe(200);
    expect(commit.body.data.total_rows).toBe(1);
    const b = await pool.query('SELECT count(*)::int AS n FROM bulk_import_batches WHERE client_id = $1', [clientId]);
    expect(b.rows[0].n).toBe(1);
  });

  it('D-91: the batch history is TENANT-bounded — no campusId must NOT mean all tenants', async () => {
    const a = await seedSchool('BIA5');
    const b = await seedSchool('BIA6');
    const batchB = await pool.query(
      `INSERT INTO bulk_import_batches (client_id, section, file_hash, mapping_profile, total_rows, imported_rows, skipped_rows, auto_fixed, status)
       VALUES ($1,'student','h','{}'::jsonb,1,0,1,0,'completed') RETURNING id`,
      [b.clientId],
    );
    const principalA = await seedUser(a.clientId, 'school_admin');

    // No campusId at all — the old query was `($1 IS NULL OR client_id = $1)`,
    // which returned every tenant's history for this exact request.
    const res = await request(app.getHttpServer())
      .get('/api/v1/bulk-import/batches')
      .set('Authorization', `Bearer ${principalA}`);
    expect(res.status).toBe(200);
    const ids = (res.body.data as { id: string }[]).map((r) => r.id);
    expect(ids).not.toContain(batchB.rows[0].id);
  });

  it('the vendor console keeps importing for its own client (control)', async () => {
    const { clientId, vendorId } = await seedSchool('BIA4');
    const vendorAdmin = await seedUser(null, 'vendor_admin', vendorId);
    const res = await request(app.getHttpServer())
      .post('/api/v1/bulk-import/preview')
      .set('Authorization', `Bearer ${vendorAdmin}`)
      .send({ ...BODY, clientId });
    expect(res.status).toBe(200);
    expect(res.body.data.clientId).toBe(clientId);
  });

  it('anonymous callers are rejected (401) (control)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/bulk-import/batches');
    expect(res.status).toBe(401);
  });
});
