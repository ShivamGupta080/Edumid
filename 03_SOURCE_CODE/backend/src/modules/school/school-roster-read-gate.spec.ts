import { ForbiddenException } from '@nestjs/common';
import { SchoolDataService } from './school-data.service';

/**
 * D-105(b) UNIT tier — `GET /school/students` and `GET /school/teachers|staff`
 * had NO service role gate: they were closed to student / parent / driver only
 * because those roles happen to hold no `student.view` / `staff.view` permission
 * row. A permission is a KEY, not a ROLE gate — the next grant (or the existing
 * `staff.view` grant to teacher/staff) re-opens the whole school roster.
 *
 * Pins:
 *  • students()  — allow-list = the real callers (authority set + teacher + staff;
 *                  teacher `teacher_screens.dart:893`, staff `staff_screens.dart:531,965,1168`).
 *  • roleUsers() — the same measured consumer set: web `/school/team`
 *                  (`team/page.tsx:39`) whitelists `school_admin, principal,
 *                  teacher, staff`; mobile has ZERO teacher/staff callers.
 *  • Every refusal is 403 `NOT_AUTHORISED` thrown BEFORE any pool query (403 outranks
 *    any id/existence probe, and a refused caller never touches the DB).
 *  • `super_admin` (Owner) still passes via the isSuperAdmin() bypass — the Owner app
 *    is a shipped caller of both reads (`owner_screens.dart:344,562,2151,2217`).
 */
describe('SchoolDataService roster/directory read gates (D-105b)', () => {
  const codeOf = async (p: Promise<unknown>): Promise<string> => {
    try {
      await p;
      return 'NO_THROW';
    } catch (e: any) {
      return e?.response?.code ?? e?.message ?? '';
    }
  };

  function mockPool() {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      if (sql.includes('FROM students s')) {
        return { rows: [{ id: 's1', admission_no: 'A1', full_name: 'Roster Child', roll_no: 1, status: 'active', class_id: null, class_name: null, print_release_status: 'not_sent', gender: 'F', guardian: 'G', blood_group: 'O+', photo_uploaded: false, proof_approved: false, delivered_to_school: false, school_receipt_confirmed: false, father_name: 'Rajesh Kumar', mother_name: 'Neha Kumar', dob: '2014-05-15', parent_mobile: '9876500004', address: '12 MG Road', phone: null }], rowCount: 1 };
      }
      if (sql.includes('FROM users u')) {
        return { rows: [{ id: 'u1', full_name: 'Team Member', email: 't@x', phone: '9', status: 'active', profile: {}, assigned_classes: [] }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query, calls, pool: { query, connect: jest.fn() } as any };
  }

  function svc() {
    const m = mockPool();
    const s = new SchoolDataService(m.pool);
    // Stub only the tenant resolver — the one seam a unit spec must not exercise.
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['client-1']);
    (s as any).campusFilter = jest.fn().mockReturnValue({ clause: ' AND client_id = $1', params: ['client-1'] });
    return { s, m };
  }

  const user = (role: string) => ({ sub: `user-${role}`, role, vendor: null, client: 'client-1' }) as any;

  it('students(): student / parent / driver are refused 403 with ZERO queries', async () => {
    for (const role of ['student', 'parent', 'driver']) {
      const { s, m } = svc();
      const code = await codeOf(s.students(user(role), false));
      expect(code).toBe('NOT_AUTHORISED');
      expect(m.query).not.toHaveBeenCalled();
    }
  });

  it('students(): teacher and staff keep the roster (their shipped callers read it)', async () => {
    for (const role of ['teacher', 'staff']) {
      const { s } = svc();
      const res: any = await s.students(user(role), false);
      expect(res.data).toHaveLength(1);
      expect(res.data[0].fullName).toBe('Roster Child');
    }
  });

  it('students(): the school-office set keeps the roster; Owner bypasses', async () => {
    for (const role of ['school_admin', 'super_principal', 'admin', 'vice_principal', 'school_coordinator', 'super_admin']) {
      const { s } = svc();
      const res: any = await s.students(user(role), false);
      expect(res.data).toHaveLength(1);
    }
  });

  it('roleUsers(): student / parent / driver are refused 403 with ZERO queries', async () => {
    for (const role of ['student', 'parent', 'driver']) {
      const { s, m } = svc();
      const code = await codeOf(s.roleUsers(user(role), 'teacher'));
      expect(code).toBe('NOT_AUTHORISED');
      expect(m.query).not.toHaveBeenCalled();
    }
  });

  it('roleUsers(): teacher and staff keep the directory (web /school/team whitelists them)', async () => {
    for (const role of ['teacher', 'staff']) {
      const { s } = svc();
      const res: any = await s.roleUsers(user(role), 'teacher');
      expect(res.data).toHaveLength(1);
    }
  });

  it('roleUsers(): the school-office set keeps the directory; Owner bypasses', async () => {
    for (const role of ['school_admin', 'super_principal', 'admin', 'vice_principal', 'school_coordinator', 'super_admin']) {
      const { s } = svc();
      const res: any = await s.roleUsers(user(role), 'teacher');
      expect(res.data).toHaveLength(1);
      expect(res.data[0].fullName).toBe('Team Member');
    }
  });

  it('the refusal is a ForbiddenException (403), not a 404 or a silent empty list', async () => {
    const { s } = svc();
    await expect(s.roleUsers(user('parent'), 'staff')).rejects.toBeInstanceOf(ForbiddenException);
  });

  /**
   * OWNER AUDIT 2026-12-20 — P1-1: the Principal's detailed student card showed
   * "—" for father/mother/DOB/parent mobile/address because the roster row did
   * not carry them. They are now projected for the school-OFFICE set (+ Owner)
   * and stay ABSENT for teacher/staff (the D-105(b) masking is unchanged).
   */
  it('students(): the guardian contact block is projected for the school-office set only (P1-1)', async () => {
    const pii = ['fatherName', 'motherName', 'dateOfBirth', 'parentMobile', 'address', 'phone'];

    for (const role of ['school_admin', 'super_principal', 'admin', 'vice_principal', 'school_coordinator', 'super_admin']) {
      const { s } = svc();
      const res: any = await s.students(user(role), false);
      expect(res.data[0]).toMatchObject({
        fatherName: 'Rajesh Kumar',
        motherName: 'Neha Kumar',
        dateOfBirth: '2014-05-15',
        parentMobile: '9876500004',
        address: '12 MG Road',
      });
    }

    for (const role of ['teacher', 'staff']) {
      const { s } = svc();
      const res: any = await s.students(user(role), false);
      for (const key of pii) expect(key in res.data[0]).toBe(false);
      // the masked fields the roster always carried are untouched
      expect(res.data[0].guardian).toBe('G');
    }
  });
});
