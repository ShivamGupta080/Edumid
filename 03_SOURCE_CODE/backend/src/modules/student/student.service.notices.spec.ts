import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { StudentService } from './student.service';

/**
 * GET /api/student/notices — the student prototype's "notices" screen had NO
 * backend route (the app got a 404 on /notices). The new route is own-record
 * only and honours notice TARGETING (migration 0061): full-school broadcasts
 * always show, `student`-scoped rows must name this student, `class`-scoped
 * rows must name the student's own class, and teacher/staff-scoped rows never
 * reach a student. Unit-only: pool mocked, no live DB.
 */
describe('StudentService — notices (targeted, own record only)', () => {
  let pool: { query: jest.Mock };
  let service: StudentService;

  const studentUser = { sub: 's-111', role: 'student', client: 'c1' } as any;

  function mockPool(opts: { noticeRows?: any[] } = {}) {
    pool = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('FROM students') && !sql.includes('FROM notices')) {
          return Promise.resolve({ rows: [{ id: 's-111' }] });
        }
        if (sql.includes('FROM notices')) return Promise.resolve({ rows: opts.noticeRows ?? [] });
        return Promise.resolve({ rows: [] });
      }),
    };
    service = new StudentService(pool as unknown as Pool);
  }

  it('returns the targeted notice rows for the student and flags availability', async () => {
    mockPool({
      noticeRows: [
        { id: 'n1', title: 'Sports Day', body: 'b', created_at: '2026-12-01', target_scope: 'full_school', target_ids: [], attachments: [], push_enabled: false, voice_call_enabled: false },
      ],
    });
    const res = await service.notices(studentUser);
    expect(res.meta).toEqual({ available: true, count: 1 });
    expect(res.data[0]).toMatchObject({ id: 'n1', title: 'Sports Day', targetScope: 'full_school' });
  });

  it('no rows → honest empty (available:false), never fabricated', async () => {
    mockPool({});
    const res = await service.notices(studentUser);
    expect(res).toEqual({ data: [], meta: { available: false, reason: 'no-notices' } });
  });

  it('the SQL is tenant-bounded, own-class/self targeted and never returns teacher/staff notices', async () => {
    mockPool({});
    await service.notices(studentUser);
    const sql = String((pool.query as jest.Mock).mock.calls.find((c) => String(c[0]).includes('FROM notices'))![0]);
    const params = (pool.query as jest.Mock).mock.calls.find((c) => String(c[0]).includes('FROM notices'))![1];
    expect(sql).toContain('n.client_id = $1');
    expect(sql).toContain("n.target_scope = 'full_school'");
    expect(sql).toContain("n.target_scope = 'student'");
    expect(sql).toContain("n.target_scope = 'class'");
    expect(sql).toContain('s.class_id::text = ANY(n.target_ids)');
    expect(sql).not.toContain("target_scope = 'teacher'");
    expect(params[0]).toBe('c1');
    expect(params[1]).toBe('s-111');
  });

  it('a student cannot read another student through ?student_id (404, no id oracle)', async () => {
    mockPool({});
    await expect(service.notices(studentUser, 'someone-else')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('a non-student, non-authority role (parent) is refused the cross read', async () => {
    mockPool({});
    const parentUser = { sub: 'u-p', role: 'parent', client: 'c1' } as any;
    await expect(service.notices(parentUser, 's-111')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
