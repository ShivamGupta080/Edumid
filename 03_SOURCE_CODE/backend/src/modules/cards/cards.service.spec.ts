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
            id: 's1', admission_no: 'A1', roll_no: '1', full_name: 'Ada',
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
    const r = await service.buildCard(vendorUser, 'c1', 's1');
    expect(r.data.student.id).toBe('s1');
    expect(r.data.card).toBeTruthy();
  });

  it('DENIES the card build when the student was NOT sent for printing', async () => {
    printStatus = 'not_sent';
    await expect(service.buildCard(vendorUser, 'c1', 's1')).rejects.toMatchObject({
      response: { code: 'NOT_SENT_FOR_PRINTING' },
    });
  });
});