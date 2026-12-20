import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * Designer / Pre-Press role LIVE (C15, vendor-side; owner request 4 Dec 2026).
 *
 * Migration 0032 seeds the `designer` role + the VENDOR-side design.* permission keys
 * (design.create, design.list, design.revision.publish, design.batch.create/release,
 * design.change.raise/decide, design.job.enqueue). Before 0032 the role did not exist in
 * the DB and the DesignerApp honest-blocked every action.
 *
 * Scope (owner decision): the designer is VENDOR-side. It creates master designs, publishes
 * revisions, prints locked proofs into batches and enqueues jobs. It does NOT run the
 * school-side instance→proof-lock cycle (client-scoped keys are NOT granted).
 *
 * A locked proof is produced by the school-side cycle, so the batch test seeds one directly
 * (client → project → instance → locked proof) — the designer then prints it into a batch.
 *
 *   POST /api/designs             — create master design (design.create, vendor scope)
 *   GET  /api/designs             — list tenant designs (design.list)
 *   POST /api/designs/:id/revisions — publish revision (design.revision.publish)
 *   POST /api/batches             — create print batch from a locked proof (design.batch.create)
 *   POST /api/batches/:id/release — release batch (design.batch.release)
 *   POST /api/jobs                — enqueue background job (design.job.enqueue)
 */
describe('Designer role LIVE (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  /** Seed a vendor (sub_vendor) and return its id. */
  async function seedVendor(code: string): Promise<string> {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [code, `V ${code}`],
    );
    return v.rows[0].id as string;
  }

  /** Seed a user scoped to a VENDOR (owner_vendor_id set, client_id NULL). */
  async function seedVendorUser(vendorId: string, roleKey: string): Promise<{ token: string; userId: string }> {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (id, email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id, client_id)
       VALUES (gen_random_uuid(), $1,$2,$3,$4,'active',TRUE,TRUE,$5,NULL) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, vendorId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId };
  }

  /** Seed a client (school) for the project/proof chain.
   *  The DESIGNER's OWN vendor must OWN the client (owner_vendor_id = vendorId):
   *  createBatch/raiseChange are C22 vendor-isolated (4d8e031) — the proof is only
   *  reachable when its client belongs to the caller's vendor. Seeding the client
   *  under a separate vendor made the isolation correctly 404 (PROOF_NOT_FOUND). */
  async function seedClient(code: string, ownerVendorId?: string): Promise<string> {
    const vendorId = ownerVendorId ?? (await seedVendor(`${code}-PV`));
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${code}-${Date.now()}`, 'Test School', vendorId],
    );
    return c.rows[0].id as string;
  }

  it('designer creates a master design (design.create, vendor scope)', async () => {
    const vendorId = await seedVendor('DSG-A');
    const { token } = await seedVendorUser(vendorId, 'designer');
    const res = await request(app.getHttpServer())
      .post('/api/v1/api/designs').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Designer Master A', product: 'id_card', card_w_mm: 54, card_h_mm: 86 });
    expect(res.status).toBe(201);
    expect(res.body.data.template_id).toBeTruthy();
  });

  it('designer lists designs and sees its own (design.list)', async () => {
    const vendorId = await seedVendor('DSG-B');
    const { token } = await seedVendorUser(vendorId, 'designer');
    const created = await request(app.getHttpServer())
      .post('/api/v1/api/designs').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Designer Master B', product: 'id_card' });
    expect(created.status).toBe(201);
    const list = await request(app.getHttpServer()).get('/api/v1/api/designs').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    const rows = (list.body.data ?? []) as Array<{ id?: string; name?: string }>;
    expect(rows.some((r) => r.name === 'Designer Master B')).toBe(true);
  });

  it('designer publishes a revision (design.revision.publish)', async () => {
    const vendorId = await seedVendor('DSG-C');
    const { token } = await seedVendorUser(vendorId, 'designer');
    const created = await request(app.getHttpServer())
      .post('/api/v1/api/designs').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Designer Master C', product: 'id_card' });
    const designId = created.body.data.template_id as string;
    const rev = await request(app.getHttpServer())
      .post(`/api/v1/api/designs/${designId}/revisions`).set('Authorization', `Bearer ${token}`)
      .send({ design_json: { v: 2 } });
    expect(rev.status).toBe(201);
    expect(rev.body.data.version).toBeGreaterThan(1);
  });

  it('designer enqueues a background job (design.job.enqueue)', async () => {
    const vendorId = await seedVendor('DSG-D');
    const { token } = await seedVendorUser(vendorId, 'designer');
    const res = await request(app.getHttpServer())
      .post('/api/v1/api/jobs').set('Authorization', `Bearer ${token}`)
      .send({ job_type: 'render', payload: { design: 'x' } });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('queued');
  });

  it('designer prints a LOCKED proof into a batch + releases it (design.batch.create/release)', async () => {
    const vendorId = await seedVendor('DSG-E');
    const clientId = await seedClient('DSG-E', vendorId);
    const { token, userId } = await seedVendorUser(vendorId, 'designer');
    // create a design → template_id (its first revision exists via createDesign)
    const created = await request(app.getHttpServer())
      .post('/api/v1/api/designs').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Designer Master E', product: 'id_card' });
    const designId = created.body.data.template_id as string;
    // seed a project + instance + LOCKED proof (the school-side cycle, seeded directly)
    const proj = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by) VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [clientId, 'DSG-E Project', userId],
    );
    const projectId = proj.rows[0].id as string;
    const tv = await pool.query(`SELECT id, version FROM template_versions WHERE template_id=$1 ORDER BY version DESC LIMIT 1`, [designId]);
    const inst = await pool.query(
      `INSERT INTO project_design_instances (project_id, template_version_id, source_revision, instance_revision, status, created_by)
       VALUES ($1,$2,$3,1,'proof_locked',$4) RETURNING id`,
      [projectId, tv.rows[0].id, tv.rows[0].version, userId],
    );
    const proof = await pool.query(
      `INSERT INTO design_proof_revisions (instance_id, revision, status, proof_json, card_count)
       VALUES ($1,1,'locked','{}'::jsonb, 10) RETURNING id`,
      [inst.rows[0].id],
    );
    const proofId = proof.rows[0].id as string;
    // designer prints the locked proof into a batch
    const batch = await request(app.getHttpServer())
      .post('/api/v1/api/batches').set('Authorization', `Bearer ${token}`)
      .send({ proof_id: proofId, sheet_count: 2, card_count: 10 });
    expect(batch.status).toBe(201);
    expect(batch.body.data.batch_id).toBeTruthy();
    // release the batch
    const release = await request(app.getHttpServer())
      .post(`/api/v1/api/batches/${batch.body.data.batch_id}/release`).set('Authorization', `Bearer ${token}`);
    expect(release.status).toBe(201);
    expect(release.body.data.status).toBe('released');
  });

  it('designer lists its print batches (design.batch.list)', async () => {
    const vendorId = await seedVendor('DSG-G');
    const clientId = await seedClient('DSG-G', vendorId);
    const { token, userId } = await seedVendorUser(vendorId, 'designer');
    const created = await request(app.getHttpServer())
      .post('/api/v1/api/designs').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Designer Master G', product: 'id_card' });
    const designId = created.body.data.template_id as string;
    const proj = await pool.query(
      `INSERT INTO projects (client_id,name,product_kind,status,created_by) VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [clientId, 'DSG-G Project', userId],
    );
    const tv = await pool.query(`SELECT id FROM template_versions WHERE template_id=$1 ORDER BY version DESC LIMIT 1`, [designId]);
    const inst = await pool.query(
      `INSERT INTO project_design_instances (project_id,template_version_id,source_revision,instance_revision,status,created_by)
       VALUES ($1,$2,1,1,'proof_locked',$3) RETURNING id`,
      [proj.rows[0].id, tv.rows[0].id, userId],
    );
    const proof = await pool.query(
      `INSERT INTO design_proof_revisions (instance_id,revision,status,proof_json,card_count)
       VALUES ($1,1,'locked','{}'::jsonb,5) RETURNING id`,
      [inst.rows[0].id],
    );
    const batch = await request(app.getHttpServer())
      .post('/api/v1/api/batches').set('Authorization', `Bearer ${token}`)
      .send({ proof_id: proof.rows[0].id, sheet_count: 1, card_count: 5 });
    expect(batch.status).toBe(201);
    const list = await request(app.getHttpServer())
      .get('/api/v1/api/batches').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    const rows = (list.body.data ?? []) as Array<{ id?: string; batch_no?: string; status?: string }>;
    expect(rows.some((r) => r.id === batch.body.data.batch_id)).toBe(true);
  });

  it('designer lists change requests (design.change.list)', async () => {
    const vendorId = await seedVendor('DSG-H');
    const clientId = await seedClient('DSG-H', vendorId);
    const { token, userId } = await seedVendorUser(vendorId, 'designer');
    const created = await request(app.getHttpServer())
      .post('/api/v1/api/designs').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Designer Master H', product: 'id_card' });
    const designId = created.body.data.template_id as string;
    const proj = await pool.query(
      `INSERT INTO projects (client_id,name,product_kind,status,created_by) VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [clientId, 'DSG-H Project', userId],
    );
    const tv = await pool.query(`SELECT id FROM template_versions WHERE template_id=$1 ORDER BY version DESC LIMIT 1`, [designId]);
    const inst = await pool.query(
      `INSERT INTO project_design_instances (project_id,template_version_id,source_revision,instance_revision,status,created_by)
       VALUES ($1,$2,1,1,'proof_locked',$3) RETURNING id`,
      [proj.rows[0].id, tv.rows[0].id, userId],
    );
    const proof = await pool.query(
      `INSERT INTO design_proof_revisions (instance_id,revision,status,proof_json,card_count)
       VALUES ($1,1,'locked','{}'::jsonb,5) RETURNING id`,
      [inst.rows[0].id],
    );
    const raise = await request(app.getHttpServer())
      .post(`/api/v1/api/designs/${designId}/change-requests`).set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Fix header overlap' });
    expect(raise.status).toBe(201);
    const list = await request(app.getHttpServer())
      .get('/api/v1/api/change-requests').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    const rows = (list.body.data ?? []) as Array<{ id?: string; reason?: string; status?: string }>;
    expect(rows.some((r) => r.reason === 'Fix header overlap')).toBe(true);
  });

  it('a role WITHOUT design grants is blocked (403, no permission bypass)', async () => {
    const vendorId = await seedVendor('DSG-F');
    const { token } = await seedVendorUser(vendorId, 'driver'); // driver has transport grants, not design
    const res = await request(app.getHttpServer())
      .post('/api/v1/api/designs').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Should Not Exist' });
    expect(res.status).toBe(403);
  });
});
