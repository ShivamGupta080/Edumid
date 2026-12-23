import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PhotosModule } from './photos.module';
import { DB_POOL, DbModule } from '../db/db.module';
import { AuthGuard } from '../../common/guards/auth.guard';

/**
 * ROUTE-MOUNT spec for screen 11 Templates (vendor console "Template library"):
 *
 *   GET    /clients/:clientId/templates
 *   POST   /clients/:clientId/templates            (create OR assign library template)
 *   PATCH  /clients/:clientId/templates/:templateId
 *   DELETE /clients/:clientId/templates/:templateId
 *
 * Real HTTP through the real Nest router + the SAME ValidationPipe config as
 * src/main.ts, with the REAL AuthGuard (so 401 is the guard's own answer, not a
 * mock) and a fake pg pool (no DB).
 *
 * Deliberately NOT covered here (needs the real app / DB):
 *   - ScopeGuard's @RequireScope('vendor') 403 for a token WITHOUT a vendor claim
 *     (AppModule chain) — covered by the e2e suite.
 *   - AbacGuard campus check — vendor roles bypass campus ABAC
 *     (abac.service.canAccessCampus), and PhotosModule does not mount AbacGuard.
 * What IS proven: the school-side (client-carrying) 403 (D-95), 401 with no
 * token, 404 for a foreign / garbage template id, 409 for an in-use delete.
 */
describe('Screen 11 Templates routes (HTTP)', () => {
  const CLIENT = 'c1a2b3c4-0001-4000-8000-000000000001';
  const OTHER_CLIENT = 'c1a2b3c4-0002-4000-8000-000000000002';
  const TEMPLATE = 'b1a2b3c4-0001-4000-8000-000000000001';
  const SOURCE_TEMPLATE = 'b1a2b3c4-0003-4000-8000-000000000003';
  const VENDOR = 'a1b2c3d4-0001-4000-8000-000000000001';
  const SECRET = 'templates-routes-spec-secret';

  let app: INestApplication;
  let jwt: JwtService;
  /** flipped per test: does the DELETE usage probe find a design instance? */
  let templateInUse: boolean;

  const query = jest.fn(async (sql: string, params: any[] = []) => {
    // assertClient — unique opening words (never 'FROM clients' alone: the
    // template-scope subquery also mentions clients)
    if (sql.includes('SELECT 1 FROM clients WHERE id = $1')) {
      return params[0] === CLIENT ? { rows: [{ '?column?': 1 }], rowCount: 1 } : { rows: [], rowCount: 0 };
    }
    // GET list — templates of this school (screen 11 Template library columns)
    if (sql.includes('SELECT t.id, t.name, t.product_kind,')) {
      return {
        rows: [
          {
            id: TEMPLATE,
            name: 'Aurora',
            product_kind: 'id_card',
            latest_version: 3,
            approved_versions: [1, 2],
            latest_approved_at: null,
            latest_design_json: { orientation: 'vertical', fields: [{}, {}] },
          },
        ],
        rowCount: 1,
      };
    }
    // GET list — used_by (project design instances)
    if (sql.includes('SELECT tv.template_id, p.id AS project_id')) {
      return {
        rows: [
          { template_id: TEMPLATE, project_id: 'p1', project_name: 'Greenfield ID cards', client_name: 'Greenfield Public School', version: 2 },
        ],
        rowCount: 1,
      };
    }
    // POST assign — source library template (global or vendor-scoped)
    if (sql.includes('SELECT t.name, t.product_kind, tv.design_json')) {
      return params[0] === SOURCE_TEMPLATE
        ? { rows: [{ name: 'Aurora', product_kind: 'id_card', design_json: { orientation: 'vertical' } }], rowCount: 1 }
        : { rows: [], rowCount: 0 };
    }
    if (sql.includes('INSERT INTO templates (client_id, name, product_kind)')) {
      return { rows: [{ id: TEMPLATE, name: params[1] }], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO template_versions (template_id, version, design_json) VALUES ($1,1,$2)')) {
      return { rows: [{ version: 1 }], rowCount: 1 };
    }
    // PATCH — scoped template lookup
    if (sql.includes('SELECT t.id, t.name, t.product_kind FROM templates t WHERE t.id = $1')) {
      return params[0] === TEMPLATE && params[1] === CLIENT
        ? { rows: [{ id: TEMPLATE, name: 'Aurora', product_kind: 'id_card' }], rowCount: 1 }
        : { rows: [], rowCount: 0 };
    }
    if (sql.includes('UPDATE templates SET name = COALESCE')) {
      return { rows: [{ name: params[1] ?? 'Aurora', product_kind: params[2] ?? 'id_card' }], rowCount: 1 };
    }
    if (sql.includes('SELECT $1, COALESCE(MAX(version), 0) + 1, $2')) {
      return { rows: [{ version: 4 }], rowCount: 1 };
    }
    // DELETE — in-use probe
    if (sql.includes('SELECT 1 FROM project_design_instances pdi')) {
      return templateInUse ? { rows: [{ '?column?': 1 }], rowCount: 1 } : { rows: [], rowCount: 0 };
    }
    if (sql.includes('DELETE FROM template_gallery_meta')) return { rows: [], rowCount: 0 };
    if (sql.includes('DELETE FROM template_versions')) return { rows: [], rowCount: 0 };
    if (sql.includes('DELETE FROM templates')) return { rows: [{ id: TEMPLATE }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  });

  const vendorToken = () =>
    jwt.sign({ sub: 'u-vendor', role: 'vendor_admin', vendor: VENDOR, client: null });
  const schoolToken = () =>
    jwt.sign({ sub: 'u-school', role: 'school_admin', vendor: VENDOR, client: CLIENT });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [PhotosModule, DbModule] })
      .overrideProvider(DB_POOL)
      .useValue({ query })
      .compile();
    jwt = new JwtService({ secret: SECRET });
    app = moduleRef.createNestApplication();
    app.useGlobalGuards(new AuthGuard(jwt, new Reflector()));
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  beforeEach(() => {
    query.mockClear();
    templateInUse = false;
  });

  // ---------- 401 : no token ----------
  it('no token → 401 on all four routes', async () => {
    const s = app.getHttpServer();
    await request(s).get(`/clients/${CLIENT}/templates`).expect(401);
    await request(s).post(`/clients/${CLIENT}/templates`).send({ name: 'x', design_json: {} }).expect(401);
    await request(s).patch(`/clients/${CLIENT}/templates/${TEMPLATE}`).send({ name: 'x' }).expect(401);
    await request(s).delete(`/clients/${CLIENT}/templates/${TEMPLATE}`).expect(401);
  });

  it('garbage bearer token → 401 BAD_TOKEN', async () => {
    const res = await request(app.getHttpServer())
      .get(`/clients/${CLIENT}/templates`)
      .set('Authorization', 'Bearer not-a-jwt')
      .expect(401);
    expect(res.body.code).toBe('BAD_TOKEN');
  });

  // ---------- 403 : wrong role (school-side token, D-95) ----------
  it('school-side token (client claim) → 403 NOT_AUTHORISED on all four routes, zero pg reads', async () => {
    const s = app.getHttpServer();
    const auth = `Bearer ${schoolToken()}`;
    const denied = (res: request.Response) => expect(res.body.code).toBe('NOT_AUTHORISED');

    denied(await request(s).get(`/clients/${CLIENT}/templates`).set('Authorization', auth).expect(403));
    denied(
      await request(s).post(`/clients/${CLIENT}/templates`).set('Authorization', auth).send({ name: 'x', design_json: {} }).expect(403),
    );
    denied(await request(s).patch(`/clients/${CLIENT}/templates/${TEMPLATE}`).set('Authorization', auth).send({ name: 'x' }).expect(403));
    denied(await request(s).delete(`/clients/${CLIENT}/templates/${TEMPLATE}`).set('Authorization', auth).expect(403));
    expect(query).not.toHaveBeenCalled();
  });

  // ---------- 200 : right role ----------
  it('GET list → 200 with the prototype columns (Latest / Approved versions / Used by / Status)', async () => {
    const res = await request(app.getHttpServer())
      .get(`/clients/${CLIENT}/templates`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .expect(200);
    const row = res.body.data[0];
    expect(row).toMatchObject({
      id: TEMPLATE,
      name: 'Aurora',
      latest_version: 3,
      latest_label: 'v3 draft',
      approved_versions: [1, 2],
      approved_label: 'v1, v2',
      status: 'draft',
      orientation: 'vertical',
      fields_count: 2,
      used_by_count: 1,
    });
    expect(row.used_by[0]).toMatchObject({ project_name: 'Greenfield ID cards', version: 2 });
  });

  it('POST create → 201 with template_id + v1', async () => {
    const res = await request(app.getHttpServer())
      .post(`/clients/${CLIENT}/templates`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .send({ name: 'Aurora senior', design_json: { orientation: 'vertical' } })
      .expect(201);
    expect(res.body.data).toMatchObject({ template_id: TEMPLATE, name: 'Aurora senior', version: 1 });
  });

  it('POST assign (template_id) → 201 and reports assigned_from', async () => {
    const res = await request(app.getHttpServer())
      .post(`/clients/${CLIENT}/templates`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .send({ template_id: SOURCE_TEMPLATE })
      .expect(201);
    expect(res.body.data).toMatchObject({ template_id: TEMPLATE, version: 1, assigned_from: SOURCE_TEMPLATE });
  });

  it('POST assign with an unknown library template → 404 TEMPLATE_NOT_FOUND', async () => {
    const res = await request(app.getHttpServer())
      .post(`/clients/${CLIENT}/templates`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .send({ template_id: TEMPLATE })
      .expect(404);
    expect(res.body.code).toBe('TEMPLATE_NOT_FOUND');
  });

  it('POST without name/design_json → 400 VALIDATION', async () => {
    const res = await request(app.getHttpServer())
      .post(`/clients/${CLIENT}/templates`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .send({})
      .expect(400);
    expect(res.body.code).toBe('VALIDATION');
  });

  it('PATCH rename → 200', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/clients/${CLIENT}/templates/${TEMPLATE}`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .send({ name: 'Aurora v2 layout' })
      .expect(200);
    expect(res.body.data).toMatchObject({ template_id: TEMPLATE, name: 'Aurora v2 layout', version: null });
  });

  it('PATCH design edit → 200 and a NEW draft version (BR-073)', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/clients/${CLIENT}/templates/${TEMPLATE}`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .send({ design_json: { orientation: 'horizontal' } })
      .expect(200);
    expect(res.body.data.version).toBe(4);
  });

  it('PATCH empty body → 400 VALIDATION', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/clients/${CLIENT}/templates/${TEMPLATE}`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .send({})
      .expect(400);
    expect(res.body.code).toBe('VALIDATION');
  });

  it('PATCH a template of ANOTHER school → 404 TEMPLATE_NOT_FOUND', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/clients/${CLIENT}/templates/b1a2b3c4-0002-4000-8000-000000000002`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .send({ name: 'steal' })
      .expect(404);
    expect(res.body.code).toBe('TEMPLATE_NOT_FOUND');
  });

  it('DELETE → 200 deleted:true', async () => {
    const res = await request(app.getHttpServer())
      .delete(`/clients/${CLIENT}/templates/${TEMPLATE}`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .expect(200);
    expect(res.body.data).toMatchObject({ template_id: TEMPLATE, deleted: true });
  });

  it('DELETE an in-use template → 409 TEMPLATE_IN_USE', async () => {
    templateInUse = true;
    const res = await request(app.getHttpServer())
      .delete(`/clients/${CLIENT}/templates/${TEMPLATE}`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .expect(409);
    expect(res.body.code).toBe('TEMPLATE_IN_USE');
  });

  it('foreign / unknown clientId → 404 on POST/PATCH/DELETE, empty list on GET', async () => {
    const s = app.getHttpServer();
    const auth = `Bearer ${vendorToken()}`;
    await request(s).post(`/clients/${OTHER_CLIENT}/templates`).set('Authorization', auth).send({ name: 'x', design_json: {} }).expect(404);
    await request(s).patch(`/clients/${OTHER_CLIENT}/templates/${TEMPLATE}`).set('Authorization', auth).send({ name: 'x' }).expect(404);
    await request(s).delete(`/clients/${OTHER_CLIENT}/templates/${TEMPLATE}`).set('Authorization', auth).expect(404);
    const list = await request(s).get(`/clients/${OTHER_CLIENT}/templates`).set('Authorization', auth).expect(200);
    expect(list.body.data).toEqual([]);
  });

  it('garbage templateId → 404 and never queries pg for it', async () => {
    const res = await request(app.getHttpServer())
      .delete(`/clients/${CLIENT}/templates/not-a-uuid`)
      .set('Authorization', `Bearer ${vendorToken()}`)
      .expect(404);
    expect(res.body.code).toBe('TEMPLATE_NOT_FOUND');
    expect(query.mock.calls.some((c) => String(c[0]).includes('project_design_instances'))).toBe(false);
  });
});
