import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';

/**
 * G3 `GET /school/students/:id/tracking` — `studentTracking` takes a raw
 * `:id` path param. Project convention (empty-not-leak, see complaints
 * `loadOwn` guard commit 3c63a7f + the backend-e2e skill): a garbage /
 * non-UUID id MUST 404 `STUDENT_NOT_FOUND` BEFORE any SQL runs — never hit
 * pg and 500 with `invalid input syntax for type uuid`. These tests pin the
 * guard: the first (garbage-id) call must resolve to a 404 and issue ZERO
 * pool queries; the happy path still queries.
 */
describe('SchoolDataService.studentTracking — garbage-id guard (empty-not-leak)', () => {
  let service: SchoolDataService;
  let pool: { query: jest.Mock };

  const principal = { sub: 'u-p', role: 'school_admin', vendor: null, client: 'c1' } as any;

  beforeEach(() => {
    pool = { query: jest.fn() };
    // Happy-path row (only reached when the guard passes).
    pool.query.mockImplementation((sql: string) => {
      if (sql.includes('FROM students s')) {
        return Promise.resolve({
          rows: [
            {
              id: 's1', admission_no: 'A1', full_name: 'Rahul Kumar', roll_no: 3,
              status: 'active', class_id: 'cls1', class_name: 'Class 1st',
              project_id: 'p1', project_name: 'Proj',
              print_release_status: 'not_sent', sent_for_printing_at: null,
              created_at: new Date('2026-01-01'), verified_at: null,
              photo_uploaded: false, delivered_to_school: false,
              school_receipt_confirmed: false,
            },
          ],
        });
      }
      return Promise.resolve({ rows: [], rowCount: 0 });
    });
    service = new SchoolDataService(pool as unknown as Pool);
    (service as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    (service as any).campusFilter = jest.fn().mockReturnValue({ clause: '', params: ['c1'] });
  });

  it.each(['not-a-uuid', 'w1', '../../../etc/passwd', ''])(
    '404s STUDENT_NOT_FOUND for garbage id %j without querying pg',
    async (bad) => {
      await expect(service.studentTracking(principal, bad)).rejects.toMatchObject({
        status: 404,
        response: { code: 'STUDENT_NOT_FOUND' },
      });
      expect(pool.query).not.toHaveBeenCalled();
    },
  );

  it('still queries for a well-formed UUID (guard does not over-block)', async () => {
    await service.studentTracking(principal, '11111111-1111-1111-1111-111111111111');
    expect(pool.query).toHaveBeenCalled();
  });
});