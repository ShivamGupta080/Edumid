import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';
import { SchoolProofService } from './school-proof.controller';

/**
 * D-12 family: a garbage / non-UUID `:id` must 404 with the route's NotFound
 * code BEFORE it reaches a raw query (`WHERE ... = $1`). Without the guard the
 * raw id raises pg `22P02 invalid input syntax for type uuid` → 500. These
 * tests prove the `assertUuidId` guard short-circuits to 404 (and, for the
 * guard-first methods, that the DB is never touched at all).
 */

const mockPool = () => {
  const pool: any = {
    query: jest.fn(async (_sql: string, _params?: any[]) => ({
      rows: [],
      rowCount: 0,
    })),
    connect: jest.fn(async () => ({
      query: pool.query,
      release: jest.fn(),
    })),
    release: jest.fn(),
  };
  return pool;
};

// super_admin passes assertSchoolAuthority (school-wide) + the send-print 403.
const SUPER: any = { sub: 'u1', client: 'cl1', role: 'super_admin' };

describe('D-12 school-data malformed-:id guards', () => {
  const cases: Array<[string, (svc: SchoolDataService) => Promise<any>, string]> = [
    ['updateStudent', (s) => s.updateStudent(SUPER, 'not-a-uuid', { name: 'X' } as any), 'STUDENT_NOT_FOUND'],
    ['deleteStudent', (s) => s.deleteStudent(SUPER, 'not-a-uuid'), 'STUDENT_NOT_FOUND'],
    ['updateClass', (s) => s.updateClass(SUPER, 'not-a-uuid', { name: 'X' } as any), 'CLASS_NOT_FOUND'],
    ['classImpact', (s) => s.classImpact(SUPER, 'not-a-uuid'), 'CLASS_NOT_FOUND'],
    ['deleteClass', (s) => s.deleteClass(SUPER, 'not-a-uuid'), 'CLASS_NOT_FOUND'],
    ['restoreClass', (s) => s.restoreClass(SUPER, 'not-a-uuid'), 'CLASS_NOT_FOUND'],
    ['markNoticeRead', (s) => s.markNoticeRead(SUPER, 'not-a-uuid'), 'NOTICE_NOT_FOUND'],
    ['updateComplaintStatus', (s) => s.updateComplaintStatus(SUPER, 'not-a-uuid', { status: 'OPEN' } as any), 'COMPLAINT_NOT_FOUND'],
  ];

  for (const [method, call, code] of cases) {
    it(`${method}: non-UUID :id → 404 ${code}, DB never queried (guard-first)`, async () => {
      const pool = mockPool();
      const svc = new SchoolDataService(pool as unknown as Pool);
      await expect(call(svc))
        .rejects.toMatchObject({ status: 404, response: { code } });
      expect(pool.query).not.toHaveBeenCalled();
    });
  }

  // sendForPrinting: guard sits AFTER resolveReadCampuses (which queries for a
  // super_admin) + the send-print 403, so the DB IS touched for the campus
  // lookup — but the guard must fire before the `FROM students` query.
  it('sendForPrinting: non-UUID :id → 404 STUDENT_NOT_FOUND, student query never reached', async () => {
    const pool = mockPool();
    const svc = new SchoolDataService(pool as unknown as Pool);
    await expect(svc.sendForPrinting(SUPER, 'not-a-uuid'))
      .rejects.toMatchObject({ status: 404, response: { code: 'STUDENT_NOT_FOUND' } });
    const sqls = pool.query.mock.calls.map((c: any[]) => String(c[0]));
    expect(sqls.some((sql: string) => sql.includes('FROM students'))).toBe(false);
  });
});

describe('D-12 school-proof revokeDelegation guard', () => {
  it('non-UUID :id → 404 DELEGATION_NOT_FOUND, DB never queried', async () => {
    const pool = mockPool();
    const svc = new SchoolProofService(pool as unknown as Pool);
    await expect(svc.revokeDelegation(SUPER, 'not-a-uuid'))
      .rejects.toMatchObject({ status: 404, response: { code: 'DELEGATION_NOT_FOUND' } });
    expect(pool.query).not.toHaveBeenCalled();
  });
});
