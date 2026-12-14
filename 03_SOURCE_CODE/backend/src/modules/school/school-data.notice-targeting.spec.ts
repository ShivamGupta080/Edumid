import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';

/**
 * PR21 — targeted school notices.
 * createNotice stores target_scope/target_ids; notices() filters by the
 * caller's identity so the selected audience sees the notice in their inbox
 * (full school / class-wise / student-wise / teacher-wise / staff-wise).
 * Unit-only — pool + scope resolvers mocked.
 */
describe('SchoolDataService — PR21 notice targeting', () => {
  let service: SchoolDataService;
  let pool: { query: jest.Mock };
  const CID = 'c1';
  const NID = '11111111-1111-4111-8111-111111111111';
  const CLASS_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const CLASS_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const STU_A = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const STU_B = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const TCH = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  const STF = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

  const admin = () => ({ sub: 'admin1', role: 'school_admin', clientId: CID } as any);
  const student = () => ({ sub: 'stu1', role: 'student', clientId: CID } as any);
  const teacher = () => ({ sub: TCH, role: 'teacher', clientId: CID } as any);
  const parent = () => ({ sub: 'par1', role: 'parent', clientId: CID } as any);

  const notice = (id: string, scope: string, ids: string[]) => ({
    id, title: 't', body: 'b', created_at: new Date(), read_at: null,
    target_scope: scope, target_ids: ids,
  });

  beforeEach(() => {
    pool = { query: jest.fn() } as any;
    service = new SchoolDataService(pool as unknown as Pool);
    (service as any).resolveReadCampuses = jest.fn().mockResolvedValue([CID]);
    (service as any).resolveWriteCampus = jest.fn().mockResolvedValue(CID);
  });

  it('admin sees every notice and the target fields are projected', async () => {
    pool.query.mockResolvedValue({ rows: [notice(NID, 'class', [CLASS_A]), notice('n2', 'full_school', [])] });
    const r = await service.notices(admin());
    expect(r.data).toHaveLength(2);
    expect(r.data[0].targetScope).toBe('class');
    expect(r.data[0].targetIds).toEqual([CLASS_A]);
    expect(r.data[1].targetScope).toBe('full_school');
  });

  it('student sees full-school + own class + own student-scope only', async () => {
    pool.query
      .mockResolvedValueOnce({
        rows: [
          notice(NID, 'full_school', []),
          notice('n2', 'class', [CLASS_A]),
          notice('n3', 'class', [CLASS_B]),
          notice('n4', 'student', [STU_A]),
          notice('n5', 'student', [STU_B]),
          notice('n6', 'teacher', [TCH]),
          notice('n7', 'staff', [STF]),
        ],
      })
      .mockResolvedValueOnce({ rows: [{ id: STU_A, class_id: CLASS_A }] });
    const r = await service.notices(student());
    expect(r.data.map((n: any) => n.id)).toEqual([NID, 'n2', 'n4']);
  });

  it('teacher sees full-school + own class + own teacher-scope', async () => {
    pool.query
      .mockResolvedValueOnce({
        rows: [
          notice(NID, 'full_school', []),
          notice('n2', 'class', [CLASS_A]),
          notice('n3', 'class', [CLASS_B]),
          notice('n6', 'teacher', [TCH]),
          notice('n8', 'teacher', [STF]),
        ],
      })
      .mockResolvedValueOnce({ rows: [{ class_id: CLASS_A }] });
    const r = await service.notices(teacher());
    expect(r.data.map((n: any) => n.id)).toEqual([NID, 'n2', 'n6']);
  });

  it('parent sees full-school + ward student + ward class-scope (not teacher/staff)', async () => {
    pool.query
      .mockResolvedValueOnce({
        rows: [
          notice(NID, 'full_school', []),
          notice('n4', 'student', [STU_A]),
          notice('n5', 'student', [STU_B]),
          notice('n2', 'class', [CLASS_A]),
          notice('n6', 'teacher', [TCH]),
        ],
      })
      .mockResolvedValueOnce({ rows: [{ id: STU_A, class_id: CLASS_A }] });
    const r = await service.notices(parent());
    expect(r.data.map((n: any) => n.id)).toEqual([NID, 'n4', 'n2']);
  });

  it('createNotice: default scope is full_school (empty ids)', async () => {
    pool.query.mockResolvedValue({
      rows: [{ id: NID, title: 't', body: 'b', created_at: new Date(), target_scope: 'full_school', target_ids: [] }],
    });
    const r = await service.createNotice(admin(), { title: 't' });
    expect(r.data.targetScope).toBe('full_school');
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('INSERT INTO notices'));
    expect(call[1]).toEqual([CID, 't', null, 'admin1', 'full_school', []]);
  });

  it('createNotice: stores a class-scope notice with its ids', async () => {
    pool.query.mockResolvedValue({
      rows: [{ id: NID, title: 't', body: 'b', created_at: new Date(), target_scope: 'class', target_ids: [CLASS_A] }],
    });
    await service.createNotice(admin(), { title: 't', targetScope: 'class', targetIds: [CLASS_A] });
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('INSERT INTO notices'));
    expect(call[1]).toEqual([CID, 't', null, 'admin1', 'class', [CLASS_A]]);
  });

  it('createNotice: rejects a targeted scope with no ids', async () => {
    await expect(service.createNotice(admin(), { title: 't', targetScope: 'class' }))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
  });

  it('createNotice: rejects an invalid scope', async () => {
    await expect(service.createNotice(admin(), { title: 't', targetScope: 'bogus' } as any))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
  });
});
