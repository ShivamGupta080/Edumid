import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';

/**
 * P-112 — teacher class assignment (screen 23 "Assign class").
 * PATCH /school/teachers/:id/classes sets a teacher's full class set in
 * user_classes, tenant-scoped (foreign class → CLASS_NOT_FOUND), audited.
 * Unit-only: pool mocked, no live DB (B4).
 */
describe('SchoolDataService — teacher class assignment (P-112)', () => {
  let service: SchoolDataService;
  let pool: { query: jest.Mock; connect: jest.Mock };
  let conn: { query: jest.Mock; release: jest.Mock };
  let teacherExists: boolean;
  let ownClassCount: number;

  const user = { sub: 'u1', role: 'school_admin', clientId: 'c1' } as any;

  beforeEach(() => {
    teacherExists = true;
    ownClassCount = 2;
    conn = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
    pool = {
      connect: jest.fn().mockResolvedValue(conn),
      query: jest.fn((sql: string, params: unknown[]) => {
        if (sql.includes('FROM users u')) {
          // Teacher row carries its OWN campus (client_id) — the cross-campus
          // write audit targets the teacher's campus, not the caller's.
          return { rows: teacherExists ? [{ id: params[0], client_id: 'c1' }] : [] };
        }
        if (sql.includes('FROM classes c')) {
          return { rows: (params[0] as string[]).slice(0, ownClassCount).map((id) => ({ id })) };
        }
        return { rows: [], rowCount: 1 };
      }),
    } as any;
    service = new SchoolDataService(pool as unknown as Pool);
    (service as any).resolveClient = jest.fn().mockResolvedValue('c1');
  });

  it('sets classes for an owned teacher — replaces user_classes + audits', async () => {
    const r = await service.setTeacherClasses(user, 't1', { classIds: ['c1', 'c2'] });
    expect(r.data).toEqual({ id: 't1', classIds: ['c1', 'c2'] });
    expect(conn.query).toHaveBeenCalledWith('BEGIN');
    expect(conn.query).toHaveBeenCalledWith('DELETE FROM user_classes WHERE user_id = $1', ['t1']);
    expect(conn.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO user_classes'),
      ['t1', 'c1'],
    );
    expect(conn.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO user_classes'),
      ['t1', 'c2'],
    );
    expect(conn.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO audit_events'),
      ['u1', 'teacher.classes.set', 't1', 'c1', expect.stringContaining('classIds')],
    );
    expect(conn.query).toHaveBeenCalledWith('COMMIT');
    expect(conn.release).toHaveBeenCalled();
  });

  it('rejects a non-array classIds with VALIDATION before any query', async () => {
    await expect(
      service.setTeacherClasses(user, 't1', { classIds: 'x' } as any),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rejects a foreign class (tenant isolation) with CLASS_NOT_FOUND', async () => {
    ownClassCount = 1; // only 1 of the 2 requested classes is the caller's own
    await expect(
      service.setTeacherClasses(user, 't1', { classIds: ['c1', 'c2'] }),
    ).rejects.toMatchObject({ response: { code: 'CLASS_NOT_FOUND' } });
    expect(conn.query).not.toHaveBeenCalledWith('COMMIT');
  });

  it('rejects a teacher that is not in the caller school with TEACHER_NOT_FOUND', async () => {
    teacherExists = false;
    await expect(
      service.setTeacherClasses(user, 't9', { classIds: ['c1'] }),
    ).rejects.toMatchObject({ response: { code: 'TEACHER_NOT_FOUND' } });
  });
});
