import { Pool } from 'pg';
import { StudentsService } from './students.service';

/**
 * D-66 — falsy-id sub-class of the malformed-id guard class.
 *
 * `students.class_id` is a uuid column on :5433 (information_schema) and
 * `EXECUTE t('')` on a uuid-typed parameter raises `22P02 invalid input syntax
 * for type uuid`, i.e. HTTP 500. The service gated its guard on TRUTHINESS
 * (`if (dto.class_id)`) while the value was bound unconditionally
 * (`dto.class_id ?? null`), so the empty string skipped the guard AND still
 * reached the column.
 *
 * RED driver: the unfixed call RESOLVES (create) / runs the UPDATE (update)
 * instead of rejecting — a mock pool cannot raise 22P02, so "the empty string
 * never reaches a query" is the honest signal.
 */
describe('StudentsService — falsy body id (D-66)', () => {
  let pool: { query: jest.Mock };
  let service: StudentsService;

  const vendorUser = { sub: 'u2', role: 'vendor_admin', vendor: 'v1', client: null } as any;
  const CLIENT = '11111111-1111-4111-8111-111111111111';
  const STUDENT = '22222222-2222-4222-8222-222222222222';
  const CLASS = '33333333-3333-4333-8333-333333333333';

  beforeEach(() => {
    pool = { query: jest.fn().mockResolvedValue({ rows: [], rowCount: 0 }) };
    service = new StudentsService(pool as unknown as Pool);
  });

  it("create with class_id '' → 404 CLASS_NOT_FOUND, zero queries (was pg 22P02 → 500)", async () => {
    await expect(
      service.create(vendorUser, CLIENT, { full_name: 'X', dob: '01012010', class_id: '' } as any),
    ).rejects.toMatchObject({ response: { code: 'CLASS_NOT_FOUND' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it("update with class_id '' → 404 CLASS_NOT_FOUND, the UPDATE never runs", async () => {
    pool.query.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM students s')) {
        return { rows: [{ id: STUDENT, client_id: CLIENT, admission_no: 'A1' }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    });
    await expect(service.update(vendorUser, STUDENT, { class_id: '' } as any)).rejects.toMatchObject({
      response: { code: 'CLASS_NOT_FOUND' },
    });
    const updates = pool.query.mock.calls.filter(([sql]) => String(sql).includes('UPDATE students SET'));
    expect(updates).toHaveLength(0);
  });

  it('control: class_id null still clears the class (no over-block)', async () => {
    pool.query.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM students s')) return { rows: [{ id: STUDENT, client_id: CLIENT }], rowCount: 1 };
      if (sql.includes('UPDATE students SET')) return { rows: [{ id: STUDENT, class_id: null }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    await service.update(vendorUser, STUDENT, { class_id: null } as any);
    const updates = pool.query.mock.calls.filter(([sql]) => String(sql).includes('UPDATE students SET'));
    expect(updates).toHaveLength(1);
  });

  it('control: a well-formed class_id still runs the class-scope check and the UPDATE', async () => {
    pool.query.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM students s')) return { rows: [{ id: STUDENT, client_id: CLIENT }], rowCount: 1 };
      if (sql.includes('FROM classes c')) return { rows: [{ id: CLASS }], rowCount: 1 };
      if (sql.includes('UPDATE students SET')) return { rows: [{ id: STUDENT, class_id: CLASS }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    await service.update(vendorUser, STUDENT, { class_id: CLASS } as any);
    expect(pool.query.mock.calls.some(([sql]) => String(sql).includes('FROM classes c'))).toBe(true);
    expect(pool.query.mock.calls.some(([sql]) => String(sql).includes('UPDATE students SET'))).toBe(true);
  });

  it('a NON-STRING class_id (array) → 404, never pg 22P02 (RegExp.test coerces)', async () => {
    // Review finding on D-66: `RegExp.test(['<uuid>'])` coerces the array to a
    // string and PASSES, then node-pg serialises it to `{"<uuid>"}` → 22P02 → 500.
    await expect(
      service.create(vendorUser, CLIENT, { full_name: 'X', dob: '01012010', class_id: [CLASS] } as any),
    ).rejects.toMatchObject({ response: { code: 'CLASS_NOT_FOUND' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('the UPDATE binds the NORMALISED class id (not the raw DTO value)', async () => {
    pool.query.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM students s')) return { rows: [{ id: STUDENT, client_id: CLIENT }], rowCount: 1 };
      if (sql.includes('FROM classes c')) return { rows: [{ id: CLASS }], rowCount: 1 };
      if (sql.includes('UPDATE students SET')) return { rows: [{ id: STUDENT }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    await service.update(vendorUser, STUDENT, { class_id: CLASS } as any);
    const upd = pool.query.mock.calls.find(([sql]) => String(sql).includes('UPDATE students SET'));
    expect(upd[1]).toContain(CLASS);
  });

  // ---- D-69: the same guard/bind disagreement on the NON-id fields ----
  // `admission_no.trim()` on a bare-interface DTO throws TypeError → 500, and
  // `roll_no` is int4, so ''/'abc' → pg 22P02 → 500. Both must be 400 at the edge.

  it('create with a NON-STRING full_name → 400 VALIDATION (no TypeError 500)', async () => {
    await expect(
      service.create(vendorUser, CLIENT, { full_name: 123, dob: '01012010' } as any),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('create with a NON-STRING admission_no → 400 VALIDATION (was .trim() TypeError → 500)', async () => {
    await expect(
      service.create(vendorUser, CLIENT, { full_name: 'X', dob: '01012010', admission_no: 5 } as any),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it("create with roll_no '' (int4 column) → 400 VALIDATION (was pg 22P02 → 500)", async () => {
    await expect(
      service.create(vendorUser, CLIENT, { full_name: 'X', dob: '01012010', roll_no: '' } as any),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('create with a non-integer roll_no (1.5) → 400 VALIDATION', async () => {
    await expect(
      service.create(vendorUser, CLIENT, { full_name: 'X', dob: '01012010', roll_no: 1.5 } as any),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION' } });
  });

  it("update with roll_no 'abc' → 400 VALIDATION, the UPDATE never runs", async () => {
    pool.query.mockImplementation(async (sql: string) =>
      sql.includes('FROM students s') ? { rows: [{ id: STUDENT, client_id: CLIENT }], rowCount: 1 } : { rows: [], rowCount: 0 },
    );
    await expect(service.update(vendorUser, STUDENT, { roll_no: 'abc' } as any)).rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    expect(pool.query.mock.calls.some(([sql]) => String(sql).includes('UPDATE students SET'))).toBe(false);
  });

  it('control: an INTEGER roll_no still updates and binds the number', async () => {
    pool.query.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM students s')) return { rows: [{ id: STUDENT, client_id: CLIENT }], rowCount: 1 };
      if (sql.includes('UPDATE students SET')) return { rows: [{ id: STUDENT, roll_no: 7 }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    await service.update(vendorUser, STUDENT, { roll_no: 7 } as any);
    const upd = pool.query.mock.calls.find(([sql]) => String(sql).includes('UPDATE students SET'));
    expect(upd[1]).toContain(7);
  });
});
