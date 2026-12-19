import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';

/**
 * P1-3 §20.8 / D8 — photo approval gate + parent/student settings.
 * Unit-only (pool mocked, B4). Locks:
 *  • sendForPrinting — a school-side role releases a student's ID-card data for
 *    printing (sets print_release_status='sent'); denied for a non-permitted
 *    role; 404 for an unknown student (empty-not-leak).
 *  • uploadOwnStudentPhoto — parent/student self-service upload is DENIED when
 *    the Principal has turned the school setting OFF (defaults ON per owner).
 */
describe('SchoolDataService — sendForPrinting (P1-3)', () => {
  let service: SchoolDataService;
  let pool: { query: jest.Mock };

  const principal = { sub: 'u-p', role: 'school_admin', vendor: null, client: 'c1' } as any;
  const parent = { sub: 'u-parent', role: 'parent', vendor: null, client: 'c1' } as any;

  beforeEach(() => {
    pool = { query: jest.fn() };
    pool.query.mockImplementation((sql: string) => {
      if (sql.includes('FROM students s') && sql.includes('s.admission_no')) {
        // Student row carries its OWN campus (client_id) — the cross-campus
        // audit targets the student's campus, not the caller's. It is a COMPLETE
        // record (all default Form Settings required fields filled) so the
        // owner-rule send-print gate (2026-12-20) passes for the Principal.
        return Promise.resolve({
          rows: [{
            id: 's1', class_id: 'c-8a', client_id: 'c1',
            admission_no: 'ADM-1', full_name: 'Test Student', roll_no: '1',
            class_name: 'Class 5-A', profile: { parentMobile: '9990001111' }, custom_fields: {},
          }],
        });
      }
      if (sql.includes("UPDATE students SET print_release_status='sent'")) {
        return Promise.resolve({ rows: [{ id: 's1', print_release_status: 'sent' }], rowCount: 1 });
      }
      return Promise.resolve({ rows: [], rowCount: 0 });
    });
    service = new SchoolDataService(pool as unknown as Pool);
    (service as any).resolveClient = jest.fn().mockResolvedValue('c1');
  });

  it('releases a student for printing (Principal)', async () => {
    const r = await service.sendForPrinting(principal, '11111111-1111-4111-8111-111111111111');
    expect(r.data.print_release_status).toBe('sent');
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE students SET print_release_status='sent'"),
      expect.anything(),
    );
  });

  it('records an audit event naming the student + school', async () => {
    await service.sendForPrinting(principal, '11111111-1111-4111-8111-111111111111');
    const auditCall = pool.query.mock.calls.find((c: any[]) => c[0].includes('INSERT INTO audit_events'));
    expect(auditCall).toBeDefined();
    expect(auditCall[1]).toEqual(['u-p', 'cards.sent_for_printing', 'student:11111111-1111-4111-8111-111111111111', 'c1', expect.any(String)]);
  });

  it('DENIES a parent (not a school-side role)', async () => {
    await expect(service.sendForPrinting(parent, '11111111-1111-4111-8111-111111111111')).rejects.toMatchObject({
      response: { code: 'NOT_PERMITTED' },
    });
  });

  it('404s an unknown student (empty-not-leak, no scope leak)', async () => {
    pool.query.mockImplementationOnce(() => Promise.resolve({ rows: [] }));
    await expect(service.sendForPrinting(principal, '88888888-8888-4888-8888-888888888888')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('SchoolDataService — parent/student photo settings gate (P1-3)', () => {
  let service: SchoolDataService;
  let pool: { query: jest.Mock };
  let settingEnabled: boolean;

  const parent = { sub: 'u-parent', role: 'parent', vendor: null, client: 'c1' } as any;

  beforeEach(() => {
    settingEnabled = true;
    pool = { query: jest.fn() };
    pool.query.mockImplementation((sql: string) => {
      if (sql.includes('FROM settings')) {
        return Promise.resolve({ rows: [{ value: { enabled: settingEnabled } }] });
      }
      if (sql.includes('FROM students')) {
        return Promise.resolve({ rows: [{ id: 's1', admission_no: 'A1' }] });
      }
      return Promise.resolve({ rows: [{ id: 'p1' }], rowCount: 1 });
    });
    service = new SchoolDataService(pool as unknown as Pool);
    (service as any).resolveClient = jest.fn().mockResolvedValue('c1');
    (service as any).saveUpload = jest.fn().mockReturnValue('uploads/x.png');
  });

  it('DENIES a parent photo upload when parent.photo_upload is OFF', async () => {
    settingEnabled = false;
    await expect(
      service.uploadOwnStudentPhoto(parent, 's1', { data_base64: 'aGk=', mime: 'image/png', filename: 'a.png' } as any),
    ).rejects.toMatchObject({ response: { code: 'PHOTO_UPLOAD_DISABLED' } });
  });

  it('ALLOWS a parent photo upload when the setting is ON (default)', async () => {
    settingEnabled = true;
    const r = await service.uploadOwnStudentPhoto(parent, 's1', { data_base64: 'aGk=', mime: 'image/png', filename: 'a.png' } as any);
    expect(r.data.id).toBeTruthy();
  });
});