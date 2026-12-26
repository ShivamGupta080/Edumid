import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { StudentService } from './student.service';
import { AuthedUser } from '../../common/guards/auth.guard';
import { StudentTicketDto } from './student-ticket.dto';

type Row = Record<string, any>;

/** Fake pg Pool that dispatches on the SQL text, like the complaints write-guard spec. */
function mockPool(impl: (sql: string, params: any[]) => any) {
  const query = jest.fn(impl);
  return { query, connect: jest.fn() } as unknown as Pool;
}

const studentUser: AuthedUser = {
  sub: 'u-s1',
  role: 'student',
  vendor: null,
  client: 'c1',
};

const rows = [
  {
    id: 't-1',
    subject: 'Card not received',
    detail: 'Never arrived',
    status: 'open',
    priority: 'High',
    created_at: new Date('2026-12-09T09:00:00Z'),
    updated_at: new Date('2026-12-09T09:00:00Z'),
  },
  {
    id: 't-2',
    subject: 'Wrong name on card',
    detail: 'Spelling mistake',
    status: 'open',
    priority: 'Medium',
    created_at: new Date('2026-12-10T09:00:00Z'),
    updated_at: new Date('2026-12-10T09:00:00Z'),
  },
];

describe('Student tickets (mocked pool)', () => {
  it('GET tickets — returns only the caller\u2019s own raised tickets, newest first', async () => {
    const pool = mockPool((sql, params) => {
      expect(sql).toContain('FROM complaints');
      expect(sql).toContain('WHERE client_id = $1 AND raised_by = $2 AND deleted_at IS NULL');
      expect(sql).toContain('ORDER BY created_at DESC');
      expect(params).toEqual(['c1', 'u-s1']);
      // newest first
      return { rows: [rows[1], rows[0]], rowCount: 2 };
    });
    const svc = new StudentService(pool);
    const res = await svc.tickets(studentUser);
    expect(res.data).toHaveLength(2);
    expect(res.data[0]).toEqual({
      id: 't-2',
      subject: 'Wrong name on card',
      detail: 'Spelling mistake',
      status: 'open',
      priority: 'Medium',
      createdAt: rows[1].created_at,
      updatedAt: rows[1].updated_at,
    });
    expect(res.data[1].id).toBe('t-1');
  });

  it('GET tickets — honest empty array when the student raised nothing', async () => {
    const pool = mockPool(() => ({ rows: [], rowCount: 0 }));
    const svc = new StudentService(pool);
    const res = await svc.tickets(studentUser);
    expect(res.data).toEqual([]);
  });

  it('GET tickets — a 401/no-client token is refused before any DB read', async () => {
    const pool = mockPool(() => {
      throw new Error('pool must not be queried without a client scope');
    });
    const svc = new StudentService(pool);
    await expect(svc.tickets({ ...studentUser, client: null } as AuthedUser))
      .rejects.toMatchObject({ status: 404, response: { code: 'NO_CLIENT_SCOPE' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('POST fileTicket — inserts status open, maps low -> Low, returns the real row', async () => {
    const createdAt = new Date('2026-12-10T10:00:00Z');
    const pool = mockPool((sql, params) => {
      expect(sql).toContain('INSERT INTO complaints (client_id, raised_by, subject, detail, status, priority)');
      expect(sql).toContain("VALUES ($1,$2,$3,$4,'open',$5)");
      expect(params).toEqual(['c1', 'u-s1', 'Smoke test', 'route check', 'Low']);
      return { rows: [{ id: 't-new', subject: 'Smoke test', status: 'open', created_at: createdAt }], rowCount: 1 };
    });
    const svc = new StudentService(pool);
    const res = await svc.fileTicket(studentUser, { subject: 'Smoke test', detail: 'route check', priority: 'low' } as StudentTicketDto);
    expect(res).toEqual({ id: 't-new', subject: 'Smoke test', status: 'open', createdAt });
  });

  it('POST fileTicket — priority undefined -> DB default Medium', async () => {
    const pool = mockPool((sql, params) => {
      expect(params[4]).toBe('Medium');
      return { rows: [{ id: 't-3', subject: 'S', status: 'open', created_at: new Date() }], rowCount: 1 };
    });
    const svc = new StudentService(pool);
    const res = await svc.fileTicket(studentUser, { subject: 'S' } as StudentTicketDto);
    expect(res.status).toBe('open');
  });

  it('POST fileTicket — empty subject is 400 before any DB write', async () => {
    const pool = mockPool(() => { throw new Error('pool must not be written'); });
    const svc = new StudentService(pool);
    await expect(svc.fileTicket(studentUser, { subject: '   ' } as StudentTicketDto))
      .rejects.toMatchObject({ status: 400, response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('POST fileTicket — invalid priority is 400', async () => {
    const pool = mockPool(() => { throw new Error('pool must not be written'); });
    const svc = new StudentService(pool);
    await expect(svc.fileTicket(studentUser, { subject: 'S', priority: 'urgent' as any }))
      .rejects.toMatchObject({ status: 400, response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('POST fileTicket — detail over 2000 chars is 400', async () => {
    const pool = mockPool(() => { throw new Error('pool must not be written'); });
    const svc = new StudentService(pool);
    await expect(svc.fileTicket(studentUser, { subject: 'S', detail: 'x'.repeat(2001) } as StudentTicketDto))
      .rejects.toMatchObject({ status: 400, response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('POST fileTicket — subject over 200 chars is 400', async () => {
    const pool = mockPool(() => { throw new Error('pool must not be written'); });
    const svc = new StudentService(pool);
    await expect(svc.fileTicket(studentUser, { subject: 'x'.repeat(201) } as StudentTicketDto))
      .rejects.toMatchObject({ status: 400, response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });
});
