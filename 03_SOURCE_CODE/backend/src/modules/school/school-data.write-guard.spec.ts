import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SchoolDataService } from './school-data.service';

/**
 * TASK-1 WRITE-GUARD specs (owner permission spec, 2026-12-14).
 *
 * The school write surface was previously gated ONLY by @RequireScope('client')
 * + campus isolation — so ANY client-scoped role (including Student / Parent /
 * Staff / Teacher) could call createClass, createRoleUser (create teacher/
 * staff), createNotice, updateComplaintStatus, setTeacherClasses, etc. This
 * spec locks in the new SERVICE-level role gates (assertAdminManage /
 * assertAdminOrCoordinator) that close those holes:
 *
 *  • ADMIN_MANAGE (Principal / Super Principal / Owner [+ admin]): createRoleUser,
 *    createClass, updateClass, deleteClass, restoreClass, setTeacherClasses.
 *  • ADMIN_OR_COORDINATOR (+ Vice Principal / Coordinator): assignStudents,
 *    createNotice, updateComplaintStatus.
 *
 * Owner permission spec (verbatim):
 *  - Principal/Super Principal/Owner manage users, classes, members, notices.
 *  - Vice Principal = Coordinator: edit students, notices, complaint updates,
 *    send for printing, approve teacher-fault corrections. NO user/class
 *    management.
 *  - Teacher (assigned classes only): mark attendance, approve class
 *    corrections, send for printing, request reprint. NO student/class/user
 *    management.
 *  - Staff: send for printing only.
 *  - Student, Parent: own record + own requests only.
 *
 * Coverage:
 *  • Forbidden-role 403 for every gated write × every role outside the allowed
 *    set (incl. Student, Parent, Staff, Teacher — the reported holes).
 *  • Allowed-role succeeds (Principal / Super Principal / Owner; + VP /
 *    Coordinator on the coordinator-gated set).
 *  • Another school / campus is refused (NOT_IN_CAMPUS_SCOPE / empty-not-leak).
 */
describe('SchoolDataService write-guards (TASK-1)', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ? r.rows.length : 0) };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query, calls, pool: { query, connect: jest.fn() } as any };
  }

  /**
   * Campus-resolution handlers for ALL three management role shapes, so the
   * success-path tests pass the write-campus resolver for:
   *   - school_admin / single-campus → clients WHERE id=$1 (resolveClient)
   *   - super_principal → user_campuses WHERE user_id=$1
   *   - super_admin → clients WHERE deleted_at IS NULL (platform-wide)
   * plus the createClass project/class inserts.
   */
  function campusHandlers(): Handler[] {
    return [
      (sql: string, p: any[]) => sql.includes('FROM user_campuses WHERE user_id') ? { rows: [{ client_id: 'client-1' }] } : undefined,
      (sql: string) => (sql.includes('FROM clients WHERE deleted_at IS NULL') && !sql.includes('id = $1')) ? { rows: [{ id: 'client-1' }, { id: 'client-2' }] } : undefined,
      (sql: string, p: any[]) => sql.includes('FROM clients WHERE id = $1 AND deleted_at IS NULL') ? { rows: [{ id: p[0] }] } : undefined,
      (sql: string, p: any[]) => sql.includes('name, school_code FROM clients') ? { rows: [{ id: p[0], name: 'School A', school_code: 'AAA' }] } : undefined,
      (sql: string) => sql.includes('FROM projects WHERE client_id') ? { rows: [] } : undefined,
      (sql: string) => sql.includes('INSERT INTO projects') ? { rows: [{ id: 'proj-1' }] } : undefined,
      (sql: string) => sql.includes('INSERT INTO classes') ? { rows: [{ id: 'class-1', name: 'Class 1', class_scope: null }] } : undefined,
    ];
  }

  const principal = { sub: 'user-p', role: 'school_admin', vendor: null, client: 'client-1' };
  const superPrincipal = { sub: 'user-sp', role: 'super_principal', vendor: null, client: 'client-1' };
  const owner = { sub: 'user-owner', role: 'super_admin', vendor: null, client: 'client-1' };
  const admin = { sub: 'user-admin', role: 'admin', vendor: null, client: null };
  const vp = { sub: 'user-vp', role: 'vice_principal', vendor: null, client: 'client-1' };
  const coordinator = { sub: 'user-co', role: 'school_coordinator', vendor: null, client: 'client-1' };
  const teacher = { sub: 'user-t', role: 'teacher', vendor: null, client: 'client-1' };
  const staff = { sub: 'user-staff', role: 'staff', vendor: null, client: 'client-1' };
  const student = { sub: 'user-stu', role: 'student', vendor: null, client: 'client-1' };
  const parent = { sub: 'user-par', role: 'parent', vendor: null, client: 'client-1' };
  const driver = { sub: 'user-drv', role: 'driver', vendor: null, client: 'client-1' };

  /** Non-school / non-authority roles that must be 403 on an ADMIN_MANAGE write. */
  const adminManageForbidden = [vp, coordinator, teacher, staff, student, parent, driver];
  /** Roles forbidden on an ADMIN_OR_COORDINATOR write (VP/Coordinator ARE allowed). */
  const coordinatorForbidden = [teacher, staff, student, parent, driver];

  const dto = { campusId: 'client-1', name: 'Class 1', classScope: null } as any;

  describe('ADMIN_MANAGE gates (user/class/member management)', () => {
    const cases: [string, (svc: SchoolDataService, u: any) => Promise<any>][] = [
      ['createRoleUser', (s, u) => s.createRoleUser(u, 'teacher', { campusId: 'client-1', fullName: 'A', email: 'a@x.com', phone: '9000000000', password: 'x' } as any)],
      ['createClass', (s, u) => s.createClass(u, dto)],
      ['updateClass', (s, u) => s.updateClass(u, 'class-1', dto)],
      ['deleteClass', (s, u) => s.deleteClass(u, 'class-1')],
      ['restoreClass', (s, u) => s.restoreClass(u, 'class-1')],
      ['setTeacherClasses', (s, u) => s.setTeacherClasses(u, 'teacher-1', { classIds: ['class-1'] } as any)],
    ];

    it.each(cases)('%s — every non-management role is 403 NOT_AUTHORISED (incl. Student/Parent/Staff/Teacher/VP/Coordinator)', async (_name, fn) => {
      const { pool } = mockPool();
      const svc = new SchoolDataService(pool);
      for (const u of adminManageForbidden) {
        await expect(fn(svc, u)).rejects.toThrow(ForbiddenException);
      }
    });

    it.each(cases)('%s — Principal / Super Principal / Owner pass the gate (no NOT_AUTHORISED)', async (_name, fn) => {
      const { pool } = mockPool(campusHandlers());
      const svc = new SchoolDataService(pool);
      for (const u of [principal, superPrincipal, owner]) {
        try {
          await fn(svc, u);
        } catch (e: any) {
          expect(e).not.toBeInstanceOf(ForbiddenException);
        }
      }
    });
  });

  describe('ADMIN_OR_COORDINATOR gates (student edit / notices / complaints)', () => {
    const cases: [string, (svc: SchoolDataService, u: any) => Promise<any>][] = [
      ['assignStudents', (s, u) => s.assignStudents(u, { studentIds: ['stu-1'], classId: 'class-1' } as any)],
      ['createNotice', (s, u) => s.createNotice(u, { campusId: 'client-1', title: 'Hi' } as any)],
      ['updateComplaintStatus', (s, u) => s.updateComplaintStatus(u, 'comp-1', { status: 'resolved' } as any)],
    ];

    it.each(cases)('%s — Teacher/Staff/Student/Parent/Driver are 403 NOT_AUTHORISED', async (_name, fn) => {
      const { pool } = mockPool();
      const svc = new SchoolDataService(pool);
      for (const u of coordinatorForbidden) {
        await expect(fn(svc, u)).rejects.toThrow(ForbiddenException);
      }
    });

    it.each(cases)('%s — VP and Coordinator pass the gate (allowed set)', async (_name, fn) => {
      const { pool } = mockPool();
      const svc = new SchoolDataService(pool);
      for (const u of [vp, coordinator]) {
        try {
          await fn(svc, u);
        } catch (e: any) {
          expect(e).not.toBeInstanceOf(ForbiddenException);
        }
      }
    });
  });

  describe('createClass success + tenant isolation', () => {
    it('Principal creates a class on its OWN campus → succeeds', async () => {
      const { pool } = mockPool(campusHandlers());
      const svc = new SchoolDataService(pool);
      const res = await svc.createClass(principal, { campusId: 'client-1', name: 'Class 1' });
      expect(res.data.id).toBe('class-1');
    });

    it('Principal targets ANOTHER school (foreign campus) → 403 NOT_IN_CAMPUS_SCOPE', async () => {
      const { pool } = mockPool(campusHandlers());
      const svc = new SchoolDataService(pool);
      await expect(svc.createClass(principal, { campusId: 'client-2', name: 'Class 1' })).rejects.toMatchObject({
        status: 403,
        response: { code: 'NOT_IN_CAMPUS_SCOPE' },
      });
    });

    it('Owner (super_admin) creates on any campus → succeeds', async () => {
      const { pool } = mockPool(campusHandlers());
      const svc = new SchoolDataService(pool);
      const res = await svc.createClass(owner, { campusId: 'client-2', name: 'Class 2' });
      expect(res.data.id).toBe('class-1');
    });

    it('A school with no client scope is refused (empty-not-leak)', async () => {
      const { pool } = mockPool([
        (sql: string) => sql.includes('FROM clients WHERE id = $1 AND deleted_at IS NULL') ? { rows: [] } : undefined,
      ]);
      const svc = new SchoolDataService(pool);
      const ghost = { sub: 'u', role: 'school_admin', vendor: null, client: 'no-such-client' };
      await expect(svc.createClass(ghost, { campusId: 'no-such-client', name: 'C' })).rejects.toThrow(NotFoundException);
    });
  });

  /**
   * D-84 (security, D-82 class): GET /school/reports returns a SCHOOL-WIDE rollup
   * (students per class, per-class present/absent/total, the whole teacher
   * roster) and was reachable by every `report.view_scoped` holder — including
   * teacher and staff, whose grant is named SCOPED. The service now gates the
   * ROLE (ADMIN_OR_COORDINATOR set) BEFORE any query.
   */
  describe('D-84 — the school-wide REPORT read is role-gated (deny before any query)', () => {
    it('teacher / staff / student / parent / driver → 403 NOT_AUTHORISED with ZERO queries', async () => {
      for (const u of [teacher, staff, student, parent, driver]) {
        const { pool, calls } = mockPool(campusHandlers());
        const svc = new SchoolDataService(pool);
        await expect(svc.reports(u as any)).rejects.toMatchObject({
          status: 403,
          response: { code: 'NOT_AUTHORISED' },
        });
        // The gate is the FIRST statement: no tenant resolve, no aggregate query.
        expect(calls.length).toBe(0);
      }
    });

    it('the export door carries the same gate and denies before any query', async () => {
      for (const u of [teacher, staff]) {
        const { pool, calls } = mockPool(campusHandlers());
        const svc = new SchoolDataService(pool);
        await expect(svc.exportReports(u as any, 'csv')).rejects.toMatchObject({
          status: 403,
          response: { code: 'NOT_AUTHORISED' },
        });
        expect(calls.length).toBe(0);
      }
    });

    it('the tracking exception queue carries the same gate and denies before any query', async () => {
      for (const u of [teacher, staff]) {
        const { pool, calls } = mockPool(campusHandlers());
        const svc = new SchoolDataService(pool);
        await expect(svc.trackingExceptions(u as any)).rejects.toMatchObject({
          status: 403,
          response: { code: 'NOT_AUTHORISED' },
        });
        expect(calls.length).toBe(0);
      }
    });

    it('Principal / Super Principal / Owner / Vice Principal / Coordinator keep the school-wide read', async () => {
      for (const u of [principal, superPrincipal, owner, vp, coordinator]) {
        const { pool, calls } = mockPool(campusHandlers());
        const svc = new SchoolDataService(pool);
        const res = await svc.reports(u as any);
        expect(res.data.groups).toBeDefined();
        expect(Array.isArray(res.data.groups.student)).toBe(true);
        expect(Array.isArray(res.data.groups.attendance)).toBe(true);
        expect(Array.isArray(res.data.groups.teacher)).toBe(true);
        expect(calls.length).toBeGreaterThan(0);
      }
    });
  });

  /**
   * D-86 (security, D-84/D-85 class): GET /school/overview had NO permission
   * decorator and NO role gate — every client-scoped token read the school's
   * dashboard aggregate. The allow-list is derived from the caller matrix and
   * includes `teacher` (its data-home reads the school name).
   */
  describe('D-86 — the school dashboard is role-gated (deny before any query)', () => {
    it('student / parent / driver / staff → 403 NOT_AUTHORISED with ZERO queries', async () => {
      for (const u of [student, parent, driver, staff]) {
        const { pool, calls } = mockPool(campusHandlers());
        const svc = new SchoolDataService(pool);
        await expect(svc.overview(u as any)).rejects.toMatchObject({
          status: 403,
          response: { code: 'NOT_AUTHORISED' },
        });
        expect(calls.length).toBe(0);
      }
    });

    it('Principal / Super Principal / Owner / VP / Coordinator AND the teacher keep the dashboard', async () => {
      for (const u of [principal, superPrincipal, owner, vp, coordinator, teacher]) {
        const { pool } = mockPool(campusHandlers());
        const svc = new SchoolDataService(pool);
        const res = await svc.overview(u as any);
        expect(res.data.counts).toBeDefined();
      }
    });
  });

  /**
   * D-104 (security, the D-84/D-85/D-86/D-101 class): `GET /school/settings`
   * carried `@RequireScope('client')` and NOTHING else, and `schoolSettings()`
   * applied no role gate — so student / parent / teacher / staff / coordinator /
   * driver read the school's D8 parent+student channel toggles. The allow-list is
   * the WRITE audience (`settings.manage` → school_admin / super_principal /
   * admin / super_admin), aliased to ADMIN_MANAGE_ROLES so the two cannot drift.
   */
  describe('D-104 — the D8 channel settings read is role-gated (deny before any query)', () => {
    it('teacher / staff / VP / Coordinator / student / parent / driver → 403 NOT_AUTHORISED with ZERO queries', async () => {
      for (const u of [teacher, staff, vp, coordinator, student, parent, driver]) {
        const { pool, calls } = mockPool(campusHandlers());
        const svc = new SchoolDataService(pool);
        await expect(svc.schoolSettings(u as any)).rejects.toMatchObject({
          status: 403,
          response: { code: 'NOT_AUTHORISED' },
        });
        // The gate is the FIRST statement: no campus resolve, no settings query.
        expect(calls.length).toBe(0);
      }
    });

    it('Principal / Super Principal / Owner / platform admin keep the toggle read (defaults ON when no row exists)', async () => {
      for (const u of [principal, superPrincipal, owner, admin]) {
        const { pool, calls } = mockPool(campusHandlers());
        const svc = new SchoolDataService(pool);
        const res = await svc.schoolSettings(u as any);
        expect(res.data.parents).toEqual({ photo_upload: true, correction: true });
        expect(res.data.students).toEqual({ photo_upload: true, correction: true });
        expect(calls.length).toBeGreaterThan(0);
      }
    });
  });
});
