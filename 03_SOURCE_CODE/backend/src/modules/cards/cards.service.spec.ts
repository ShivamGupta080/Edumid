import { ForbiddenException } from '@nestjs/common';
import { Pool } from 'pg';
import { CardsService } from './cards.service';

/**
 * P1-3 §20.8 / D8 — hard photo/card approval gate.
 * The vendor card build is DENIED until the school has released that student's
 * ID-card data for printing (students.print_release_status = 'sent'). Defaults
 * to 'not_sent' (safe: nothing reaches the vendor before a school-side role
 * sends it). Unit-only: pool mocked, no live DB (B4).
 */
describe('CardsService — buildCard print-release gate (P1-3)', () => {
  let service: CardsService;
  let pool: { query: jest.Mock };
  let printStatus: string;

  const vendorUser = { id: 'uv', role: 'vendor_admin', vendor: 'v1', client: null } as any;
  // D-62: `clients.id` / `students.id` are uuid columns, so the fixtures must be
  // real UUIDs — the malformed-id guard rejects a short id before any query.
  const CLIENT_UUID = 'c1111111-1111-4111-8111-111111111111';
  const STUDENT_UUID = '55555555-5555-4555-8555-555555555555';

  beforeEach(() => {
    printStatus = 'sent';
    pool = { query: jest.fn() };
    pool.query.mockImplementation((sql: string) => {
      if (sql.includes('FROM clients WHERE') && sql.includes('owner_vendor_id')) {
        return Promise.resolve({ rows: [{ ok: 1 }], rowCount: 1 });
      }
      if (sql.includes('FROM students WHERE') && sql.includes('client_id')) {
        return Promise.resolve({
          rows: [{
            id: STUDENT_UUID, admission_no: 'A1', roll_no: '1', full_name: 'Ada',
            profile: { dob: '1999-01-01' }, custom_fields: {}, class_id: 'c1',
            print_release_status: printStatus,
          }],
        });
      }
      if (sql.includes('FROM templates') && sql.includes('product_kind')) {
        return Promise.resolve({ rows: [{ id: 't1', name: 'Default', latest_version: 1 }] });
      }
      if (sql.includes('FROM template_versions')) {
        return Promise.resolve({ rows: [{ design_json: { fields: { name: { x: 320, y: 200, size: 36 } } } }] });
      }
      if (sql.includes('FROM photo_assets')) {
        return Promise.resolve({ rows: [] });
      }
      return Promise.resolve({ rows: [], rowCount: 0 });
    });
    service = new CardsService(pool as unknown as Pool);
  });

  it('builds the card when the student was sent for printing', async () => {
    printStatus = 'sent';
    const r = await service.buildCard(vendorUser, CLIENT_UUID, STUDENT_UUID);
    expect(r.data.student.id).toBe(STUDENT_UUID);
    expect(r.data.card).toBeTruthy();
  });

  it('DENIES the card build when the student was NOT sent for printing', async () => {
    printStatus = 'not_sent';
    await expect(service.buildCard(vendorUser, CLIENT_UUID, STUDENT_UUID)).rejects.toMatchObject({
      response: { code: 'NOT_SENT_FOR_PRINTING' },
    });
  });

  /**
   * D-62: a non-UUID path id must never reach pg (22P02 → 500). The RED driver is
   * "no query ran" — a code-only 404 assertion would pass unfixed under this
   * permissive mock (it returns a row for ANY id).
   */
  it('rejects a malformed client/student id as 404 BEFORE any query (D-62)', async () => {
    pool.query.mockClear();
    await expect(service.buildCard(vendorUser, 'not-a-uuid', STUDENT_UUID)).rejects.toMatchObject({
      response: { code: 'CLIENT_NOT_FOUND' },
    });
    expect(pool.query).not.toHaveBeenCalled();

    await expect(service.getTemplate(vendorUser, 'not-a-uuid')).rejects.toMatchObject({
      response: { code: 'CLIENT_NOT_FOUND' },
    });
    expect(pool.query).not.toHaveBeenCalled();

    await expect(service.buildCard(vendorUser, CLIENT_UUID, 'not-a-uuid')).rejects.toMatchObject({
      response: { code: 'STUDENT_NOT_FOUND' },
    });
    // the students-by-id SELECT never ran with the raw id
    const rawIdReached = (pool.query as jest.Mock).mock.calls.some((c) =>
      String(c[0]).includes('FROM students WHERE') && String(c[1]?.[0]) === 'not-a-uuid');
    expect(rawIdReached).toBe(false);
    // NB: "no over-block" (a well-formed absent uuid → 404) is proven in the e2e
    // spec against the real DB; this permissive mock returns a row for ANY id.
  });

  /**
   * D-64: (a) the internal bundle readers must return the documented null for a
   * non-uuid id instead of letting pg raise 22P02; (b) a caller with no vendor
   * scope stays 403 — authority outranks the guard, so no id-oracle.
   */
  it('bundle readers return null for a malformed id, and a non-vendor caller stays 403 (D-64)', async () => {
    pool.query.mockClear();
    await expect(service.getCardBundle('not-a-uuid', STUDENT_UUID)).resolves.toBeNull();
    await expect(service.getCardBundleWithDesign(CLIENT_UUID, 'not-a-uuid', {})).resolves.toBeNull();
    expect(pool.query).not.toHaveBeenCalled();

    const noScope = { id: 'u9', role: 'school_admin', vendor: null, client: 'c9' } as any;
    await expect(service.buildCard(noScope, 'not-a-uuid', 'not-a-uuid')).rejects.toMatchObject({
      response: { code: 'SCOPE' },
    });
    await expect(service.getTemplate(noScope, 'not-a-uuid')).rejects.toMatchObject({
      response: { code: 'SCOPE' },
    });
    expect(pool.query).not.toHaveBeenCalled();
  });
});