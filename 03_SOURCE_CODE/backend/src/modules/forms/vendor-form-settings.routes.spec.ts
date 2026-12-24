import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { FormsModule } from './forms.module';
import { DB_POOL, DbModule } from '../db/db.module';
import { PROTOTYPE_FORM_FIELDS } from './vendor-form-settings.service';

/**
 * ROUTE-MOUNT spec for the vendor Form settings routes — real HTTP through the
 * real Nest router + the SAME ValidationPipe config as src/main.ts
 * (`whitelist: true, transform: true, forbidNonWhitelisted: true`), with a fake
 * pg pool (no DB). Proves what a unit call cannot: the four paths actually
 * resolve through FormsModule, the DTO whitelist rejects server-owned keys
 * (`locked`), and an unauthenticated call is 401.
 *
 * The global guard chain (AuthGuard → PermissionsGuard → ScopeGuard → AbacGuard)
 * lives in AppModule; here req.user is injected by a middleware so the
 * controller/service contract is exercised without the auth stack.
 */
describe('Vendor form settings routes (HTTP)', () => {
  const CLIENT = 'c1a2b3c4-0001-4000-8000-000000000001';
  const VENDOR = 'a1b2c3d4-0001-4000-8000-000000000001';

  let app: INestApplication;
  let currentUser: any;

  const query = jest.fn(async (sql: string, params: any[] = []) => {
    if (sql.includes('FROM clients') && sql.includes('owner_vendor_id = $2 OR servicing_vendor_id = $2')) {
      return { rows: [{ id: CLIENT, name: 'Greenfield Public School', school_code: 'GPS100' }], rowCount: 1 };
    }
    if (sql.includes('FROM form_settings')) {
      return { rows: [], rowCount: 0 };
    }
    if (sql.includes('INSERT INTO form_settings')) {
      return { rows: [{ doc: JSON.parse(String(params[1])), updated_at: new Date('2026-12-02T10:00:00Z') }], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [FormsModule, DbModule] })
      .overrideProvider(DB_POOL)
      .useValue({ query })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
    app.use((req: any, _res: any, next: any) => {
      if (currentUser) req.user = currentUser;
      next();
    });
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  beforeEach(() => {
    currentUser = { sub: 'u1', role: 'vendor_admin', vendor: VENDOR, client: null };
  });

  const allKeys = PROTOTYPE_FORM_FIELDS.map((f) => ({ key: f.key }));

  it('GET /clients/:clientId/form-settings → 200 with the prototype field set', async () => {
    const res = await request(app.getHttpServer()).get(`/clients/${CLIENT}/form-settings`).expect(200);
    expect(res.body.data.fields).toHaveLength(11);
    expect(res.body.data.fields[0].key).toBe('admissionNo');
    const hint = (k: string) => res.body.data.fields.find((f: any) => f.key === k).hint;
    expect(hint('admissionNo')).toBe('Unique in the school');
    expect(hint('aadhaar')).toBe('Never shown to teachers or staff');
    expect(hint('house')).toBe('Dropdown · Tagore, Raman, Bose, Kalam');
    expect(hint('busRoute')).toBe('Text · shown on the card back');
    expect(hint('name')).toBeNull();
    expect(hint('bloodGroup')).toBeNull();
  });

  it('GET without a token → 401', async () => {
    currentUser = undefined;
    await request(app.getHttpServer()).get(`/clients/${CLIENT}/form-settings`).expect(401);
  });

  it('GET foreign / malformed client → 404', async () => {
    await request(app.getHttpServer()).get('/clients/not-a-uuid/form-settings').expect(404);
  });

  it('GET with a school-side token → 403 NOT_AUTHORISED', async () => {
    currentUser = { sub: 'p1', role: 'school_admin', vendor: VENDOR, client: CLIENT };
    const res = await request(app.getHttpServer()).get(`/clients/${CLIENT}/form-settings`).expect(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('PATCH /clients/:clientId/form-settings → 200 and the doc is echoed', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/clients/${CLIENT}/form-settings`)
      .send({ fields: [...allKeys, { key: 'busStop', label: 'Bus stop', type: 'text', show: true }] })
      .expect(200);
    expect(res.body.data.fields.map((f: any) => f.key)).toContain('busStop');
    expect(res.body.meta.persisted).toBe(true);
  });

  it('PATCH rejects the server-owned `locked` key at the edge → 400 (whitelist)', async () => {
    await request(app.getHttpServer())
      .patch(`/clients/${CLIENT}/form-settings`)
      .send({ fields: [{ key: 'name', locked: false }] })
      .expect(400);
  });

  it('PATCH without a token → 401', async () => {
    currentUser = undefined;
    await request(app.getHttpServer()).patch(`/clients/${CLIENT}/form-settings`).send({ fields: allKeys }).expect(401);
  });

  it('DELETE /clients/:clientId/form-settings/custom/:fieldId → 200, fixed column → 409', async () => {
    await request(app.getHttpServer()).delete(`/clients/${CLIENT}/form-settings/custom/house`).expect(200);
    await request(app.getHttpServer()).delete(`/clients/${CLIENT}/form-settings/custom/dob`).expect(409);
  });

  it('POST /clients/:clientId/form-settings/reset → 201 with the defaults', async () => {
    const res = await request(app.getHttpServer()).post(`/clients/${CLIENT}/form-settings/reset`).expect(201);
    expect(res.body.data.fields.map((f: any) => f.key)).toEqual(PROTOTYPE_FORM_FIELDS.map((f) => f.key));
  });
});
