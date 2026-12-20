import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';
import { SchoolDataController } from './school-data.controller';

/**
 * Phase B RBAC repair — school student surface (gap audit §3.2/§3.7/§3.8).
 *  1(a) POST/PATCH /school/students gated to school-authority roles
 *       (school_admin/super_principal/vice_principal/school_coordinator/teacher);
 *       teacher class-scoped via user_classes.
 *  2(c) client-scoped DELETE /school/students/:id (soft-delete, school scope).
 *  2(d) self-service own-student photo upload (own client + own student scoped).
 * Unit-only: pool mocked, no live DB (B4). The controller metadata block locks
 * the route-level @RequirePermission / @RequireScope gates so they cannot be
 * silently dropped.
 */

type Row = Record<string, any>;

/** Build a fake pg Pool whose `query` dispatches on SQL text (first match wins). */
function mockPool(handlers: Array<(sql: string, params: any[]) => Row[] | undefined>) {
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    // D-021 provisionStudentLogin defaults (idempotent; safe for non-provision callers).
    if (sql.includes('FROM roles WHERE key')) return { rows: [{ id: 'role-student' }], rowCount: 1 };
    if (sql.includes('SELECT user_id FROM students')) return { rows: [{ user_id: null }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  });
  const connect = jest.fn(async () => ({
    query: jest.fn(async () => ({ rows: [{ id: 's1' }], rowCount: 1 })),
    release: jest.fn(),
  }));
  return { query, connect } as any;
}

const principal = { sub: 'pr1', role: 'school_admin', vendor: null, client: 'c1' } as any;
const vp = { sub: 'vp1', role: 'vice_principal', vendor: null, client: 'c1' } as any;
const coordinator = { sub: 'co1', role: 'school_coordinator', vendor: null, client: 'c1' } as any;
const teacher = { sub: 't1', role: 'teacher', vendor: null, client: 'c1' } as any;
const student = { sub: 'st1', role: 'student', vendor: null, client: 'c1' } as any;
const parent = { sub: 'pa1', role: 'parent', vendor: null, client: 'c1' } as any;
const driver = { sub: 'd1', role: 'driver', vendor: null, client: 'c1' } as any;
const staff = { sub: 'sf1', role: 'staff', vendor: null, client: 'c1' } as any;
const vendor = { sub: 'v1', role: 'main_vendor', vendor: 'vnd1', client: null } as any;

// D-12 guards require UUID-format :id — real UUID for the authority-role edit/delete fixtures.
const SID = '11111111-1111-4111-8111-111111111111';
describe('SchoolDataService — school-authority gate on student create/edit (§3.2)', () => {
  let svc: SchoolDataService;

  beforeEach(() => {
    svc = new SchoolDataService(mockPool([]) as unknown as Pool);
    (svc as any).resolveClient = jest.fn().mockResolvedValue('c1');
  });

  it('rejects a Student caller on createStudent with 403 NOT_AUTHORISED', async () => {
    await expect(svc.createStudent(student as any, { admissionNo: 'A1', fullName: 'X' } as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    await expect(svc.createStudent(parent as any, { admissionNo: 'A1', fullName: 'X' } as any))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects Student/Parent/Staff/Driver callers on updateStudent with 403', async () => {
    for (const u of [student, parent, staff, driver]) {
      await expect(svc.updateStudent(u as any, 's1', { fullName: 'Y' } as any))
        .rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    }
  });

  it('allows a school-admin / vice-principal / coordinator caller', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM classes c') && sql.includes('WHERE c.id = $1') ? [{ id: 'cls1' }] : undefined),
      (sql) => (sql.includes('INSERT INTO students') ? [{ id: 's1', admission_no: 'A1', full_name: 'X', roll_no: null, status: 'active', class_id: null }] : undefined),
      (sql) => (sql.includes('SELECT c.name FROM classes c') ? [{ name: '5-A' }] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    const r = await s.createStudent(vp as any, { admissionNo: 'A1', fullName: 'X', dob: '15/08/2012' } as any);
    expect(r.data.id).toBe('s1');
  });

  it('a teacher creating a student into a NON-assigned class is 403 CLASS_SCOPE', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM user_classes') ? [] : undefined), // not assigned → 0 rows
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    await expect(s.createStudent(teacher as any, { admissionNo: 'A1', fullName: 'X', classId: 'clsX', dob: '15/08/2012' } as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'CLASS_SCOPE' } });
  });

  it('a teacher CAN create a student into an assigned class', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM user_classes') ? [{ id: 'uc1' }] : undefined), // assigned
      (sql) => (sql.includes('FROM classes c') && sql.includes('WHERE c.id = $1') ? [{ id: 'cls1' }] : undefined),
      (sql) => (sql.includes('INSERT INTO students') ? [{ id: 's1', admission_no: 'A1', full_name: 'X', roll_no: null, status: 'active', class_id: 'cls1' }] : undefined),
      (sql) => (sql.includes('SELECT c.name FROM classes c') ? [{ name: '5-A' }] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    const r = await s.createStudent(teacher as any, { admissionNo: 'A1', fullName: 'X', classId: 'cls1', dob: '15/08/2012' } as any);
    expect(r.data.classId).toBe('cls1');
  });

  it('a teacher CANNOT edit a student whose class is NOT in their user_classes (403 CLASS_SCOPE)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students WHERE id = $1') ? [{ id: 's1', class_id: 'clsOther', profile: {} }] : undefined),
      (sql) => (sql.includes('FROM user_classes') ? [] : undefined), // clsOther NOT assigned to this teacher
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    await expect(s.updateStudent(teacher as any, '11111111-1111-4111-8111-111111111111', { fullName: 'Y' } as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'CLASS_SCOPE' } });
  });

  it('a teacher CAN edit a student in an assigned class (same class, no reassign)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students WHERE id = $1') ? [{ id: 's1', class_id: 'cls1', profile: {} }] : undefined),
      (sql) => (sql.includes('FROM user_classes') ? [{ id: 'uc1' }] : undefined), // cls1 assigned
      (sql) => (sql.includes('SELECT c.name FROM classes c') ? [{ name: '5-A' }] : undefined),
      (sql) => (sql.includes('UPDATE students SET') ? [{ id: 's1', admission_no: 'A1', full_name: 'Y', roll_no: null, status: 'active' }] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    const r = await s.updateStudent(teacher as any, '11111111-1111-4111-8111-111111111111', { fullName: 'Y' } as any);
    expect(r.data.fullName).toBe('Y');
  });

  it('a teacher CANNOT edit an UNASSIGNED student (school-wide management)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students WHERE id = $1') ? [{ id: 's1', class_id: null, profile: {} }] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    await expect(s.updateStudent(teacher as any, '11111111-1111-4111-8111-111111111111', { fullName: 'Y' } as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'CLASS_SCOPE' } });
  });
});

describe('SchoolDataService — client-scoped student soft-delete (§3.2)', () => {
  let svc: SchoolDataService;

  beforeEach(() => {
    svc = new SchoolDataService(mockPool([]) as unknown as Pool);
    (svc as any).resolveClient = jest.fn().mockResolvedValue('c1');
  });

  it('rejects a Student caller with 403 (soft-delete is school-authority only)', async () => {
    await expect(svc.deleteStudent(student as any, 's1'))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
  });

  it('rejects a FOREIGN-school student with 404 STUDENT_NOT_FOUND', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students WHERE id = $1') ? [] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    await expect(s.deleteStudent(principal as any, 'sX'))
      .rejects.toMatchObject({ status: 404, response: { code: 'STUDENT_NOT_FOUND' } });
  });

  it('a principal soft-deletes an own-school student (deleted_at set + audited)', async () => {
    const captures: Array<{ sql: string; params: any[] }> = [];
    const pool = mockPool([
      (sql, params) => {
        if (sql.includes('FROM students WHERE id = $1')) return [{ id: 's1', class_id: 'cls1', client_id: 'c1' }];
        if (sql.includes('UPDATE students SET deleted_at')) {
          captures.push({ sql, params });
          return [{ id: 's1' }];
        }
        if (sql.includes('INSERT INTO audit_events')) {
          captures.push({ sql, params });
          return [];
        }
        return undefined;
      },
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    const r = await s.deleteStudent(principal as any, '11111111-1111-4111-8111-111111111111');
    expect(r.data.deleted).toBe(true);
    expect(captures.find((c) => c.sql.includes('UPDATE students SET deleted_at'))).toBeDefined();
    const audit = captures.find((c) => c.sql.includes('INSERT INTO audit_events'));
    expect(audit!.params[1]).toBe('student.soft_deleted');
    expect(audit!.params[3]).toBe('c1'); // tenant = caller school
  });

  it('a teacher CANNOT soft-delete a student outside their assigned classes (403 CLASS_SCOPE)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students WHERE id = $1') ? [{ id: 's1', class_id: 'clsOther', client_id: 'c1' }] : undefined),
      (sql) => (sql.includes('FROM user_classes') ? [] : undefined), // not assigned
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    await expect(s.deleteStudent(teacher as any, '11111111-1111-4111-8111-111111111111'))
      .rejects.toMatchObject({ status: 403, response: { code: 'CLASS_SCOPE' } });
  });
});

describe('SchoolDataService — self-service own-student photo upload (§3.7)', () => {
  let svc: SchoolDataService;
  let captured: Array<{ sql: string; params: any[] }>;

  beforeEach(() => {
    captured = [];
    svc = new SchoolDataService(mockPool([]) as unknown as Pool);
    (svc as any).resolveClient = jest.fn().mockResolvedValue('c1');
  });

  it('rejects a caller with NO client scope (NO_CLIENT_SCOPE)', async () => {
    const s = new SchoolDataService(mockPool([]) as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue(null);
    await expect(s.uploadOwnStudentPhoto(vendor as any, 's1', { data_base64: 'QQ==', mime: 'image/jpeg', filename: 'me.jpg' }))
      .rejects.toMatchObject({ response: { code: 'NO_CLIENT_SCOPE' } });
  });

  it('rejects a role OUTSIDE the upload set (vendor / driver) with 403', async () => {
    await expect(svc.uploadOwnStudentPhoto(vendor as any, 's1', { data_base64: 'QQ==', mime: 'image/jpeg', filename: 'me.jpg' }))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    await expect(svc.uploadOwnStudentPhoto(driver as any, 's1', { data_base64: 'QQ==', mime: 'image/jpeg', filename: 'me.jpg' }))
      .rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
  });

  it('rejects a FOREIGN-school student with 404 STUDENT_NOT_FOUND', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students WHERE id = $1') ? [] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    await expect(s.uploadOwnStudentPhoto(student as any, 'sX', { data_base64: 'QQ==', mime: 'image/jpeg', filename: 'me.jpg' }))
      .rejects.toMatchObject({ status: 404, response: { code: 'STUDENT_NOT_FOUND' } });
  });

  it('a student uploads for their OWN-school student: photo_asset inserted, review APPROVED (no gate), source self_upload', async () => {
    const pool = mockPool([
      (sql, params) => {
        if (sql.includes('FROM students WHERE id = $1')) return [{ id: 's1', admission_no: 'A1', client_id: 'c1' }];
        if (sql.includes('JOIN users u ON u.id = $3')) return [{ one: 1 }]; // own-record gate: student's own row
        if (sql.includes('INSERT INTO photo_assets')) {
          captured.push({ sql, params });
          return [{ id: 'ph1', original_url: 'uploads/abc.jpg', match_key: 'A1', review_status: 'approved' }];
        }
        return undefined;
      },
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    const r = await s.uploadOwnStudentPhoto(student as any, 's1', { data_base64: 'QQ==', mime: 'image/jpeg', filename: 'me.jpg' });
    expect(r.data.id).toBe('ph1');
    expect(r.data.review_status).toBe('approved');
    expect(r.data.processing).toBe(true);
    const ins = captured[0];
    expect(ins.sql).toContain('INSERT INTO photo_assets');
    expect(ins.sql).toContain("'self_upload'"); // source literal
    expect(ins.sql).toContain("'approved'");    // review_status — OWNER RULING: no review gate
    expect(ins.params[0]).toBe('c1');            // client = caller's own school
    expect(ins.params[1]).toMatch(/^uploads\//); // original_url = saved file
    expect(ins.params[2]).toBe('A1');            // match_key = student admission
  });

  it('a PRINCIPAL (school_admin) may upload — the principal app popup photo route', async () => {
    const pool = mockPool([
      (sql) => {
        if (sql.includes('FROM students WHERE id = $1')) return [{ id: 's1', admission_no: 'A1', client_id: 'c1' }];
        if (sql.includes('INSERT INTO photo_assets')) {
          return [{ id: 'ph2', original_url: 'uploads/p.png', match_key: 'A1', review_status: 'approved' }];
        }
        return undefined;
      },
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    const r = await s.uploadOwnStudentPhoto(principal as any, 's1', { data_base64: 'QQ==', mime: 'image/png', filename: 'p.png' });
    expect(r.data.id).toBe('ph2');
    expect(r.data.review_status).toBe('approved');
    expect(r.data.reviewStatus).toBe('approved');
    expect(r.data.url).toContain('/media/photos/');
  });

  it('SELF-SERVICE scope: a student / parent may not write ANOTHER child\'s photo (404, no insert)', async () => {
    let inserts = 0;
    const pool = mockPool([
      (sql) => {
        if (sql.includes('FROM students WHERE id = $1')) return [{ id: 's2', admission_no: 'A2', client_id: 'c1' }];
        if (sql.includes('JOIN users u ON u.id = $3')) return []; // NOT this caller's own record / ward
        if (sql.includes('INSERT INTO photo_assets')) { inserts++; return [{ id: 'ph3' }]; }
        return undefined;
      },
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    await expect(s.uploadOwnStudentPhoto(student as any, 's2', { data_base64: 'QQ==', mime: 'image/png', filename: 'p.png' }))
      .rejects.toMatchObject({ status: 404, response: { code: 'STUDENT_NOT_FOUND' } });
    await expect(s.uploadOwnStudentPhoto(parent as any, 's2', { data_base64: 'QQ==', mime: 'image/png', filename: 'p.png' }))
      .rejects.toMatchObject({ status: 404, response: { code: 'STUDENT_NOT_FOUND' } });
    expect(inserts).toBe(0);
  });

  it('rejects a base64 payload that is empty/not valid base64 with VALIDATION', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students WHERE id = $1') ? [{ id: 's1', admission_no: 'A1', client_id: 'c1' }] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    await expect(s.uploadOwnStudentPhoto(parent as any, 's1', { data_base64: '!!!', mime: 'image/jpeg', filename: 'me.jpg' }))
      .rejects.toMatchObject({ response: { code: 'VALIDATION' } });
  });
});

describe('SchoolDataController — route permission/scope gates (§3.8 privacy leak)', () => {
  // Lock the route-level decorators so the school READ + WRITE gates cannot be
  // silently dropped (the guard chain is the enforcement; the metadata is the contract).
  const P = 'edumid:permission';
  const S = 'edumid:scope';

  it('school READ routes carry the required permission keys (no more scope=client no-key)', () => {
    const m = (name: string) => Reflect.getMetadata(P, SchoolDataController.prototype[name]);
    expect(m('students')).toBe('student.view');
    expect(m('reports')).toBe('report.view_scoped');
    expect(m('teachers')).toBe('staff.view');
    expect(m('staff')).toBe('staff.view');
    expect(m('proofs')).toBe('proof.review');
  });

  it('school WRITE routes carry action keys (create/edit/soft_delete/photo)', () => {
    expect(Reflect.getMetadata(P, SchoolDataController.prototype.createStudent)).toBe('student.create');
    expect(Reflect.getMetadata(P, SchoolDataController.prototype.updateStudent)).toBe('student.edit');
    expect(Reflect.getMetadata(P, SchoolDataController.prototype.deleteStudent)).toBe('student.soft_delete');
    expect(Reflect.getMetadata(P, SchoolDataController.prototype.uploadStudentPhoto)).toBe('student.photo.upload');
  });

  it('all gated school routes are client-scoped (tenant isolation preserved)', () => {
    for (const name of ['students', 'reports', 'teachers', 'staff', 'proofs', 'createStudent', 'updateStudent', 'deleteStudent', 'uploadStudentPhoto']) {
      expect(Reflect.getMetadata(S, SchoolDataController.prototype[name])).toBe('client');
    }
  });
});
