import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Pool } from 'pg';
import { provisionStudentLogin, nextAdmissionNo, dobToPassword } from '../../common/student-login.util';
import * as argon2 from 'argon2';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { D8_SETTINGS, clientSettingEnabled, upsertClientSetting } from '../settings/settings.service';
import { CardEventsService } from './card-events.service';
import { FormSettingsService } from '../forms/form-settings.service';
import { mintIdentityToken, tokenHash } from '../student-identity/card-token';
import { mediaPhotoUrl } from '../photos/media-url';
import { currentStudentPhoto } from '../photos/student-photo';
import { PushService } from '../push/push.service';

/** Postgres unique-violation → 409 (email/phone/admission_no). */
function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

/** Complaints lifecycle (contract §6): open → resolved / closed; escalated = SLA-escalated (C44). */
const COMPLAINT_STATUSES = ['open', 'resolved', 'closed', 'escalated'] as const;

/**
 * Roles allowed to create/edit/soft-delete school students (matrix §6 / §3.2):
 * Principal(school_admin), super_principal, vice_principal, school_coordinator,
 * teacher. A bare client role (Student/Parent/Staff/Driver) is NOT on this set —
 * the roster-write surface is school-authority only (closes the §3.2 over-grant).
 * `super_admin` is bypassed separately (C1).
 */
const SCHOOL_AUTHORITY_ROLES = ['school_admin', 'super_principal', 'vice_principal', 'school_coordinator', 'teacher'] as const;

/**
 * TASK-1 write-guard role sets (owner permission spec, 2026-12-14). Backend
 * enforcement is the truth; the app only hides/disables.
 *  - ADMIN_MANAGE: Principal / Super Principal / Owner [+ platform admin].
 *    Manages users, classes, members, notices, attendance override, proof
 *    sign-off, reprint approval, export, checkout.
 *  - ADMIN_OR_COORDINATOR: + Vice Principal / Coordinator (student edit,
 *    notices, complaint updates, send-for-printing).
 *  - SEND_PRINT: adds Teacher + Staff (send for printing only).
 * `super_admin` (Owner) bypasses via isSuperAdmin() in every gate.
 */
const ADMIN_MANAGE_ROLES = ['school_admin', 'super_principal', 'admin'] as const;
const ADMIN_OR_COORDINATOR_ROLES = ['school_admin', 'super_principal', 'admin', 'vice_principal', 'school_coordinator'] as const;
/**
 * D-86: readers of the school DASHBOARD (`GET /school/overview` — counts,
 * attendanceToday, pendingProofs, principal name). Every caller in the mobile
 * apps is here: the principal/VP shell, the Owner, the Coordinator, the Super
 * Principal and the TEACHER data-home (which reads the school NAME). Student,
 * parent, driver and staff have no caller — the student screen honest-blocks the
 * row (`student_screens.dart:1197`) — so they are the leak this closes.
 */
const SCHOOL_OVERVIEW_ROLES = [...ADMIN_OR_COORDINATOR_ROLES, 'teacher'] as const;
/**
 * D-101: readers of the school CLASS LIST (`GET /school/classes` — class names +
 * per-class `studentCount`). Derived from the real consumers, not assumed: the
 * principal app/forms/members/ops screens, the principal+VP shell
 * (`school_app.dart:456`), the Coordinator, the Owner, the TEACHER
 * (`teacher_app.dart:295`, `teacher_ops.dart:68,2155`, `teacher_screens.dart:1328` — class
 * pickers) and STAFF
 * (`staff_screens.dart:534` — a class count on the landing). Student / parent /
 * driver have ZERO callers, so those three are the leak this closes — a blanket
 * school-authority gate would instead break the teacher and staff home screens.
 */
const SCHOOL_CLASSES_ROLES = [...ADMIN_OR_COORDINATOR_ROLES, 'teacher', 'staff'] as const;
/**
 * D-105(b): readers of the school module's PEOPLE reads — the student ROSTER
 * (`GET /school/students`) and the teacher/staff DIRECTORY
 * (`GET /school/teachers|staff`). Both routes are `@RequireScope('client')` +
 * `@RequirePermission('student.view'|'staff.view')`, and a permission KEY is not
 * a role gate: `student.view` is ALSO held by `field_executive` and
 * `vendor_staff` today (they fail the client-scope guard, not the role), and
 * `staff.view` by `teacher` and `staff`, so the next grant re-opens a school-wide
 * read — the D-84/D-85/D-86/D-101/D-104 class.
 *
 * Set = the MEASURED consumer matrix, not a guess:
 *  • mobile — principal (app/extras/members/notice_compose), the principal+VP
 *    shell `school_app.dart:189,450`, coordinator, owner, sp, STAFF
 *    (`staff_screens.dart:531,965,1168`) and TEACHER (`teacher_screens.dart:893`)
 *    read the roster; coordinator, owner and principal read the directory.
 *  • web — `school/students/page.tsx` and `school/team/page.tsx` both whitelist
 *    `school_admin, principal, teacher, staff`.
 * Student / parent / driver have ZERO callers of either read.
 *
 * Aliased to SCHOOL_CLASSES_ROLES rather than re-declared so the two sets cannot
 * drift (the D-92/D-104 lesson). NOTE the coupling is BIDIRECTIONAL: adding a
 * role here for a class-picker reason widens the roster/directory too (child PII),
 * so re-measure both caller sets before changing either. `super_admin` is
 * admitted by the isSuperAdmin() bypass, not by this list.
 * Whether teacher/staff SHOULD see the whole-school roster + staff directory is a
 * product question filed as OWNER REVIEW D-105(c) — narrowing it needs the web
 * console + mobile callers changed together, so it is not decided here.
 */
const SCHOOL_ROSTER_READ_ROLES = SCHOOL_CLASSES_ROLES;
/**
 * Owner audit 2026-12-20 (P1-1): the roster row carries the guardian contact
 * block (fatherName / motherName / dateOfBirth / parentMobile / address / phone)
 * for the school-OFFICE set only — the Principal's detailed student card showed
 * "—" for all of them. Teacher and staff keep the masked roster row: the child
 * PII that D-105(b) closed must not leak back through this projection, and the
 * class-scoped teacher surfaces read their own class anyway.
 */
const ROSTER_PII_ROLES = ADMIN_OR_COORDINATOR_ROLES;
/**
 * D-104: readers of the school D8 CHANNEL SETTINGS (`GET /school/settings`).
 * The same audience as the WRITE (`PATCH /school/settings` carries
 * `@RequirePermission('settings.manage')`, held on the live grant table by
 * school_admin / super_principal / admin / super_admin — NOT by vice_principal,
 * school_coordinator, teacher or staff). Aliased to ADMIN_MANAGE_ROLES rather
 * than re-declared so the two sets cannot drift (the D-92 lesson);
 * `super_admin` is admitted by the isSuperAdmin() bypass, not by this list.
 */
const SCHOOL_SETTINGS_ROLES = ADMIN_MANAGE_ROLES;
const SEND_PRINT_ROLES = ['school_admin', 'super_principal', 'admin', 'vice_principal', 'school_coordinator', 'teacher', 'staff'] as const;

/**
 * Who may upload a student's photo (matrix §3.7 "Popup photo upload").
 *
 * OWNER RULING (2026-12-20): photo upload is a TENANT-WIDE school action with
 * NO review gate — "jab teacher photo upload karega to wo usko turant dikhegi,
 * koi review gate nahi … same photo kahi se bhi upload ho across the tenant
 * visible hogi". So every school-side role that touches the roster is on this
 * set (teacher/staff added; migration 0078 grants the permission key), and the
 * upload lands `review_status='approved'` + `students.photo_asset_id` in the
 * SAME request.
 *
 * The route is `POST /school/students/:id/photo` (client scope) PLUS the D8-gated
 * self-service channel for the student/parent own-profile flow. The
 * self-service pair is restricted to the caller's OWN record in
 * `uploadOwnStudentPhoto` (a student only their own row via `students.user_id`,
 * a parent only their OWN ward via `parent_user_id` / the shared guardian
 * phone), and a teacher only their own assigned class. A role outside this set
 * is refused 403 NOT_AUTHORISED.
 */
const PHOTO_UPLOAD_ROLES = [
  'student', 'parent',
  'school_admin', 'super_principal', 'vice_principal', 'school_coordinator',
  'teacher', 'staff',
] as const;
/** The subset of PHOTO_UPLOAD_ROLES that is own-record (self-service) only. */
const SELF_SERVICE_PHOTO_ROLES = ['student', 'parent'] as const;
/** The subset gated by the Principal's D8 `parents/students.photo_upload` toggle. */
const D8_GATED_PHOTO_ROLES = ['student', 'parent'] as const;

/**
 * School-side roles that may release a student's ID-card data for printing
 * (owner §20.8 / D8: teacher, staff, or above — VP / Principal; + Super
 * Principal as Principal-equivalent per §20.6). The vendor card build is denied
 * until one of these roles sends the student for printing.
 */
const SEND_FOR_PRINTING_ROLES = ['teacher', 'staff', 'vice_principal', 'school_coordinator', 'school_admin', 'super_principal'] as const;

/**
 * OWNER RULE (2026-12-20) — who may release an INCOMPLETE record with written
 * clarifications: "principal, vice principal, co-ordinator bhej sakte hain, par
 * har blank required field ke liye clarification dena hoga".
 * school_admin = Principal, super_principal = Super Principal (Principal-
 * equivalent, §20.6), vice_principal = Vice Principal, school_coordinator =
 * Co-ordinator. `admin` is the platform admin; `super_admin` (Owner) is admitted
 * by the isSuperAdmin() bypass. Everything else that can reach send-print
 * (teacher, staff) is NON-authority: rule 1 blocks the release outright.
 * These are the EXISTING role names in this codebase — no new role invented.
 */
const PRINT_CLARIFICATION_AUTHORITY_ROLES = [
  'school_admin', 'super_principal', 'vice_principal', 'school_coordinator', 'admin',
] as const;

/**
 * Client-scoped school data for SCHOOL roles (Principal=school_admin,
 * vice_principal, super_principal). Every query is scoped to the caller's OWN
 * school via the `client` claim on the verified token (never a body/query id —
 * tenant isolation, C59/C-1). Read-only projections; PII is limited to guardian
 * NAME + bloodGroup (C28/§15.4 — no parent phone/address/DOB).
 *
 * Data-layer notes:
 *  • `attendanceToday` is null — there is NO `attendance` table yet; we do not
 *    invent one.
 *  • `counts.classes` is a real count of the caller's school's active classes
 *    (project-scoped, deleted excluded) — never a hardcoded 0.
 */
@Injectable()
export class SchoolDataService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    /**
     * BW3 — append-only card history writer. Optional so the existing unit
     * specs (which construct the service with a mocked pool only) keep working;
     * the Nest module always injects the real global CardEventsService.
     */
    private readonly cardEvents?: CardEventsService,
    /**
     * FORM SETTINGS — the tenant's single source of truth (owner ruling
     * 2026-12-19). The card payload route reads the school's `show:true` set.
     * Optional so the existing unit specs (mocked pool only) keep working.
     */
    @Optional() private formSettings?: FormSettingsService,
    /**
     * PUSH INFRASTRUCTURE (owner-approved "A+B", 2026-12-20) — the voice-call
     * fan-out after a notice is published. Optional so the existing unit specs
     * (mocked pool only) keep constructing the service; the Nest module injects
     * the real PushService (SchoolModule imports PushModule).
     */
    @Optional() private pushService?: PushService,
  ) {}

  /** The Form Settings service, lazily built over the same pool (spec-friendly). */
  private get forms(): FormSettingsService {
    if (!this.formSettings) this.formSettings = new FormSettingsService(this.pool);
    return this.formSettings;
  }

  /**
   * GET /school/students/:id/card-payload — the data the mobile ID-card preview
   * and the print order consume. ONLY the school's Form Settings `show:true`
   * fields are present (owner ruling 2026-12-19): switch a field off in Form
   * Settings and it disappears from here, so view/card/design/print all agree.
   * Same role gate as the roster read; a foreign/soft-deleted id is 404.
   */
  async cardPayload(user: AuthedUser, studentId: string) {
    this.assertRoleIn(
      user,
      SCHOOL_ROSTER_READ_ROLES,
      'NOT_AUTHORISED',
      'Only a school role that uses the student roster may read its card payload (D-105b)',
    );
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const r = await this.pool.query(
      `SELECT s.id, s.client_id, s.admission_no, s.full_name, s.roll_no,
              s.profile, s.custom_fields, c.name AS class_name, s.class_id
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.id = $1 AND s.client_id = ANY($2::uuid[]) AND s.deleted_at IS NULL
        LIMIT 1`,
      [studentId, allowed],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    // MATRIX §6 teacher class-scope (owner audit 2026-12-20, P0-1): this route
    // served the FULL Form Settings payload — parent phone, mother mobile,
    // address, Aadhaar — to a teacher for ANY student of the school. A teacher
    // is limited to the classes in their own `user_classes`; a student from
    // another class is 403 CLASS_SCOPE (no PII leak). Principal / Super
    // Principal / VP / Co-ordinator / Owner stay school-wide.
    await this.assertTeacherClassScope(user, row.class_id ?? null);
    // Owner ruling 2026-12-20 (no review gate): resolve the student's CURRENT
    // approved photo URL (photo_asset_id first, then the legacy match_key link)
    // and hand it to the payload builder so the card's `photo` field and the
    // top-level `photoUrl` are the real link the moment an upload lands.
    // ONE resolver for every surface (`currentStudentPhoto`) — the inline copy
    // that lived here compared `photo_assets.match_key` (text) to a uuid param
    // and raised `operator does not exist: text = uuid` at runtime.
    const photo = await currentStudentPhoto(this.pool, row.client_id, studentId);
    const payload = await this.forms.buildStudentCardPayload(
      row.client_id, row, 'students', row.class_id ?? null,
      photo.url,
    );
    return {
      data: {
        ...payload,
        /** Owner ruling 2026-12-20 — the live photo link (new link on upload). */
        photoUrl: photo.url,
        /** Owner rule 2 (2026-12-20): the recorded reasons for any blank
         *  required field this record was released with. */
        clarifications: await this.loadClarifications([row.client_id], studentId),
      },
    };
  }

  /** Resolve the caller's own live school id (empty-not-leak if none). */
  private async resolveClient(user: AuthedUser): Promise<string | null> {
    if (!user?.client) return null;
    const r = await this.pool.query(
      `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`,
      [user.client],
    );
    return r.rows[0]?.id ?? null;
  }

  /**
   * P1-6 §20.12(6) cross-campus read resolution (owner decision #6 — Owner+SP
   * FULL access across ALL their OWN campuses). ALWAYS returns a campus-id set
   * (never null), so query param indices stay stable:
   *   - super_admin  → ALL live campuses (platform-wide).
   *   - super_principal → its OWN `user_campuses` (empty → reads nothing,
   *     empty-not-leak; never widens to platform scope).
   *   - every other client-scoped role → [its single token campus] (unchanged).
   * Throws NO_CLIENT_SCOPE for a regular role with no campus claim. A campus
   * outside the caller's explicit assignment is never leaked.
   */
  private async resolveReadCampuses(user: AuthedUser): Promise<string[]> {
    if (user?.role === 'super_admin' || user?.role === 'admin') {
      const r = await this.pool.query(
        `SELECT id FROM clients WHERE deleted_at IS NULL`,
      );
      return r.rows.map((x) => x.id as string);
    }
    if (user?.role === 'super_principal') {
      const r = await this.pool.query(
        `SELECT client_id FROM user_campuses WHERE user_id = $1`,
        [user.sub],
      );
      return r.rows.map((x) => x.client_id as string);
    }
    const single = await this.resolveClient(user);
    if (!single) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    return [single];
  }

  /**
   * P1-6 cross-campus WRITE resolution (owner decision #6 — Owner+SP FULL
   * access across ALL their OWN campuses). For a CREATE, the caller supplies
   * the target campus via `campusId` (Owner/SP multi-campus) or omits it
   * (single-campus role → its token client). Validates the target is in the
   * caller's allowed set — a campus outside it → 403 NOT_IN_CAMPUS_SCOPE,
   * never a widen. SP stays bounded to its OWN institution (§20.12).
   */
  private async resolveWriteCampus(
    user: AuthedUser,
    campusId?: string | null,
  ): Promise<string> {
    const allowed = await this.resolveReadCampuses(user);
    if (allowed.length === 0) {
      throw new ForbiddenException({
        code: 'NO_CAMPUS_SCOPE',
        message: 'You have no campus access to write into',
      });
    }
    if (user.role === 'super_admin' || user.role === 'admin' || user.role === 'super_principal') {
      // No explicit target → fall back to the caller's FIRST allowed campus
      // (validated below). The mobile app should pass `campusId` for a
      // deliberate write; the fallback keeps single-canvas flows working.
      const target = campusId ?? allowed[0];
      if (!allowed.includes(target)) {
        throw new ForbiddenException({
          code: 'NOT_IN_CAMPUS_SCOPE',
          message: 'Campus outside your assigned scope',
        });
      }
      return target;
    }
    const single = await this.resolveClient(user);
    if (!single) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (campusId && campusId !== single) {
      throw new ForbiddenException({
        code: 'NOT_IN_CAMPUS_SCOPE',
        message: 'Campus outside your assigned scope',
      });
    }
    return single;
  }

  /** Build a tenant WHERE fragment for a cross-campus read. `campuses` is the
   * output of resolveReadCampuses (a non-empty-or-empty set). `client_id` is
   * the unaliased column; callers with a JOIN alias it (`.replace(...)`).
   * Empty set → ANY(empty) → 0 rows (empty-not-leak), never a widen.
   */
  private campusFilter(campuses: string[]): { clause: string; params: any[] } {
    return { clause: ' AND client_id = ANY($1::uuid[])', params: [campuses] };
  }

  /** Fetch a school row (id + school_code) for the caller's own client. */
  private async schoolRow(user: AuthedUser): Promise<{ id: string; name: string; school_code: string } | null> {
    const clientId = await this.resolveClient(user);
    if (!clientId) return null;
    const r = await this.pool.query(
      `SELECT id, name, school_code FROM clients WHERE id = $1`,
      [clientId],
    );
    return r.rows[0] ?? null;
  }

  /** School row for an EXPLICIT campus id (P1-6 cross-campus writes). */
  private async schoolRowById(
    clientId: string,
  ): Promise<{ id: string; name: string; school_code: string } | null> {
    const r = await this.pool.query(
      `SELECT id, name, school_code FROM clients WHERE id = $1`,
      [clientId],
    );
    return r.rows[0] ?? null;
  }

  /** C1: super_admin (Owner) bypasses the school-authority role gate (still tenant-scoped). `admin` is NOT here: it has teacher/staff add via ADMIN_MANAGE_ROLES but NO Add Student today, so bulk-upload student stays hidden for it (rule: show only where Add exists). */
  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  /**
   * BW3 item 2 — "Lock Profile · Prevent further edits once verified".
   * A verified (locked) student's profile + photo may not be edited until the
   * Principal unlocks it. The message is the prototype's own string so the app
   * can show it verbatim.
   */
  private assertNotLocked(row: { profile_locked_at?: string | null }): void {
    if (row?.profile_locked_at) {
      throw new ConflictException({
        code: 'PROFILE_LOCKED',
        message: 'Prevent further edits once verified',
      });
    }
  }

  /** BW3 — append ONE card_events row through the single writer helper. */
  private async recordCardEvent(e: Parameters<CardEventsService['recordCardEvent']>[0]): Promise<void> {
    if (!this.cardEvents) return;
    await this.cardEvents.recordCardEvent(e);
  }

  /**
   * Deny BEFORE touch: only a school-authority role may write the school student
   * surface (matrix §6; closes the §3.2 over-grant where any client role could
   * create/edit). A Student/Parent/Staff/Driver caller → 403 NOT_AUTHORISED.
   */
  private assertSchoolAuthority(user: AuthedUser): void {
    if (this.isSuperAdmin(user)) return;
    if (!user || !(SCHOOL_AUTHORITY_ROLES as readonly string[]).includes(user.role)) {
      throw new ForbiddenException({ code: 'NOT_AUTHORISED', message: 'Only a school authority role may manage students' });
    }
  }

  /**
   * TASK-1 write-guard (owner permission spec, 2026-12-14). Enforced in the
   * SERVICE (backend truth), independent of any controller permission key, so a
   * management write can NEVER be reached by a role outside the allowed set even
   * if a view/scope permission is later mis-granted. `super_admin` (Owner)
   * bypasses. These gates are checked BEFORE any DB write.
   */
  private assertRoleIn(user: AuthedUser, roles: readonly string[], code: string, message: string): void {
    if (this.isSuperAdmin(user)) return;
    if (!user || !(roles as readonly string[]).includes(user.role)) {
      throw new ForbiddenException({ code, message });
    }
  }

  /** Principal / Super Principal / Owner [+ platform admin] management gate. */
  private assertAdminManage(user: AuthedUser): void {
    this.assertRoleIn(
      user,
      ADMIN_MANAGE_ROLES,
      'NOT_AUTHORISED',
      'Only the Principal, Super Principal or Owner may manage users, classes and members (TASK-1)',
    );
  }

  /** Principal / Super Principal / Owner / Vice Principal / Coordinator gate (student edit, notices, complaints). */
  private assertAdminOrCoordinator(user: AuthedUser): void {
    this.assertRoleIn(
      user,
      ADMIN_OR_COORDINATOR_ROLES,
      'NOT_AUTHORISED',
      'Only the Principal, Super Principal, Owner, Vice Principal or Coordinator may perform this action (TASK-1)',
    );
  }

  /**
   * Teacher class-scope (matrix §6): a teacher may only touch a student whose
   * class is in the teacher's OWN user_classes. An unassigned (class_id null)
   * student is school-wide management → a teacher is denied. `super_admin` and
   * the non-teacher school-authority roles (school_admin/super_principal/
   * vice_principal/school_coordinator) are school-wide and pass.
   */
  private async assertTeacherClassScope(user: AuthedUser, classId: string | null): Promise<void> {
    if (user?.role !== 'teacher') return;
    if (!classId) {
      throw new ForbiddenException({ code: 'CLASS_SCOPE', message: 'Teacher requires an assigned class to manage this student' });
    }
    const r = await this.pool.query(
      `SELECT 1 FROM user_classes WHERE user_id = $1 AND class_id = $2`,
      [user.sub, classId],
    );
    if (r.rowCount === 0) {
      throw new ForbiddenException({ code: 'CLASS_SCOPE', message: 'This student is not in one of your assigned classes' });
    }
  }

  /**
   * Malformed-:id guard (D-12 family). Rejects non-UUID :id BEFORE it reaches a
   * raw query (`WHERE ... = $1`) — a non-uuid input makes Postgres raise 22P02
   * (invalid text representation for uuid) and bubble up as a 500. The guard
   * turns it into the route's 404 NotFound code instead. Mirrors the sibling
   * guards (docs-wallet / docs-notice / projects / projects-tasks / reprint /
   * complaints / deliveries / wallet-tx / school-proof `assertUuidId`).
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  /**
   * GET /school/overview — dashboard summary for the caller's own school.
   */
  async overview(user: AuthedUser) {
    // D-86 (security, D-84/D-85 class): no permission decorator and no role gate
    // meant every client-scoped token read the school's dashboard aggregate.
    this.assertRoleIn(
      user,
      SCHOOL_OVERVIEW_ROLES,
      'NOT_AUTHORISED',
      'Only the school authority roles and the class teacher may read the school dashboard (D-86)',
    );
    const campuses = await this.resolveReadCampuses(user);
    // SP with no explicit campus rows → empty-not-leak, never widen.
    if (campuses.length === 0) {
      return {
        data: {
          schoolName: null, schoolCode: null, principalName: null,
          academicYear: SchoolDataService.currentAcademicYear(),
          counts: { students: 0, staff: 0, classes: 0 },
          attendanceToday: null, pendingProofs: 0,
        },
      };
    }
    const cf = this.campusFilter(campuses);
    // Single campus → the school row; multi-campus → a label, never fabricate.
    const school = campuses.length === 1
      ? await this.pool.query(
          `SELECT name, school_code FROM clients WHERE id = $1`, [campuses[0]],
        )
      : null;
    const row = school?.rows[0];
    const schoolName = campuses.length > 1
      ? `${campuses.length} Campuses`
      : (row?.name ?? null);
    const schoolCode = campuses.length > 1
      ? null
      : (row?.school_code ?? null);

    const [students, staff, classesCount, pendingProofs, principal] = await Promise.all([
      this.pool.query(
        `SELECT count(*)::int AS n FROM students
          WHERE deleted_at IS NULL${cf.clause}`,
        cf.params,
      ),
      // Best-effort staff headcount: users in this client holding a
      // school-side staff/teacher role.
      this.pool.query(
        `SELECT count(DISTINCT u.id)::int AS n
           FROM users u
           JOIN user_roles ur ON ur.user_id = u.id
           JOIN roles r ON r.id = ur.role_id
          WHERE u.deleted_at IS NULL${cf.clause.replace('client_id =', 'u.client_id =')}
            AND r.key IN ('teacher','staff')`,
        cf.params,
      ),
      // Real class count for the caller's own school — project-scoped, same
      // scoping as the `classes()` read (active classes only, deleted excluded).
      // Was hardcoded 0 when the classes table was unseeded; the table is now
      // seeded (create-class is live), so count it — never fabricate.
      this.pool.query(
        `SELECT count(*)::int AS n
           FROM classes c
           JOIN projects p ON p.id = c.project_id
          WHERE p.deleted_at IS NULL${cf.clause.replace('client_id =', 'p.client_id =')}
            AND c.deleted_at IS NULL`,
        cf.params,
      ),
      // Best-effort pending proofs: card proofs of this client's projects that
      // are not yet signed off.
      this.pool.query(
        `SELECT count(*)::int AS n
           FROM proofs p
           JOIN projects pr ON pr.id = p.project_id
          WHERE pr.client_id = ANY($1::uuid[])
            AND p.status <> 'approved'`,
        cf.params,
      ),
      // Caller's own display name + profile (designation / employee id) — the
      // principal (school_admin) acting on this client. Never fabricate; null
      // when the user row or profile is missing.
      this.pool.query(`SELECT full_name, profile FROM users WHERE id = $1`, [user.sub]),
    ]);

    return {
      data: {
        schoolName,
        schoolCode,
        // The signed-in principal's display name; null if the user row is
        // missing — never fabricate a fallback like 'Principal'.
        principalName: principal.rows[0]?.full_name ?? null,
        // Real designation + employee id from the caller's own users.profile
        // (migration 0053). Honest null when the profile is unset — never a
        // hardcoded value like 'Senior Teacher' / 'EMP-GVPS-0421'.
        designation: ((principal.rows[0]?.profile ?? {}) as Record<string, any>)?.designation ?? null,
        employeeId: ((principal.rows[0]?.profile ?? {}) as Record<string, any>)?.memberId ?? null,
        academicYear: SchoolDataService.currentAcademicYear(),
        counts: {
          students: students.rows[0]?.n ?? 0,
          staff: staff.rows[0]?.n ?? 0,
          classes: classesCount.rows[0]?.n ?? 0,
        },
        // NO attendance table exists yet — return null, never fabricate.
        attendanceToday: null,
        pendingProofs: pendingProofs.rows[0]?.n ?? 0,
      },
    };
  }

  /**
   * GET /school/students — full roster of the caller's own school, ordered by
   * roll_no. gender/guardian/bloodGroup are projected from the `profile` jsonb.
   *
   * D-105(b) (security, D-84/D-85/D-86/D-101/D-104 class): the route is
   * `@RequireScope('client')` + `@RequirePermission('student.view')`, and a
   * PERMISSION KEY is not a role gate — the moment the key is granted to another
   * role, that role reads the whole school roster (child names, admission
   * numbers, guardian, blood group, ID-card stage). Gate the ROLE first, before
   * `resolveReadCampuses`, so a refused caller is refused without any campus probe.
   */
  async students(user: AuthedUser, unassigned = false, unlinked = false) {
    this.assertRoleIn(
      user,
      SCHOOL_ROSTER_READ_ROLES,
      'NOT_AUTHORISED',
      'Only a school role that uses the student roster may read it (D-105b)',
    );
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);
    // Owner audit 2026-12-20 (P1-1): the guardian contact block is projected for
    // the school-office set (+ the Owner) only.
    const seesGuardianPii = this.isSuperAdmin(user)
      || (ROSTER_PII_ROLES as readonly string[]).includes(user?.role ?? '');

    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.full_name, s.roll_no, s.status,
              s.class_id, c.name AS class_name,
              s.print_release_status,
              s.user_id,
              s.profile_locked_at,
              -- Owner rule 3 (2026-12-20) — the PR5 list's "Reprinted" filter:
              -- a REAL reprint request for this student OR a reprint/correction
              -- card event. Derived from the sources, never fabricated.
              (SELECT COUNT(*)::int FROM card_events ce
                WHERE ce.student_id = s.id AND ce.client_id = s.client_id
                  AND ce.stage IN ('reprint','correction')) AS reprint_count,
              (EXISTS(SELECT 1 FROM reprint_requests rr WHERE rr.original_student_id = s.id)
               OR EXISTS(SELECT 1 FROM card_events ce
                          WHERE ce.student_id = s.id AND ce.client_id = s.client_id
                            AND ce.stage IN ('reprint','correction'))) AS is_reprinted,
              COALESCE(s.profile->>'gender', '')        AS gender,
              COALESCE(s.profile->>'guardian', '')      AS guardian,
              COALESCE(s.profile->>'bloodGroup', '')    AS blood_group,
              -- Owner audit 2026-12-20 (P1-1): the guardian contact block. Read
              -- for every row (the columns are cheap) but PROJECTED only for the
              -- school-office roles below — teacher/staff keep the masked row.
              COALESCE(NULLIF(s.profile->>'fatherName', ''), NULLIF(s.profile->>'guardian', '')) AS father_name,
              NULLIF(s.profile->>'motherName', '')      AS mother_name,
              COALESCE(NULLIF(s.profile->>'dob', ''), NULLIF(s.profile->>'dateOfBirth', '')) AS dob,
              COALESCE(NULLIF(s.profile->>'parentMobile', ''),
                       NULLIF(s.profile->>'fatherWhatsapp', ''),
                       NULLIF(s.profile->>'motherMobile', '')) AS parent_mobile,
              NULLIF(s.profile->>'address', '')         AS address,
              NULLIF(s.profile->>'phone', '')           AS phone,
              -- BW2: the New Student form's identity fields, projected on the
              -- roster (the tracker/roster cards show them). Parent contacts,
              -- address and Aadhaar stay off the school-WIDE masked row (see
              -- ROSTER_PII_ROLES) and Aadhaar stays on the per-student detail
              -- read only — a school-wide list never needs a campus's Aadhaar.
              NULLIF(s.profile->>'religion', '')  AS religion,
              NULLIF(s.profile->>'caste', '')     AS caste,
              NULLIF(s.profile->>'subcaste', '')  AS subcaste,
              NULLIF(s.profile->>'boarding', '')  AS boarding,
              NULLIF(s.profile->>'house', '')     AS house,
              COALESCE(s.custom_fields, '{}'::jsonb) AS custom_fields,
              EXISTS(SELECT 1 FROM photo_assets pa
                      WHERE pa.client_id = s.client_id
                        AND (pa.id = s.photo_asset_id OR pa.match_key = s.id::text)
                        AND pa.review_status = 'approved') AS photo_uploaded,
              -- OWNER RULING 2026-12-20 (no review gate): the row carries the
              -- photo URL itself so an upload is visible IMMEDIATELY.
              -- Resolution order: the asset the student POINTS AT
              -- (students.photo_asset_id, set by the upload), then the legacy
              -- match_key link; the mapper appends ?v=<asset id> (cache-bust).
              (SELECT COALESCE(pa.processed_url, pa.original_url)
                 FROM photo_assets pa
                WHERE pa.client_id = s.client_id
                  AND (pa.id = s.photo_asset_id OR pa.match_key = s.id::text)
                  AND pa.review_status = 'approved'
                ORDER BY (pa.id = s.photo_asset_id) DESC, pa.created_at DESC
                LIMIT 1) AS photo_url,
              (SELECT pa.id
                 FROM photo_assets pa
                WHERE pa.client_id = s.client_id
                  AND (pa.id = s.photo_asset_id OR pa.match_key = s.id::text)
                  AND pa.review_status = 'approved'
                ORDER BY (pa.id = s.photo_asset_id) DESC, pa.created_at DESC
                LIMIT 1) AS photo_asset_key,
              -- Phase 2 (C28 honest): proof & delivery are DERIVED from real
              -- class→project sources (design proof revision + order shipment),
              -- never fabricated. Class-level truth projected per student.
              EXISTS(SELECT 1 FROM design_proof_revisions dpr
                      JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
                     WHERE pdi.project_id = c.project_id
                       AND dpr.status IN ('locked','printed')) AS proof_approved,
              -- G2 (spec §2/§11): "Delivered to school" and "Receipt confirmed by
              -- school" are DISTINCT states, derived from real shipment state.
              -- G7: a batch/client shipment (student_id NULL) covers the whole
              -- class; a single-student shipment covers only that student.
              EXISTS(SELECT 1 FROM shipments sh
                      JOIN print_orders po ON po.id = sh.print_order_id
                     WHERE po.project_id = c.project_id
                       AND (sh.student_id IS NULL OR sh.student_id = s.id)
                       AND (sh.status IN ('delivered','closed')
                            OR sh.distributed_qty > 0
                            OR sh.received_qty > 0)) AS delivered_to_school,
              -- Receipt confirmed = real acknowledgement: received_qty set by
              -- confirm_full/confirm_partial, distributed_qty by distribute, OR a
              -- delivery_receipt row exists. Never implied by delivery alone.
              EXISTS(SELECT 1 FROM shipments sh
                      JOIN print_orders po ON po.id = sh.print_order_id
                     WHERE po.project_id = c.project_id
                       AND (sh.student_id IS NULL OR sh.student_id = s.id)
                       AND (sh.received_qty > 0 OR sh.distributed_qty > 0
                            OR EXISTS(SELECT 1 FROM delivery_receipts dr
                                       WHERE dr.shipment_id = sh.id
                                         AND dr.action IN ('confirm_full','confirm_partial','distribute')))) AS school_receipt_confirmed
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.deleted_at IS NULL${cf.clause.replace('client_id =', 's.client_id =')}
          AND ($2::boolean = false OR s.class_id IS NULL)
          AND ($3::boolean = false OR s.user_id IS NULL)
        ORDER BY s.roll_no NULLS LAST, s.admission_no`,
      [...cf.params, unassigned, unlinked],
    );

    return {
      data: r.rows.map((s) => ({
        id: s.id,
        admissionNo: s.admission_no,
        fullName: s.full_name,
        rollNo: s.roll_no,
        gender: s.gender,
        guardian: s.guardian,
        bloodGroup: s.blood_group,
        // Owner audit 2026-12-20 (P1-1): the guardian contact block the
        // Principal's detailed student card renders — ABSENT (not null) for
        // teacher/staff so the masked roster shape is unchanged for them.
        ...(seesGuardianPii
          ? {
              fatherName: s.father_name ?? null,
              motherName: s.mother_name ?? null,
              dateOfBirth: s.dob ?? null,
              parentMobile: s.parent_mobile ?? null,
              address: s.address ?? null,
              phone: s.phone ?? null,
            }
          : {}),
        // BW2 — New Student form identity fields (null when never captured).
        religion: s.religion ?? null,
        caste: s.caste ?? null,
        subcaste: s.subcaste ?? null,
        boarding: s.boarding ?? null,
        house: s.house ?? null,
        customFields: s.custom_fields ?? {},
        status: s.status,
        classId: s.class_id,
        className: s.class_name ?? null,
        /** BW3 item 5 — roster→login account link (NULL = admission login not provisioned). */
        userId: s.user_id ?? null,
        linked: s.user_id !== null,
        /** BW3 item 2 — "Prevent further edits once verified". */
        locked: s.profile_locked_at !== null,
        lockedAt: s.profile_locked_at ?? null,
        /** Owner rule 3 (2026-12-20) — PR5 "Reprinted" filter inputs. */
        isReprinted: s.is_reprinted === true,
        reprintCount: Number(s.reprint_count ?? 0),
        // Per-student ID-card stage (C28 honest). data/photo/printing come from
        // real per-student sources. proofApproved (Phase 2), deliveredToSchool
        // and schoolReceiptConfirmed (G2) are DERIVED from real class→project
        // sources — design proof revision, shipment state, and delivery_receipt
        // acknowledgement — class-level truth projected per student, never
        // fabricated. There is no per-student production source, so no
        // productionCompleted key is emitted.
        cardStage: {
          dataComplete: !!(s.full_name && s.roll_no != null && s.admission_no),
          photoUploaded: s.photo_uploaded === true,
          /** Owner ruling 2026-12-20: the live photo link on this row. */
          photoUrl: mediaPhotoUrl(s.photo_url, s.photo_asset_key),
          sentForPrinting: s.print_release_status === 'sent',
          proofApproved: s.proof_approved === true,
          deliveredToSchool: s.delivered_to_school === true,
          schoolReceiptConfirmed: s.school_receipt_confirmed === true,
        },
      })),
    };
  }

  /**
   * G3 (spec §5/§9#2): one student's tracking summary + chronological audit
   * timeline. Read-only, client-scoped (never another school's student).
   * cardStage uses the same real derivations as students(); timeline is
   * aggregated from REAL event sources only — proof lock, print send,
   * production job release, shipment events, delivery receipts, reprint audit
   * — never fabricated. A student with no class/project has only per-student
   * events (data/photo/print), which is honest.
   */
  async studentTracking(user: AuthedUser, studentId: string) {
    // UUID-format guard (empty-not-leak convention, mirrors complaints
    // `loadOwn` commit 3c63a7f): a garbage / non-UUID :id must 404
    // STUDENT_NOT_FOUND BEFORE any SQL — never hit pg and 500 with
    // `invalid input syntax for type uuid`.
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(studentId)) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);
    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.full_name, s.roll_no, s.status, s.class_id,
              c.name AS class_name, c.project_id, p.name AS project_name,
              s.print_release_status, s.sent_for_printing_at, s.created_at, s.verified_at,
              EXISTS(SELECT 1 FROM photo_assets pa
                      WHERE pa.client_id = s.client_id
                        AND (pa.id = s.photo_asset_id OR pa.match_key = s.id::text)
                        AND pa.review_status = 'approved') AS photo_uploaded,
              -- OWNER RULING 2026-12-20 (no review gate): the row carries the
              -- photo URL itself so an upload is visible IMMEDIATELY.
              -- Resolution order: the asset the student POINTS AT
              -- (students.photo_asset_id, set by the upload), then the legacy
              -- match_key link; the mapper appends ?v=<asset id> (cache-bust).
              (SELECT COALESCE(pa.processed_url, pa.original_url)
                 FROM photo_assets pa
                WHERE pa.client_id = s.client_id
                  AND (pa.id = s.photo_asset_id OR pa.match_key = s.id::text)
                  AND pa.review_status = 'approved'
                ORDER BY (pa.id = s.photo_asset_id) DESC, pa.created_at DESC
                LIMIT 1) AS photo_url,
              (SELECT pa.id
                 FROM photo_assets pa
                WHERE pa.client_id = s.client_id
                  AND (pa.id = s.photo_asset_id OR pa.match_key = s.id::text)
                  AND pa.review_status = 'approved'
                ORDER BY (pa.id = s.photo_asset_id) DESC, pa.created_at DESC
                LIMIT 1) AS photo_asset_key,
              EXISTS(SELECT 1 FROM shipments sh
                      JOIN print_orders po ON po.id = sh.print_order_id
                     WHERE po.project_id = c.project_id
                       AND (sh.student_id IS NULL OR sh.student_id = s.id)
                       AND (sh.status IN ('delivered','closed')
                            OR sh.distributed_qty > 0
                            OR sh.received_qty > 0)) AS delivered_to_school,
              EXISTS(SELECT 1 FROM shipments sh
                      JOIN print_orders po ON po.id = sh.print_order_id
                     WHERE po.project_id = c.project_id
                       AND (sh.student_id IS NULL OR sh.student_id = s.id)
                       AND (sh.received_qty > 0 OR sh.distributed_qty > 0
                            OR EXISTS(SELECT 1 FROM delivery_receipts dr
                                       WHERE dr.shipment_id = sh.id
                                         AND dr.action IN ('confirm_full','confirm_partial','distribute')))) AS school_receipt_confirmed
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
         LEFT JOIN projects p ON p.id = c.project_id
        WHERE s.id = $2 AND s.deleted_at IS NULL${cf.clause.replace('client_id =', 's.client_id =')}`,
      [...cf.params, studentId],
    );
    const s = r.rows[0];
    if (!s) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    const proof = await this.pool.query(
      `SELECT dpr.status, dpr.revision, dpr.locked_at FROM design_proof_revisions dpr
        JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
       WHERE pdi.project_id = $1 AND dpr.status IN ('locked','printed')
       ORDER BY dpr.revision DESC LIMIT 1`,
      [s.project_id],
    );

    const timeline: any[] = [];
    timeline.push({ type: 'data_recorded', at: s.created_at });
    if (s.photo_uploaded) timeline.push({ type: 'photo_uploaded', at: s.created_at });
    if (s.print_release_status === 'sent' && s.sent_for_printing_at) {
      timeline.push({ type: 'sent_for_print', at: s.sent_for_printing_at });
    }
    if (s.project_id) {
      if (proof.rows[0]?.locked_at) {
        timeline.push({ type: 'proof_locked', at: proof.rows[0].locked_at });
      }
      const jobs = await this.pool.query(
        `SELECT pj.status, pj.released_at FROM production_jobs pj
          JOIN print_orders po ON po.id = pj.print_order_id
         WHERE po.project_id = $1 AND pj.released_at IS NOT NULL ORDER BY pj.released_at`,
        [s.project_id],
      );
      for (const j of jobs.rows) timeline.push({ type: 'printing_released', at: j.released_at });
      const sev = await this.pool.query(
        `SELECT se.event, se.created_at, se.actor_id, se.qty, se.note FROM shipment_events se
          JOIN shipments sh ON sh.id = se.shipment_id
          JOIN print_orders po ON po.id = sh.print_order_id
         WHERE po.project_id = $1 AND (sh.student_id IS NULL OR sh.student_id = $2)
         ORDER BY se.created_at`,
        [s.project_id, studentId],
      );
      for (const e of sev.rows) timeline.push({ type: e.event, at: e.created_at, actor: e.actor_id, qty: e.qty, note: e.note });
      const rec = await this.pool.query(
        `SELECT dr.action, dr.qty_received, dr.qty_distributed, dr.issue_type, dr.note, dr.actor_id, dr.created_at
           FROM delivery_receipts dr
           JOIN shipments sh ON sh.id = dr.shipment_id
           JOIN print_orders po ON po.id = sh.print_order_id
          WHERE po.project_id = $1 AND (sh.student_id IS NULL OR sh.student_id = $2)
          ORDER BY dr.created_at`,
        [s.project_id, studentId],
      );
      for (const e of rec.rows) {
        timeline.push({ type: e.action, at: e.created_at, actor: e.actor_id, note: e.note, issueType: e.issue_type });
      }
    }
    // Reprint events for THIS student (reprint_audit — real history).
    const rr = await this.pool.query(
      `SELECT ra.action, ra.actor_id, ra.from_status, ra.to_status, ra.detail, ra.created_at
         FROM reprint_audit ra
         JOIN reprint_requests re ON re.id = ra.reprint_id
        WHERE re.original_student_id = $1 ORDER BY ra.created_at`,
      [studentId],
    );
    for (const e of rr.rows) {
      timeline.push({ type: `reprint_${e.action}`, at: e.created_at, actor: e.actor_id, note: e.detail, prev: e.from_status, next: e.to_status });
    }

    timeline.sort((a: any, b: any) => new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime());

    return {
      data: {
        id: s.id,
        admissionNo: s.admission_no,
        fullName: s.full_name,
        rollNo: s.roll_no,
        status: s.status,
        classId: s.class_id,
        className: s.class_name ?? null,
        projectId: s.project_id,
        projectName: s.project_name ?? null,
        verifiedAt: s.verified_at,
        printReleaseStatus: s.print_release_status,
        cardStage: {
          dataComplete: !!(s.full_name && s.roll_no != null && s.admission_no),
          photoUploaded: s.photo_uploaded === true,
          /** Owner ruling 2026-12-20: the live photo link on this row. */
          photoUrl: mediaPhotoUrl(s.photo_url, s.photo_asset_key),
          sentForPrinting: s.print_release_status === 'sent',
          proofApproved: proof.rows.length > 0,
          deliveredToSchool: s.delivered_to_school === true,
          schoolReceiptConfirmed: s.school_receipt_confirmed === true,
        },
        /** Owner rule 2 (2026-12-20) — the persisted send-print clarifications. */
        clarifications: await this.loadClarifications(campuses, studentId),
        timeline,
      },
    };
  }

  /**
   * G5 (spec §9#10): exception queue — reported issues (missing/damaged/
   * misprinted) + open reprint requests for the caller's own school's projects.
   * Client-scoped, read-only. Never exposes another school's data.
   */
  async trackingExceptions(user: AuthedUser) {
    // D-85 (security, D-84/D-82 class): the payload is the SCHOOL-WIDE exception
    // + reprint queue — reported issues with `student_name`, `tracking_no`,
    // `order_no`, `project_name` and `school_name` (up to 200 rows) plus every
    // open reprint request. The route is `@RequireScope('client')` +
    // `@RequirePermission('report.view_scoped')`, a key teacher and staff also
    // hold, and the service applied only a CAMPUS filter. No shipped caller
    // reads this route (grep: zero hits in mobile/lib and web/src), so the
    // deny-by-default school-wide read set is used, as in D-82/D-84.
    this.assertAdminOrCoordinator(user);
    const campuses = await this.resolveReadCampuses(user);
    const issues = await this.pool.query(
      `SELECT dr.id, dr.issue_type, dr.note, dr.actor_id, dr.created_at,
              sh.id AS shipment_id, sh.tracking_no, sh.status AS shipment_status,
              sh.student_id, stu.full_name AS student_name,
              po.id AS order_id, po.order_no,
              p.id AS project_id, p.name AS project_name,
              c.id AS school_id, c.name AS school_name
         FROM delivery_receipts dr
         JOIN shipments sh ON sh.id = dr.shipment_id
         JOIN print_orders po ON po.id = sh.print_order_id
         JOIN projects p ON p.id = po.project_id
         JOIN clients c ON c.id = p.client_id
         LEFT JOIN students stu ON stu.id = sh.student_id AND stu.deleted_at IS NULL
        WHERE dr.action = 'report_issue' AND p.client_id = ANY($1::uuid[])
        ORDER BY dr.created_at DESC LIMIT 200`,
      [campuses],
    );
    const reprints = await this.pool.query(
      `SELECT r.id, r.reason, r.sub_reason, r.quantity, r.status, r.charge_responsibility,
              r.total_charge, r.requester_id, r.approver_id, r.created_at, r.approved_at,
              p.id AS project_id, p.name AS project_name,
              c.id AS school_id, c.name AS school_name
         FROM reprint_requests r
         JOIN projects p ON p.id = r.project_id
         JOIN clients c ON c.id = p.client_id
        WHERE r.status <> 'cancelled' AND p.client_id = ANY($1::uuid[])
        ORDER BY r.created_at DESC LIMIT 200`,
      [campuses],
    );
    return {
      data: {
        issues: issues.rows,
        reprints: reprints.rows,
        count: issues.rows.length + reprints.rows.length,
      },
    };
  }

  /**
   * POST /school/students — add a student to the caller's own school.
   * client_id is ALWAYS the caller's client (never body-supplied). profile
   * jsonb holds gender/guardian/bloodGroup. admission_no is unique per client
   * → 409 on duplicate. C28: projection carries no parent phone/address/DOB.
   * Phase B (§3.2): school-authority role gate + teacher class-scope — a bare
   * client role (Student/Parent/Staff/Driver) is denied 403 before any touch.
   */
  async createStudent(user: AuthedUser, dto: CreateStudentDto) {
    this.assertSchoolAuthority(user);
    const clientId = await this.resolveWriteCampus(user, dto.campusId);
    if (!dto.fullName || !dto.dob) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'fullName and dob are required (D-021 login)' });
    }
    // A teacher may only create into one of their OWN assigned classes.
    if (dto.classId) await this.assertTeacherClassScope(user, dto.classId);

    // §D-021: validate DOB before touching the DB — it derives the login password.
    try {
      dobToPassword(dto.dob);
    } catch {
      throw new BadRequestException({ code: 'VALIDATION', message: 'dob must be a valid date (DDMMYYYY or ISO)' });
    }

    const profile = this.profileFromDto(dto);
    // BW2: school-defined custom fields (Form Settings → Students → Additional
    // Details) land in `students.custom_fields` (jsonb, exists since 0002).
    // Blank values are dropped so the object stays clean.
    const customFields: Record<string, unknown> = {};
    if (dto.customFields && typeof dto.customFields === 'object' && !Array.isArray(dto.customFields)) {
      for (const [k, v] of Object.entries(dto.customFields)) {
        if (v === undefined || v === null) continue;
        if (typeof v === 'string' && v.trim().length === 0) continue;
        customFields[k] = typeof v === 'string' ? v.trim() : v;
      }
    }
    // §D-021: admission is manual OR auto-generated (ADM-<maxNumeric+1>, unique per client).
    const admissionNo = dto.admissionNo && dto.admissionNo.trim()
      ? dto.admissionNo.trim()
      : await nextAdmissionNo(this.pool, clientId);
    // Optional class assignment on create (prototype: "Class / Section" select).
    // Foreign classId → 404, never another tenant's row.
    let classId: string | null = null;
    if (dto.classId !== undefined && dto.classId !== null && dto.classId !== '') {
      const own = await this.pool.query(
        `SELECT c.id FROM classes c
           JOIN projects p ON p.id = c.project_id
          WHERE c.id = $1 AND p.client_id = $2 AND c.deleted_at IS NULL LIMIT 1`,
        [dto.classId, clientId],
      );
      if (!own.rows.length) {
        throw new NotFoundException({ code: 'CLASS_NOT_FOUND', message: 'classId does not belong to your school' });
      }
      classId = dto.classId;
    }
    try {
      const r = await this.pool.query(
        `INSERT INTO students (client_id, admission_no, full_name, roll_no, profile, class_id, custom_fields)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING id, admission_no, full_name, roll_no, status, class_id, profile, custom_fields`,
        [clientId, admissionNo, dto.fullName, dto.rollNo ?? null, JSON.stringify(profile), classId,
         JSON.stringify(customFields)],
      );
      const row = r.rows[0];
      // §D-021: provision the login account (id = students.id, password = DDMMYYYY).
      const cl = await this.pool.query(`SELECT owner_vendor_id FROM clients WHERE id = $1`, [clientId]);
      await provisionStudentLogin(this.pool, {
        studentId: row.id,
        clientId,
        fullName: dto.fullName,
        dob: dto.dob,
        phone: dto.parentMobile ?? null,
        ownerVendorId: cl.rows[0]?.owner_vendor_id ?? null,
        createdBy: user.sub,
      });
      const className = classId ? await this._className(clientId, classId) : null;
      return {
        data: {
          ...this.projectStudent(row, profile),
          ...this.projectStudentExtras(profile),
          customFields: row.custom_fields ?? customFields,
          classId: row.class_id ?? null,
          className,
        },
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({ code: 'ADMISSION_TAKEN', message: 'admissionNo already exists for this school' });
      }
      throw err;
    }
  }

  /**
   * PATCH /school/students/:id — update the caller's OWN student. A foreign
   * student id (or one of a different school) → 404, never another tenant's row.
   * Phase B (§3.2): school-authority role gate + teacher class-scope — a teacher
   * may only edit a student in one of their OWN assigned classes (the student's
   * current class and any reassignment target must both be in user_classes).
   */
  async updateStudent(user: AuthedUser, studentId: string, dto: UpdateStudentDto) {
    this.assertSchoolAuthority(user);
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);

    const cur = await this.pool.query(
      `SELECT * FROM students WHERE id = $1 AND client_id = ANY($2::uuid[]) AND deleted_at IS NULL`,
      [studentId, allowed],
    );
    const row = cur.rows[0];
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    // BW3 item 2: "Prevent further edits once verified" — a locked profile is
    // immutable until PATCH /school/students/:id/lock {locked:false}.
    this.assertNotLocked(row);

    // Teacher class-scope: the target student's CURRENT class must be assigned.
    await this.assertTeacherClassScope(user, row.class_id ?? null);

    // Class assignment (reassign / unassign). The target class must belong to
    // the caller's OWN school — never a foreign class (empty-not-leak).
    let className: string | null = row.class_id
      ? (await this._className(row.client_id, row.class_id)) ?? null
      : null;
    if (dto.classId !== undefined) {
      if (dto.classId === null || dto.classId === '') {
        className = null;
      } else {
        // Teacher may only reassign WITHIN their own assigned classes (matrix §6).
        await this.assertTeacherClassScope(user, dto.classId);
        const cls = await this.pool.query(
          `SELECT c.id, c.name FROM classes c JOIN projects p ON p.id = c.project_id
            WHERE c.id = $1 AND p.client_id = ANY($2::uuid[]) AND c.deleted_at IS NULL LIMIT 1`,
          [dto.classId, allowed],
        );
        if (!cls.rows.length) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });
        className = cls.rows[0].name;
      }
    }

    const sets: string[] = [];
    const values: unknown[] = [];
    if (dto.fullName !== undefined) { sets.push(`full_name = $${values.length + 1}`); values.push(dto.fullName); }
    if (dto.rollNo !== undefined) { sets.push(`roll_no = $${values.length + 1}`); values.push(dto.rollNo); }
    if (dto.status !== undefined) { sets.push(`status = $${values.length + 1}`); values.push(dto.status); }
    if (dto.classId !== undefined) {
      sets.push(`class_id = $${values.length + 1}`);
      values.push(dto.classId === '' ? null : dto.classId);
    }

    // Merge profile fields (gender/guardian/bloodGroup + the BW2 form fields)
    // into the existing jsonb.
    const profile = { ...(row.profile ?? {}), ...this.profileFromDto(dto) };
    sets.push(`profile = $${values.length + 1}`);
    values.push(JSON.stringify(profile));

    // BW2: school-defined custom fields — merge, so a PATCH of one extra field
    // never wipes the others the form saved earlier.
    if (dto.customFields && typeof dto.customFields === 'object' && !Array.isArray(dto.customFields)) {
      const clean: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(dto.customFields)) {
        if (v === undefined || v === null) continue;
        if (typeof v === 'string' && v.trim().length === 0) continue;
        clean[k] = typeof v === 'string' ? v.trim() : v;
      }
      sets.push(`custom_fields = custom_fields || $${values.length + 1}::jsonb`);
      values.push(JSON.stringify(clean));
    }

    values.push(studentId, allowed);
    const r = await this.pool.query(
      `UPDATE students SET ${sets.join(', ')}, updated_at = now()
        WHERE id = $${values.length - 1} AND client_id = ANY($${values.length}::uuid[]) AND deleted_at IS NULL
        RETURNING id, admission_no, full_name, roll_no, status, class_id, profile, custom_fields`,
      values,
    );
    const changedKeys = Object.keys(dto ?? {}).filter((k) => (dto as any)[k] !== undefined);
    if (changedKeys.length) {
      // BW3 item 1: every card-data change appends one card_events row, so the
      // tracker's Card Status History can never miss an edit.
      await this.recordCardEvent({
        studentId,
        clientId: row.client_id,
        stage: 'correction',
        status: 'edited',
        actorId: user.sub,
        note: `edited: ${changedKeys.join(', ')}`,
      });
    }
    return {
      data: {
        ...this.projectStudent(r.rows[0], profile),
        ...this.projectStudentExtras(profile),
        customFields: r.rows[0].custom_fields ?? {},
        classId: dto.classId === undefined ? (row.class_id ?? null) : (dto.classId === '' ? null : dto.classId),
        className,
      },
    };
  }

  /**
   * GET /school/students/:id — BW2 per-student detail read. The New Student
   * form collects ~19 fields; the roster projection deliberately keeps the
   * parent contacts / address / Aadhaar off a campus-wide list, so this
   * single-record read is where the app re-reads them (matrix row 36).
   * Same role gate as the roster; empty-not-leak on a foreign/soft-deleted id.
   */
  async getStudent(user: AuthedUser, studentId: string) {
    this.assertRoleIn(
      user,
      SCHOOL_ROSTER_READ_ROLES,
      'NOT_AUTHORISED',
      'Only a school role that uses the student roster may read it (D-105b)',
    );
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.full_name, s.roll_no, s.status, s.class_id,
              s.profile, s.custom_fields, s.print_release_status, s.created_at,
              c.name AS class_name
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.id = $1 AND s.client_id = ANY($2::uuid[]) AND s.deleted_at IS NULL
        LIMIT 1`,
      [studentId, allowed],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const p = (row.profile ?? {}) as Record<string, unknown>;
    return {
      data: {
        ...this.projectStudent(row, p),
        ...this.projectStudentExtras(p),
        customFields: row.custom_fields ?? {},
        classId: row.class_id ?? null,
        className: row.class_name ?? null,
        sentForPrinting: row.print_release_status === 'sent',
        createdAt: row.created_at ?? null,
      },
    };
  }

  /**
   * DELETE /school/students/:id — school-side soft delete (matrix §6: "Student
   * soft-delete — Teacher assigned-class scope; Principal own-school scope").
   * Phase B (§3.2): the vendor-scoped soft-delete existed only for the vendor
   * data flow; the school side had NO student delete route. This adds the
   * client-scoped soft-delete: the row is marked deleted_at (C6 — never hard
   * deleted), audited `student.soft_deleted`, scoped to the caller's OWN school.
   * The vendor C6/C40 photo-erasure lifecycle is NOT triggered here — that is
   * the vendor data-deletion flow; the school-side delete is roster retirement.
   */
  async deleteStudent(user: AuthedUser, studentId: string) {
    this.assertSchoolAuthority(user);
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);

    const cur = await this.pool.query(
      `SELECT id, admission_no, class_id FROM students WHERE id = $1 AND client_id = ANY($2::uuid[]) AND deleted_at IS NULL`,
      [studentId, allowed],
    );
    const row = cur.rows[0];
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    // Teacher class-scope (same rule as edit): own assigned class only.
    await this.assertTeacherClassScope(user, row.class_id ?? null);

    await this.pool.query(
      `UPDATE students SET deleted_at = now(), updated_at = now() WHERE id = $1 AND client_id = ANY($2::uuid[]) AND deleted_at IS NULL`,
      [studentId, allowed],
    );
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [user.sub, 'student.soft_deleted', `student:${studentId}`, String(row.client_id),
       JSON.stringify({ admission_no: row.admission_no, via: 'school_side' })],
    );
    return { data: { id: studentId, deleted: true } };
  }

  /**
   * POST /school/students/:id/photo — student photo upload, school-side (any
   * school role) or self-service (student/parent, D8-gated).
   *
   * OWNER RULING 2026-12-20 — "NO REVIEW GATE + tenant-wide + processing queue":
   *   • the asset is registered `review_status='approved'`, so the roster
   *     (`photo_uploaded:true`) and every card surface see it IMMEDIATELY;
   *   • `students.photo_asset_id` is pointed at the new asset in the SAME
   *     request — the photo URL every read returns is therefore already the new
   *     one (with `?v=<id>` cache-busting);
   *   • one `photo_jobs` row is queued (`status='queued'`) for the in-process
   *     worker (`PhotoProcessingWorker`: crop 3:4 + beautify + local background
   *     removal). On success it writes a NEW processed file and bumps
   *     `photo_assets.version`, so the surfaces self-update to a NEW link.
   *
   * Scoping is unchanged: the target student must belong to the caller's OWN
   * school (foreign → 404), a student/parent may only touch their OWN record /
   * ward (else 404 — no id oracle), and a teacher only their OWN assigned class
   * (else 403 CLASS_SCOPE). A locked (verified) profile still refuses (409).
   */
  async uploadOwnStudentPhoto(user: AuthedUser, studentId: string, dto: UploadStudentPhotoDto) {
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (!this.isSuperAdmin(user) && !(PHOTO_UPLOAD_ROLES as readonly string[]).includes(user.role)) {
      throw new ForbiddenException({ code: 'NOT_AUTHORISED', message: 'You are not permitted to upload a student photo' });
    }
    // P1-3 §20.8 / D8 — the Principal can turn the parent/student photo channel
    // OFF per school (owner-recorded default: ON). ONLY the self-service pair is
    // gated: a school-side upload (teacher/staff/principal/VP/co-ordinator) is
    // always allowed — owner ruling 2026-12-20.
    if ((D8_GATED_PHOTO_ROLES as readonly string[]).includes(user.role)) {
      const photoKey = user.role === 'parent' ? D8_SETTINGS.parentPhotoUpload : D8_SETTINGS.studentPhotoUpload;
      if (!(await clientSettingEnabled(this.pool, clientId, photoKey))) {
        throw new ForbiddenException({ code: 'PHOTO_UPLOAD_DISABLED', message: 'Photo uploads are currently disabled for your role' });
      }
    }
    // A body with no file at all is a 400 FILE_REQUIRED (the route used to die
    // on a 500 when the client posted an empty body).
    if (!dto?.data_base64) {
      throw new BadRequestException({ code: 'FILE_REQUIRED', message: 'data_base64 (the photo bytes) is required' });
    }
    if (!dto.mime || !dto.filename) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'mime and filename are required for a base64 upload' });
    }
    const buffer = Buffer.from(dto.data_base64, 'base64');
    if (!buffer.length) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'data_base64 is required and must be valid base64' });
    }
    const st = await this.pool.query(
      `SELECT id, admission_no, class_id, profile_locked_at FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [studentId, clientId],
    );
    const studentRow = st.rows[0];
    if (!studentRow) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    // OWN-RECORD scope for the self-service channel (matrix §3.7). Granting the
    // key to student/parent must not let one family write another child's photo:
    // a student may only touch the row linked to their OWN login
    // (`students.user_id`, migration 0074), a parent only their OWN ward — the
    // SAME ward resolution the parent console uses (`parent_user_id`, else the
    // shared guardian phone). Anything else is 404 (empty-not-leak, no id oracle).
    if (!this.isSuperAdmin(user) && (SELF_SERVICE_PHOTO_ROLES as readonly string[]).includes(user.role)) {
      const own = await this.pool.query(
        `SELECT 1 FROM students s
           JOIN users u ON u.id = $3
          WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
            AND (s.user_id = $3
                 OR ($4 = 'parent'
                     AND (s.parent_user_id = $3
                          OR (COALESCE(u.phone, '') <> '' AND s.custom_fields->>'parent_phone' = u.phone))))
          LIMIT 1`,
        [studentId, clientId, user.sub, user.role],
      );
      if (!own.rows.length) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }
    // Matrix §6 teacher class-scope: a teacher uploads only for a student in one
    // of their OWN classes (another class → 403 CLASS_SCOPE, no PII/photo write).
    await this.assertTeacherClassScope(user, studentRow.class_id ?? null);
    // BW3 item 2: a locked (verified) profile also refuses a photo change.
    this.assertNotLocked(studentRow);

    const relPath = this.saveUpload(buffer, extForMime(dto.mime));
    // OWNER RULING: no review gate — the upload is approved on arrival.
    const res = await this.pool.query(
      `INSERT INTO photo_assets (client_id, source, original_url, processed_url, match_key, version, ai_status, review_status)
       VALUES ($1,'self_upload',$2,$2,$3,1,'queued','approved')
       RETURNING id, original_url, match_key, review_status, version`,
      [clientId, relPath, studentRow.admission_no],
    );
    const asset = res.rows[0];
    // PROFILE PHOTO, SAME REQUEST: point the student at the new asset so the
    // roster / card-payload / parent / student reads all resolve the new link.
    await this.pool.query(
      `UPDATE students SET photo_asset_id = $2, updated_at = now() WHERE id = $1 AND client_id = $3`,
      [studentId, asset.id, clientId],
    );
    // PROCESSING QUEUE: one job row; the in-process worker picks it up (≤2s),
    // crops/beautifies/removes the background and writes a NEW processed url.
    const job = await this.pool.query(
      `INSERT INTO photo_jobs (photo_id, queue, status, attempts)
       VALUES ($1,'single','queued',0) RETURNING id`,
      [asset.id],
    );
    // BW3 item 1: photo stage change → one card event.
    await this.recordCardEvent({
      studentId,
      clientId,
      stage: 'photo',
      status: 'uploaded',
      actorId: user.sub,
      note: `photo upload (${dto.mime}) by ${user.role}`,
    });
    return {
      data: {
        id: asset.id,
        photoId: asset.id,
        url: mediaPhotoUrl(asset.original_url, asset.id),
        student_id: asset.match_key,
        studentId,
        reviewStatus: 'approved',
        review_status: 'approved',
        processing: true,
        jobId: job.rows[0]?.id ?? null,
      },
    };
  }

  /**
   * GET /school/students/:id/photo-jobs — the student's photo processing
   * history (the app's "Processing…" indicator). Same read gate as the card
   * payload (school roster roles; a teacher is limited to their own classes).
   * Rows come straight from `photo_jobs` (created per upload attempt); the URL
   * fields are the public media URLs of the original and the processed file.
   */
  async listPhotoJobs(user: AuthedUser, studentId: string) {
    this.assertRoleIn(
      user,
      SCHOOL_ROSTER_READ_ROLES,
      'NOT_AUTHORISED',
      'Only a school role that uses the student roster may read photo jobs',
    );
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const st = await this.pool.query(
      `SELECT id, class_id FROM students
        WHERE id = $1 AND client_id = ANY($2::uuid[]) AND deleted_at IS NULL LIMIT 1`,
      [studentId, allowed],
    );
    const student = st.rows[0];
    if (!student) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    await this.assertTeacherClassScope(user, student.class_id ?? null);
    const r = await this.pool.query(
      `SELECT pj.id, pj.status, pj.attempts, pj.duration_ms, pj.processed_url,
              pj.error, pj.meta, pj.created_at, pj.updated_at,
              pa.original_url, pa.processed_url AS asset_processed_url, pa.version
         FROM photo_jobs pj
         JOIN photo_assets pa ON pa.id = pj.photo_id
        WHERE pa.client_id = ANY($2::uuid[])
          AND (pa.id = (SELECT photo_asset_id FROM students WHERE id = $1)
               OR pa.match_key = (SELECT id::text FROM students WHERE id = $1)
               OR pa.match_key = (SELECT admission_no FROM students WHERE id = $1))
        ORDER BY pj.created_at DESC
        LIMIT 20`,
      [studentId, allowed],
    );
    return {
      data: r.rows.map((j) => ({
        id: j.id,
        status: j.status,
        attempts: Number(j.attempts ?? 0),
        durationMs: j.duration_ms ?? null,
        originalUrl: mediaPhotoUrl(j.original_url, j.version),
        processedUrl: mediaPhotoUrl(j.processed_url ?? j.asset_processed_url, j.version),
        error: j.error ?? null,
        note: j.meta?.note ?? null,
        bgRemoved: j.meta?.bg_removed === true,
        createdAt: j.created_at,
        updatedAt: j.updated_at,
      })),
    };
  }


  /** Write a decoded base64 upload under uploads/ and return its relative path. */
  private saveUpload(buffer: Buffer, ext: string): string {
    const dir = path.resolve(process.cwd(), 'uploads');
    fs.mkdirSync(dir, { recursive: true });
    const name = `${randomUUID()}${ext}`;
    const abs = path.join(dir, name);
    fs.writeFileSync(abs, buffer);
    return `uploads/${name}`;
  }

  /** Resolve a class name (null if missing) for a class owned by the client. */
  private async _className(clientId: string, classId: string): Promise<string | null> {
    const r = await this.pool.query(
      `SELECT c.name FROM classes c JOIN projects p ON p.id = c.project_id
        WHERE c.id = $1 AND p.client_id = $2 LIMIT 1`,
      [classId, clientId],
    );
    return r.rows[0]?.name ?? null;
  }

  /**
   * GET /school/teachers | /school/staff — the caller's own school staff by role.
   *
   * D-105(b) (security, same class as `students()` above): the route is
   * `@RequireScope('client')` + `@RequirePermission('staff.view')`, and that key
   * is also held by `teacher` and `staff` — so a permission grant, not a role
   * decision, currently decides who reads the whole directory (names, emails,
   * phones, profile, assigned classes). Gate the ROLE first, before any campus
   * probe or query, against the same measured consumer set as the roster:
   * mobile coordinator/owner/principal + web `/school/team`
   * (`team/page.tsx:39` whitelists `school_admin, principal, teacher, staff`).
   * `super_admin` passes via the isSuperAdmin() bypass.
   */
  async roleUsers(user: AuthedUser, roleKey: 'teacher' | 'staff') {
    this.assertRoleIn(
      user,
      SCHOOL_ROSTER_READ_ROLES,
      'NOT_AUTHORISED',
      'Only a school role that uses the staff directory may read it (D-105b)',
    );
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);
    const r = await this.pool.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.status, u.profile,
              COALESCE((
                SELECT array_agg(c.name ORDER BY c.name)::text[]
                  FROM user_classes uc JOIN classes c ON c.id = uc.class_id
                 WHERE uc.user_id = u.id AND c.deleted_at IS NULL
              ), '{}') AS assigned_classes
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         JOIN roles ro ON ro.id = ur.role_id
        WHERE u.client_id = ANY($1::uuid[]) AND u.deleted_at IS NULL AND ro.key = $2
        ORDER BY u.full_name`,
      [...cf.params, roleKey],
    );
    return {
      data: r.rows.map((u) => {
        const p = (u.profile ?? {}) as Record<string, any>;
        return {
          id: u.id,
          fullName: u.full_name,
          email: u.email,
          phone: u.phone,
          status: u.status,
          memberId: p.memberId, designation: p.designation, role: p.role,
          department: p.department, qualification: p.qualification,
          specialization: p.specialization, experience: p.experience,
          dateOfJoining: p.dateOfJoining, bloodGroup: p.bloodGroup, address: p.address,
          emergencyContactName: p.emergencyContactName,
          emergencyContactPhone: p.emergencyContactPhone, subjects: p.subjects,
          employmentType: p.employmentType, workLocation: p.workLocation, shift: p.shift,
          // BW2: Form Settings custom fields (customTeacher / customStaff).
          customFields: p.customFields ?? {},
          assignedClasses: u.assigned_classes ?? [],
        };
      }),
    };
  }

  /**
   * GET /school/reports — report-group breakdowns for the caller's own school
   * (report drill, K). Computed live from the tenant-scoped tables:
   *   • student    — students per class (students.class_id → classes.project → client)
   *   • attendance — per-class present/absent/total for today
   *   • teacher    — teachers + role + assigned classes (user_classes)
   *   • idcard     — empty: the production pipeline (qty/stages) is not exposed
   *                  by any read endpoint yet; the client falls back to sample.
   */
  async reports(user: AuthedUser) {
    // D-84 (security, D-82 class): this payload is a SCHOOL-WIDE rollup on all
    // three live groups — students per class for every class, per-class
    // present/absent/total for today, and the school's whole teacher roster.
    // The route is `@RequireScope('client')` + `@RequirePermission('report.view_scoped')`,
    // and that key is ALSO held by `teacher` and `staff` — staff by canonical
    // migration 0052, teacher by the draft-chain grant in
    // migrations_chain_draft/0038_phase_b_rbac_repair.sql (applied ad hoc to the
    // live/dev DB; 0057 only revokes `report.export` from the VP). Either way the
    // grant is named SCOPED, while the service applies only a CAMPUS filter — so
    // those roles read the whole school. No teacher/staff/coordinator screen calls this
    // route (caller matrix: owner_screens.dart + principal_members.dart only), so
    // an own-class narrowing would be invented payload semantics with no consumer:
    // gate the ROLE instead, with the same school-wide READ set D-82 fixed
    // (coordinator included — it reads school-wide and owns no user_classes rows).
    this.assertAdminOrCoordinator(user);
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);

    const stu = await this.pool.query(
      `SELECT c.id AS class_id, c.name AS class_name, count(s.id)::int AS count
         FROM classes c
         LEFT JOIN students s ON s.class_id = c.id AND s.deleted_at IS NULL
        WHERE c.deleted_at IS NULL
          AND c.project_id IN (SELECT id FROM projects WHERE client_id = ANY($1::uuid[]))
        GROUP BY c.id, c.name ORDER BY c.name`,
      cf.params,
    );

    const att = await this.pool.query(
      `SELECT c.id AS class_id, c.name AS class_name,
              count(*) FILTER (WHERE a.status = 'present')::int AS present,
              count(*) FILTER (WHERE a.status = 'absent')::int  AS absent,
              count(*)::int AS total
         FROM attendance a
         JOIN classes c ON c.id = a.class_id
        WHERE a.client_id = ANY($1::uuid[]) AND a.att_date = CURRENT_DATE AND a.deleted_at IS NULL
        GROUP BY c.id, c.name ORDER BY c.name`,
      cf.params,
    );

    const t = await this.pool.query(
      `SELECT DISTINCT u.id, u.full_name, u.status, ro.name AS role_name
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         JOIN roles ro ON ro.id = ur.role_id
        WHERE u.client_id = ANY($1::uuid[]) AND u.deleted_at IS NULL AND ro.key = 'teacher'
        ORDER BY u.full_name`,
      cf.params,
    );
    const teacherIds = t.rows.map((x) => x.id);
    const uc = teacherIds.length
      ? await this.pool.query(
          `SELECT uc.user_id, c.name AS class_name
             FROM user_classes uc JOIN classes c ON c.id = uc.class_id
            WHERE uc.user_id = ANY($1)`,
          [teacherIds],
        )
      : { rows: [] as { user_id: string; class_name: string }[] };
    const classesByUser = new Map<string, string[]>();
    for (const r of uc.rows) {
      const arr = classesByUser.get(r.user_id) ?? [];
      arr.push(r.class_name);
      classesByUser.set(r.user_id, arr);
    }

    return {
      data: {
        groups: {
          student: stu.rows.map((r) => ({
            classId: r.class_id,
            className: r.class_name,
            count: r.count,
          })),
          teacher: t.rows.map((x) => ({
            id: x.id,
            name: x.full_name,
            roleName: x.role_name,
            classes: classesByUser.get(x.id) ?? [],
          })),
          attendance: att.rows.map((r) => ({
            classId: r.class_id,
            className: r.class_name,
            present: r.present,
            absent: r.absent,
            total: r.total,
          })),
          idcard: [],
        },
      },
    };
  }

  /**
   * GET /school/reports/export?format=csv|json — REAL report file (C28: exports
   * need explicit permission + audit). Reuses the SAME live data as reports()
   * and serializes it; `csv` (default) returns { format, csv, filename },
   * `json` returns { format, data }. Audits `reports.exported` per call.
   */
  async exportReports(user: AuthedUser, format = 'csv') {
    const f = (format || 'csv').toLowerCase();
    if (f !== 'csv' && f !== 'json') {
      throw new BadRequestException({ code: 'BAD_FORMAT', message: `Unsupported export format: ${format}` });
    }
    // D-84: the export door must deny BEFORE any query, exactly like reports().
    this.assertAdminOrCoordinator(user);
    const campuses = await this.resolveReadCampuses(user);
    const { data } = await this.reports(user);
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [user.sub, 'reports.exported',
       campuses.length ? `schools:${campuses.join(',')}` : 'platform',
       campuses[0] ?? null, JSON.stringify({ format: f })],
    );
    if (f === 'json') return { format: 'json' as const, data: data.groups };
    return {
      format: 'csv' as const,
      csv: this.toCsv(data.groups),
      filename: `school-reports-${new Date().toISOString().slice(0, 10)}.csv`,
    };
  }

  /** Serialize the report groups into a readable, parseable CSV (sections). */
  private toCsv(groups: any): string {
    const esc = (v: any) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines: string[] = [];
    lines.push('Students per class');
    lines.push(['class_name', 'count'].map(esc).join(','));
    for (const r of groups.student ?? []) lines.push([r.className, r.count].map(esc).join(','));
    lines.push('');
    lines.push('Teachers');
    lines.push(['name', 'role_name', 'classes'].map(esc).join(','));
    for (const r of groups.teacher ?? []) lines.push([r.name, r.roleName, (r.classes ?? []).join('; ')].map(esc).join(','));
    lines.push('');
    lines.push('Attendance today');
    lines.push(['class_name', 'present', 'absent', 'total'].map(esc).join(','));
    for (const r of groups.attendance ?? []) lines.push([r.className, r.present, r.absent, r.total].map(esc).join(','));
    return lines.join('\r\n');
  }

  /**
   * GET /school/profile — the caller's own profile (name/email/phone/status +
   * school identity). Fills the Profile screen's live fields; the rest of the
   * profile (DOB, address, designation, joining date) has no column and stays
   * sample in the client.
   */
  async profile(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.status,
              c.name AS school_name, c.school_code
         FROM users u
         LEFT JOIN clients c ON c.id = u.client_id
        WHERE u.id = $1`,
      [user.sub],
    );
    const u = r.rows[0];
    return {
      data: u
        ? {
            id: u.id,
            fullName: u.full_name,
            email: u.email,
            phone: u.phone,
            status: u.status,
            schoolName: u.school_name,
            schoolCode: u.school_code,
          }
        : null,
    };
  }

  /**
   * POST /school/teachers | /school/staff — create a school user with the
   * given role. client_id = caller's client, role resolved server-side (never a
   * body role). Password hashed with argon2 (never stored in plaintext).
   * User + role are atomic in one transaction. Duplicate email/phone → 409.
   */
  async createRoleUser(user: AuthedUser, roleKey: 'teacher' | 'staff', dto: CreateUserDto) {
    this.assertAdminManage(user);
    const clientId = await this.resolveWriteCampus(user, dto.campusId);
    if (!dto.fullName || !dto.email || !dto.phone || !dto.password) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'fullName, email, phone and password are required' });
    }

    const role = await this.pool.query('SELECT id FROM roles WHERE key = $1', [roleKey]);
    if (!role.rows[0]) throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: `No role '${roleKey}'` });

    const passwordHash = await argon2.hash(dto.password);
    // Profile fields (teacher/staff) → `users.profile` jsonb. Blank values are
    // omitted entirely so the stored object stays clean (never empty strings).
    const profile: Record<string, string | number | Record<string, unknown>> = {};
    const profFields: (keyof CreateUserDto)[] = [
      'memberId', 'designation', 'role', 'department', 'qualification',
      'specialization', 'experience', 'dateOfJoining', 'bloodGroup', 'address',
      'emergencyContactName', 'emergencyContactPhone', 'subjects',
      'employmentType', 'workLocation', 'shift',
    ];
    for (const k of profFields) {
      const v = dto[k] as unknown;
      if (typeof v === 'string' && v.trim().length > 0) profile[k as string] = v.trim();
      else if (typeof v === 'number' && !Number.isNaN(v)) profile[k as string] = v;
    }
    // BW2: Form Settings custom fields (customTeacher / customStaff) — a nested
    // object under `profile.customFields`, blanks dropped. Never a top-level
    // profile key, so a school-defined field cannot shadow `designation` etc.
    if (dto.customFields && typeof dto.customFields === 'object' && !Array.isArray(dto.customFields)) {
      const clean: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(dto.customFields)) {
        if (v === undefined || v === null) continue;
        if (typeof v === 'string' && v.trim().length === 0) continue;
        clean[k] = typeof v === 'string' ? v.trim() : v;
      }
      if (Object.keys(clean).length) profile.customFields = clean;
    }
    const profileJson = Object.keys(profile).length ? profile : null;

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      let inserted;
      try {
        inserted = await client.query(
          `INSERT INTO users (client_id, email, phone, password_hash, full_name, status,
                              email_verified, phone_verified, created_by, profile)
           VALUES ($1,$2,$3,$4,$5,'active',TRUE,TRUE,$6,$7)
           RETURNING id, full_name, email, phone, status, profile`,
          [clientId, dto.email, dto.phone, passwordHash, dto.fullName, user.sub, profileJson],
        );
      } catch (err) {
        await client.query('ROLLBACK');
        if (isUniqueViolation(err)) {
          throw new ConflictException({ code: 'ACCOUNT_EXISTS', message: 'An account with this email or phone already exists' });
        }
        throw err;
      }
      const u = inserted.rows[0];
      await client.query(
        `INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
        [u.id, role.rows[0].id],
      );
      // Teacher creation may carry an assigned-class set (prototype form).
      // Validate every class is the caller's OWN school (tenant isolation),
      // then insert user_classes in the same transaction.
      const classIds = Array.isArray(dto.classIds)
          ? dto.classIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
          : [];
      if (roleKey === 'teacher' && classIds.length) {
        const own = await client.query(
          `SELECT c.id FROM classes c JOIN projects p ON p.id = c.project_id
            WHERE c.id = ANY($1::uuid[]) AND p.client_id = ANY($2::uuid[]) AND c.deleted_at IS NULL`,
          [classIds, await this.resolveReadCampuses(user)],
        );
        if (own.rows.length !== classIds.length) {
          await client.query('ROLLBACK');
          throw new NotFoundException({ code: 'CLASS_NOT_FOUND', message: 'One or more classes are not in your school' });
        }
        for (const cid of classIds) {
          await client.query(
            `INSERT INTO user_classes (user_id, class_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [u.id, cid],
          );
        }
      }
      await client.query('COMMIT');
      const p = (u.profile ?? {}) as Record<string, any>;
      return {
        data: {
          id: u.id, fullName: u.full_name, email: u.email, phone: u.phone, status: u.status,
          memberId: p.memberId, designation: p.designation, role: p.role,
          department: p.department, qualification: p.qualification,
          specialization: p.specialization, experience: p.experience,
          dateOfJoining: p.dateOfJoining, bloodGroup: p.bloodGroup, address: p.address,
          emergencyContactName: p.emergencyContactName,
          emergencyContactPhone: p.emergencyContactPhone, subjects: p.subjects,
          employmentType: p.employmentType, workLocation: p.workLocation, shift: p.shift,
          // BW2: the Form Settings custom fields, read back verbatim.
          customFields: p.customFields ?? {},
        },
      };
    } catch (err) {
      try { await client.query('ROLLBACK'); } catch { /* already rolled back */ }
      throw err;
    } finally {
      client.release();
    }
  }

  /** GET /school/classes — the caller's own school classes (project-scoped). */
  async classes(user: AuthedUser, deleted = false) {
    // D-101 (security, D-84/D-85/D-86 class): the route is `@RequireScope('client')`
    // only and that claim is carried by every school-side login, so the ROLE must be
    // gated in the service. Gate FIRST — before resolveReadCampuses — so a forbidden
    // caller is refused without any campus/id probe.
    this.assertRoleIn(
      user,
      SCHOOL_CLASSES_ROLES,
      'NOT_AUTHORISED',
      'Only a school role that uses the class list may read it (TASK-1)',
    );
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);
    if (deleted) {
      // Deleted Classes section (policy §7): name, deletion date, deleted by, restore.
      const r = await this.pool.query(
        `SELECT c.id, c.name, c.class_scope, c.deleted_at, c.restored_at,
                u.full_name AS deleted_by_name, ur.full_name AS restored_by_name
           FROM classes c
           JOIN projects p ON p.id = c.project_id
           LEFT JOIN users u  ON u.id  = c.deleted_by
           LEFT JOIN users ur ON ur.id = c.restored_by
          WHERE p.client_id = ANY($1::uuid[]) AND p.deleted_at IS NULL AND c.deleted_at IS NOT NULL
          ORDER BY c.deleted_at DESC`,
        cf.params,
      );
      return {
        data: r.rows.map((c) => ({
          id: c.id,
          name: c.name,
          classScope: c.class_scope,
          deletedAt: c.deleted_at,
          deletedBy: c.deleted_by_name ?? null,
          restoredAt: c.restored_at,
          restoredBy: c.restored_by_name ?? null,
        })),
      };
    }
    const r = await this.pool.query(
      `SELECT c.id, c.name, c.class_scope, count(s.id)::int AS student_count
         FROM classes c
         JOIN projects p ON p.id = c.project_id
         LEFT JOIN students s ON s.class_id = c.id AND s.deleted_at IS NULL
        WHERE p.client_id = ANY($1::uuid[]) AND p.deleted_at IS NULL AND c.deleted_at IS NULL
        GROUP BY c.id, c.name, c.class_scope
        ORDER BY c.name`,
      cf.params,
    );
    return { data: r.rows.map((c) => ({ id: c.id, name: c.name, classScope: c.class_scope, studentCount: c.student_count })) };
  }

  /**
   * POST /school/classes — create a class for the caller's own school.
   * A class needs a project_id; we create-or-reuse ONE project named
   * "Classes <schoolCode>" for the caller's client (never a foreign project).
   */
  async createClass(user: AuthedUser, dto: CreateClassDto) {
    this.assertAdminManage(user);
    const campusId = await this.resolveWriteCampus(user, dto.campusId);
    const school = await this.schoolRowById(campusId);
    if (!school) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (!dto.name) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'name is required' });
    }

    const projName = `Classes ${school.school_code}`;
    const existing = await this.pool.query(
      `SELECT id FROM projects WHERE client_id = $1 AND name = $2 AND deleted_at IS NULL LIMIT 1`,
      [school.id, projName],
    );
    let projectId = existing.rows[0]?.id;
    if (!projectId) {
      const ins = await this.pool.query(
        `INSERT INTO projects (client_id, name, product_kind, status, created_by)
         VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
        [school.id, projName, user.sub],
      );
      projectId = ins.rows[0].id;
    }

    const r = await this.pool.query(
      `INSERT INTO classes (project_id, name, class_scope)
       VALUES ($1,$2,$3) RETURNING id, name, class_scope`,
      [projectId, dto.name, dto.classScope ?? null],
    );
    return { data: { id: r.rows[0].id, name: r.rows[0].name, classScope: r.rows[0].class_scope } };
  }

  /**
   * PATCH /school/classes/:id — rename / re-scope a class owned by the caller's
   * school. Only touches classes whose project belongs to the caller's client.
   */
  async updateClass(user: AuthedUser, classId: string, dto: CreateClassDto) {
    this.assertAdminManage(user);
    this.assertUuidId(classId, 'CLASS_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const own = await this.pool.query(
      `SELECT c.id FROM classes c JOIN projects p ON p.id = c.project_id
        WHERE c.id = $1 AND p.client_id = ANY($2::uuid[]) AND c.deleted_at IS NULL LIMIT 1`,
      [classId, allowed],
    );
    if (!own.rows.length) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });
    const r = await this.pool.query(
      `UPDATE classes SET name = COALESCE($2, name), class_scope = $3
        WHERE id = $1 RETURNING id, name, class_scope`,
      [classId, dto.name ?? null, dto.classScope ?? null],
    );
    return { data: { id: r.rows[0].id, name: r.rows[0].name, classScope: r.rows[0].class_scope } };
  }

  /**
   * GET /school/classes/:id/impact — impact assessment shown BEFORE a class is
   * deleted: how many active students it holds (student deletion is INDEPENDENT
   * of class deletion — this number is what the confirmation dialog reports).
   */
  async classImpact(user: AuthedUser, classId: string) {
    // D-101: the only shipped caller is the Principal's delete confirmation
    // (`principal_addclass.dart:117`). The gate is the school-OFFICE set, which also
    // admits the VP and the Coordinator (both already read `/school/classes`); the
    // WRITE side (`deleteClass`) uses the tighter `assertAdminManage`. Gate BEFORE the
    // uuid guard so a refused caller gets 403 on ANY id — 403 outranks 404, so the
    // route cannot be used as a class-existence oracle.
    this.assertAdminOrCoordinator(user);
    this.assertUuidId(classId, 'CLASS_NOT_FOUND');
    const campuses = await this.resolveReadCampuses(user);
    const own = await this.pool.query(
      `SELECT c.id FROM classes c JOIN projects p ON p.id = c.project_id
        WHERE c.id = $1 AND p.client_id = ANY($2::uuid[]) AND c.deleted_at IS NULL LIMIT 1`,
      [classId, campuses],
    );
    if (!own.rows.length) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });
    const cnt = await this.pool.query(
      `SELECT count(*)::int AS n FROM students WHERE class_id = $1 AND deleted_at IS NULL`,
      [classId],
    );
    return { data: { id: classId, studentCount: cnt.rows[0].n } };
  }

  /**
   * DELETE /school/classes/:id — FINAL class deletion policy.
   * A class may be soft-deleted ONLY when it has ZERO active students. If any
   * active student is assigned, deletion is BLOCKED (no auto-delete, no
   * auto-reassign, no detach) with a clear count message. Student deletion is an
   * INDEPENDENT soft-delete lifecycle and is never triggered here. Runs in a
   * transaction with a row lock so a concurrent assignment can't slip in.
   */
  async deleteClass(user: AuthedUser, classId: string) {
    this.assertAdminManage(user);
    this.assertUuidId(classId, 'CLASS_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const conn = await this.pool.connect();
    try {
      await conn.query('BEGIN');
      const own = await conn.query(
        `SELECT c.id, c.name, p.client_id FROM classes c JOIN projects p ON p.id = c.project_id
          WHERE c.id = $1 AND p.client_id = ANY($2::uuid[]) AND c.deleted_at IS NULL
          FOR UPDATE`,
        [classId, allowed],
      );
      if (!own.rows.length) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });
      const className = own.rows[0].name;
      const cnt = await conn.query(
        `SELECT count(*)::int AS n FROM students WHERE class_id = $1 AND deleted_at IS NULL`,
        [classId],
      );
      const studentCount = cnt.rows[0].n;
      if (studentCount > 0) {
        await conn.query('ROLLBACK');
        throw new ConflictException({
          code: 'CLASS_HAS_STUDENTS',
          studentCount,
          message: `Cannot delete this class because ${studentCount} active students are currently assigned to it. Please reassign or remove all active student assignments before deleting this class.`,
        });
      }
      await conn.query(
        `UPDATE classes SET deleted_at = now(), deleted_by = $2 WHERE id = $1`,
        [classId, user.sub],
      );
      await conn.query(
        `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [user.sub, 'class.deleted', classId, String(own.rows[0].client_id), JSON.stringify({ className, studentCount: 0 })],
      );
      await conn.query('COMMIT');
      return { data: { id: classId, deleted: true, className, studentCount: 0 } };
    } catch (e) {
      try { await conn.query('ROLLBACK'); } catch (_) { /* already rolled back */ }
      throw e;
    } finally {
      conn.release();
    }
  }

  /**
   * POST /school/students/assign — bulk (or single) reassignment of students to
   * one of the caller's OWN classes. Serializes with class deletion via a row
   * lock on the class: if the class was deleted concurrently, this rejects with
   * CLASS_NOT_FOUND (no orphaned active assignments). Foreign ids are ignored.
   */
  async assignStudents(user: AuthedUser, dto: AssignStudentsDto) {
    this.assertAdminOrCoordinator(user);
    const allowed = await this.resolveReadCampuses(user);
    const ids = Array.isArray(dto.studentIds) ? dto.studentIds.filter(Boolean) : [];
    if (!ids.length || !dto.classId) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'studentIds[] and classId are required' });
    }
    const conn = await this.pool.connect();
    try {
      await conn.query('BEGIN');
      const cls = await conn.query(
        `SELECT c.id FROM classes c JOIN projects p ON p.id = c.project_id
          WHERE c.id = $1 AND p.client_id = ANY($2::uuid[]) AND c.deleted_at IS NULL
          FOR UPDATE`,
        [dto.classId, allowed],
      );
      if (!cls.rows.length) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });
      const r = await conn.query(
        `UPDATE students SET class_id = $1, updated_at = now()
          WHERE id = ANY($2::uuid[]) AND client_id = ANY($3::uuid[]) AND deleted_at IS NULL`,
        [dto.classId, ids, allowed],
      );
      await conn.query('COMMIT');
      return { data: { classId: dto.classId, assigned: r.rowCount } };
    } catch (e) {
      try { await conn.query('ROLLBACK'); } catch (_) { /* already rolled back */ }
      throw e;
    } finally {
      conn.release();
    }
  }

  /**
   * PATCH /school/teachers/:id/classes — set an existing teacher's assigned
   * class set (user_classes) for the caller's OWN school. Replace semantics:
   * the provided list becomes the teacher's full assignment. Every class id is
   * validated as the caller's own (tenant isolation — a foreign class is
   * rejected, never silently dropped). Audited.
   */
  async setTeacherClasses(user: AuthedUser, teacherId: string, dto: SetTeacherClassesDto) {
    this.assertAdminManage(user);
    const allowed = await this.resolveReadCampuses(user);
    if (!Array.isArray(dto.classIds)) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'classIds[] is required' });
    }
    const ids = dto.classIds.filter((x): x is string => typeof x === 'string' && x.length > 0);
    // Teacher must be the caller's own school user with the teacher role.
    const t = await this.pool.query(
      `SELECT DISTINCT u.id, u.client_id FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         JOIN roles ro ON ro.id = ur.role_id
        WHERE u.id = $1 AND u.client_id = ANY($2::uuid[]) AND u.deleted_at IS NULL AND ro.key = 'teacher'`,
      [teacherId, allowed],
    );
    if (!t.rows.length) throw new NotFoundException({ code: 'TEACHER_NOT_FOUND' });
    // Validate every class id is the caller's own (tenant isolation).
    if (ids.length) {
      const own = await this.pool.query(
        `SELECT c.id FROM classes c JOIN projects p ON p.id = c.project_id
          WHERE c.id = ANY($1::uuid[]) AND p.client_id = ANY($2::uuid[]) AND c.deleted_at IS NULL`,
        [ids, allowed],
      );
      if (own.rows.length !== ids.length) {
        throw new NotFoundException({ code: 'CLASS_NOT_FOUND', message: 'One or more classes are not in your school' });
      }
    }
    const conn = await this.pool.connect();
    try {
      await conn.query('BEGIN');
      await conn.query(`DELETE FROM user_classes WHERE user_id = $1`, [teacherId]);
      for (const cid of ids) {
        await conn.query(
          `INSERT INTO user_classes (user_id, class_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [teacherId, cid],
        );
      }
      await conn.query(
        `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [user.sub, 'teacher.classes.set', teacherId, String(t.rows[0].client_id), JSON.stringify({ classIds: ids })],
      );
      await conn.query('COMMIT');
      return { data: { id: teacherId, classIds: ids } };
    } catch (e) {
      try { await conn.query('ROLLBACK'); } catch { /* already rolled back */ }
      throw e;
    } finally {
      conn.release();
    }
  }

  /**
   * POST /school/classes/:id/restore — restore a soft-deleted class, preserving
   * its ORIGINAL id. Never touches student assignments (policy: a restore must
   * not overwrite newer assignments). Rejects if an ACTIVE class in the same
   * school already has the same name (naming conflict). Audited.
   */
  async restoreClass(user: AuthedUser, classId: string) {
    this.assertAdminManage(user);
    this.assertUuidId(classId, 'CLASS_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const conn = await this.pool.connect();
    try {
      await conn.query('BEGIN');
      const own = await conn.query(
        `SELECT c.id, c.name, p.client_id FROM classes c JOIN projects p ON p.id = c.project_id
          WHERE c.id = $1 AND p.client_id = ANY($2::uuid[]) AND c.deleted_at IS NOT NULL
          FOR UPDATE`,
        [classId, allowed],
      );
      if (!own.rows.length) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });
      const className = own.rows[0].name;
      const clash = await conn.query(
        `SELECT count(*)::int AS n FROM classes c JOIN projects p ON p.id = c.project_id
          WHERE p.client_id = ANY($1::uuid[]) AND c.name = $2 AND c.deleted_at IS NULL AND c.id <> $3`,
        [allowed, className, classId],
      );
      if (clash.rows[0].n > 0) {
        await conn.query('ROLLBACK');
        throw new ConflictException({
          code: 'CLASS_NAME_CONFLICT',
          message: `A class named "${className}" already exists. Rename it before restoring.`,
        });
      }
      const r = await conn.query(
        `UPDATE classes SET deleted_at = NULL, restored_at = now(), restored_by = $2
          WHERE id = $1 RETURNING id, name, class_scope`,
        [classId, user.sub],
      );
      await conn.query(
        `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [user.sub, 'class.restored', classId, String(own.rows[0].client_id), JSON.stringify({ className })],
      );
      await conn.query('COMMIT');
      return { data: { id: r.rows[0].id, name: r.rows[0].name, classScope: r.rows[0].class_scope } };
    } catch (e) {
      try { await conn.query('ROLLBACK'); } catch (_) { /* already rolled back */ }
      throw e;
    } finally {
      conn.release();
    }
  }

  /** GET /school/proofs — the caller's own school card proofs (newest first).
   *
   *  Design Studio gap fix: each row now carries `designName` (resolved from
   *  the project's ACTIVE design_selection → templates, honest null when the
   *  project has none) plus `studentId` / `studentName` / `admissionNo` which
   *  are NULL because the `proofs` table has NO per-student linkage — they are
   *  project-level proofs. Never fabricate a student for a project proof.
   */
  async proofs(user: AuthedUser) {
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);
    const r = await this.pool.query(
      `SELECT p.id, p.status, p.version, p.created_at,
              t.name AS design_name
         FROM proofs p
         JOIN projects pr ON pr.id = p.project_id
         LEFT JOIN design_selections ds ON ds.project_id = p.project_id AND ds.active
         LEFT JOIN templates t ON t.id = ds.design_id
        WHERE pr.client_id = ANY($1::uuid[]) AND pr.deleted_at IS NULL
        ORDER BY p.created_at DESC`,
      cf.params,
    );
    return {
      data: r.rows.map((p) => ({
        id: p.id,
        status: p.status,
        version: p.version,
        createdAt: p.created_at,
        designName: p.design_name ?? null,
        studentId: null,
        studentName: null,
        admissionNo: null,
      })),
    };
  }

  /** GET /school/projects — the caller's own school design projects (master designs). */
  async projects(user: AuthedUser) {
    // D-101: callers are the principal+VP shell (`school_live.dart:55`) and the
    // Super Principal app (`sp_live.dart:849`) only — no teacher/staff/student/
    // parent/driver screen reads the template inventory.
    this.assertAdminOrCoordinator(user);
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);
    const r = await this.pool.query(
      `SELECT t.id, t.name, t.product_kind, t.client_id,
              COUNT(tv.id)::int AS version_count, MAX(tv.version) AS latest_version,
              MAX(tv.created_at) AS updated_at
         FROM templates t
         LEFT JOIN template_versions tv ON tv.template_id = t.id
        WHERE (t.client_id = ANY($1::uuid[]) OR t.client_id IS NULL)
        GROUP BY t.id, t.name, t.product_kind, t.client_id
        ORDER BY MAX(tv.created_at) DESC NULLS LAST`,
      cf.params,
    );
    return {
      data: r.rows.map((t) => ({
        id: t.id,
        name: t.name,
        productKind: t.product_kind,
        isGlobal: t.client_id === null,
        versionCount: t.version_count,
        latestVersion: t.latest_version,
        updatedAt: t.updated_at,
      })),
    };
  }

  /**
   * GET /school/projects/:id/stages — BW2 studio read (matrix row 3).
   *
   * Honest by construction: only the prototype's 9 studio steps that have a REAL
   * source are filled. `:id` accepts either a print project (`projects.id`) or a
   * design template (`templates.id`, which is what GET /school/projects returns —
   * the mobile studio selects a template). Everything is campus-scoped; a foreign
   * id is 404 (empty-not-leak).
   *
   * Sources:
   *   project        projects (name/status/product_kind/created_at)
   *   templates      templates + template_versions (version count / latest)
   *   designs        template_versions rows (approved_at)
   *   instances      project_design_instances (+ status)
   *   rules          project_field_mappings (mapped|missing|type_mismatch)
   *   validation     proof_checksums (Render Core hashes) + mapping status
   *   proofs         proofs + proof_reviews (draft/sent/approved/changes)
   *   orders         print_orders + production_jobs + production_stage_events
   *   history        every timestamp above, chronological
   * Stages with no school-visible source (allocation) say so explicitly —
   * `status:'not_available'` + reason, never a fabricated count.
   */
  async projectStages(user: AuthedUser, projectId: string) {
    this.assertAdminOrCoordinator(user);
    this.assertUuidId(projectId, 'PROJECT_NOT_FOUND');
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);
    // The project query binds the id as $1, so the campus array takes $2.
    const scope = cf.clause.replace('client_id =', 'p.client_id =').replace('$1', '$2');

    // 1. A print project (projects.id) of the caller's own campuses?
    const proj = await this.pool.query(
      `SELECT p.id, p.name, p.product_kind, p.status, p.created_at, p.updated_at
         FROM projects p
        WHERE p.id = $1${scope} AND p.deleted_at IS NULL
        LIMIT 1`,
      [projectId, ...cf.params],
    );
    // 2. Else a design template (templates.id) — a global template is visible to
    //    every campus (GET /school/projects already shows it).
    const tpl = proj.rows.length ? { rows: [] as any[] } : await this.pool.query(
      `SELECT t.id, t.name, t.product_kind, t.client_id,
              COUNT(tv.id)::int AS version_count, MAX(tv.version) AS latest_version,
              MAX(tv.created_at) AS updated_at
         FROM templates t
         LEFT JOIN template_versions tv ON tv.template_id = t.id
        WHERE t.id = $2 AND (t.client_id = ANY($1::uuid[]) OR t.client_id IS NULL OR $3::boolean)
        GROUP BY t.id, t.name, t.product_kind, t.client_id`,
      [campuses, projectId, this.isSuperAdmin(user)],
    );
    if (!proj.rows.length && !tpl.rows.length) {
      throw new NotFoundException({ code: 'PROJECT_NOT_FOUND' });
    }

    const isProject = proj.rows.length > 0;
    const head = isProject
      ? {
          kind: 'project',
          id: proj.rows[0].id,
          name: proj.rows[0].name,
          productKind: proj.rows[0].product_kind,
          status: proj.rows[0].status,
          createdAt: proj.rows[0].created_at,
          updatedAt: proj.rows[0].updated_at,
        }
      : {
          kind: 'template',
          id: tpl.rows[0].id,
          name: tpl.rows[0].name,
          productKind: tpl.rows[0].product_kind,
          status: 'template',
          isGlobal: tpl.rows[0].client_id === null,
          versionCount: tpl.rows[0].version_count,
          latestVersion: tpl.rows[0].latest_version,
          createdAt: null,
          updatedAt: tpl.rows[0].updated_at,
        };

    // 3. Real pipeline rows for this id.
    const [versions, instances, mappings, proofs, orders] = await Promise.all([
      isProject
        ? this.pool.query(
            `SELECT tv.id, tv.version, tv.approved_at, tv.created_at, t.name AS template_name
               FROM project_design_instances pdi
               JOIN template_versions tv ON tv.id = pdi.template_version_id
               JOIN templates t ON t.id = tv.template_id
              WHERE pdi.project_id = $1
              ORDER BY tv.version DESC`,
            [projectId],
          )
        : this.pool.query(
            `SELECT tv.id, tv.version, tv.approved_at, tv.created_at, t.name AS template_name
               FROM template_versions tv JOIN templates t ON t.id = tv.template_id
              WHERE tv.template_id = $1
              ORDER BY tv.version DESC`,
            [projectId],
          ),
      isProject
        ? this.pool.query(
            `SELECT id, status, source_revision, instance_revision, created_at, updated_at
               FROM project_design_instances WHERE project_id = $1 ORDER BY instance_revision`,
            [projectId],
          )
        : this.pool.query(
            `SELECT pdi.id, pdi.status, pdi.source_revision, pdi.instance_revision,
                    pdi.created_at, pdi.updated_at
               FROM project_design_instances pdi
               JOIN template_versions tv ON tv.id = pdi.template_version_id
              WHERE tv.template_id = $1 ORDER BY pdi.created_at`,
            [projectId],
          ),
      isProject
        ? this.pool.query(
            `SELECT pfm.status, COUNT(*)::int AS n
               FROM project_field_mappings pfm
               JOIN project_design_instances pdi ON pdi.id = pfm.instance_id
              WHERE pdi.project_id = $1
              GROUP BY pfm.status`,
            [projectId],
          )
        : this.pool.query(
            `SELECT pfm.status, COUNT(*)::int AS n
               FROM project_field_mappings pfm
               JOIN project_design_instances pdi ON pdi.id = pfm.instance_id
               JOIN template_versions tv ON tv.id = pdi.template_version_id
              WHERE tv.template_id = $1
              GROUP BY pfm.status`,
            [projectId],
          ),
      isProject
        ? this.pool.query(
            `SELECT pr.id, pr.version, pr.status, pr.created_at, pr.updated_at,
                    COUNT(pc.proof_id)::int AS checksum_count
               FROM proofs pr
               LEFT JOIN proof_checksums pc ON pc.proof_id = pr.id
              WHERE pr.project_id = $1
              GROUP BY pr.id ORDER BY pr.version DESC`,
            [projectId],
          )
        : this.pool.query(
            `SELECT pr.id, pr.version, pr.status, pr.created_at, pr.updated_at,
                    COUNT(pc.proof_id)::int AS checksum_count
               FROM proofs pr
               LEFT JOIN proof_checksums pc ON pc.proof_id = pr.id
               JOIN project_design_instances pdi ON pdi.project_id = pr.project_id
               JOIN template_versions tv ON tv.id = pdi.template_version_id
              WHERE tv.template_id = $1
              GROUP BY pr.id ORDER BY pr.version DESC`,
            [projectId],
          ),
      isProject
        ? this.pool.query(
            `SELECT po.id, po.order_no, po.status, po.version, po.created_at,
                    po.confirmed_at, po.released_at, pj.id AS job_id, pj.status AS job_status
               FROM print_orders po
               LEFT JOIN production_jobs pj ON pj.print_order_id = po.id
              WHERE po.project_id = $1 ORDER BY po.created_at DESC`,
            [projectId],
          )
        : tpl.rows[0]
          ? this.pool.query(
              `SELECT po.id, po.order_no, po.status, po.version, po.created_at,
                      po.confirmed_at, po.released_at, pj.id AS job_id, pj.status AS job_status
                 FROM print_orders po
                 LEFT JOIN production_jobs pj ON pj.print_order_id = po.id
                 JOIN projects p ON p.id = po.project_id
                WHERE p.name = $2 AND p.client_id = ANY($1::uuid[])`,
              [campuses, tpl.rows[0].name],
            )
          : Promise.resolve({ rows: [] as any[] }),
    ]);

    // 4. Production stage events for those jobs (dispatch proof).
    const jobIds = orders.rows.map((o) => o.job_id).filter(Boolean);
    const stageEvents = jobIds.length
      ? await this.pool.query(
          `SELECT stage, status, created_at FROM production_stage_events
            WHERE job_id = ANY($1::uuid[]) ORDER BY created_at`,
          [jobIds],
        )
      : { rows: [] as any[] };

    const mapCount = (s: string) => mappings.rows.find((m: any) => m.status === s)?.n ?? 0;
    const mapped = mapCount('mapped');
    const mismatched = mapCount('missing') + mapCount('type_mismatch');

    const stage = (key: string, label: string, status: string, extra: Record<string, unknown> = {}) =>
      ({ key, label, status, ...extra });

    const stages = [
      stage('designs', 'Designs', versions.rows.length ? 'done' : 'pending', {
        count: versions.rows.length,
        latest: versions.rows[0]?.version ?? null,
        templateName: versions.rows[0]?.template_name ?? head.name,
        approvedAt: versions.rows[0]?.approved_at ?? null,
      }),
      stage('instances', 'Instances', instances.rows.length ? 'done' : 'pending', {
        count: instances.rows.length,
        statuses: instances.rows.reduce((acc: Record<string, number>, i: any) => {
          acc[i.status] = (acc[i.status] ?? 0) + 1;
          return acc;
        }, {}),
        latestAt: instances.rows.length ? instances.rows[instances.rows.length - 1].updated_at : null,
      }),
      stage('rules', 'Field rules', mapped + mismatched ? 'done' : 'pending', {
        mapped,
        missing: mismatched,
        detail: mapped + mismatched ? undefined : 'No field mapping recorded yet',
      }),
      stage('allocation', 'Allocation', 'not_available', {
        reason: 'Per-class / per-record allocation is stored on the design instance applicability JSON and has no school-scoped read yet',
      }),
      stage('validation', 'Validation', proofs.rows.length ? 'done' : 'pending', {
        checksums: proofs.rows.reduce((n: number, p: any) => n + p.checksum_count, 0),
        mismatchedFields: mismatched,
      }),
      stage('proofs', 'Proofs', proofs.rows.length ? 'done' : 'pending', {
        count: proofs.rows.length,
        byStatus: proofs.rows.reduce((acc: Record<string, number>, p: any) => {
          acc[p.status] = (acc[p.status] ?? 0) + 1;
          return acc;
        }, {}),
      }),
      stage('orders', 'Orders', orders.rows.length ? 'done' : 'pending', {
        count: orders.rows.length,
        orders: orders.rows.map((o: any) => ({
          id: o.id, orderNo: o.order_no, status: o.status, version: o.version,
          createdAt: o.created_at, confirmedAt: o.confirmed_at, releasedAt: o.released_at,
          jobStatus: o.job_status ?? null,
        })),
      }),
      stage('production', 'Production', stageEvents.rows.length ? 'done' : 'pending', {
        events: stageEvents.rows.length,
        lastStage: stageEvents.rows.length ? stageEvents.rows[stageEvents.rows.length - 1].stage : null,
        stages: [...new Set(stageEvents.rows.map((e: any) => e.stage))],
      }),
      stage('changes', 'Version history', 'done', {
        templateVersions: versions.rows.length,
        instances: instances.rows.length,
        proofs: proofs.rows.length,
        orders: orders.rows.length,
      }),
    ];

    // 5. Chronological history from real timestamps only.
    const history: any[] = [];
    const push = (at: any, event: string, detail: string) => {
      if (at) history.push({ at, event, detail });
    };
    if (isProject) push(head.createdAt, 'project_created', `Project "${head.name}" created`);
    for (const v of versions.rows) {
      push(v.created_at, 'template_version', `Design version v${v.version} (${v.template_name})`);
      if (v.approved_at) push(v.approved_at, 'design_approved', `Design version v${v.version} approved`);
    }
    for (const i of instances.rows) push(i.created_at, 'instance_created', `Design instance #${i.instance_revision} (${i.status})`);
    for (const p of proofs.rows) push(p.created_at, 'proof_created', `Proof v${p.version} (${p.status})`);
    for (const o of orders.rows) {
      push(o.created_at, 'order_created', `Order ${o.order_no} (${o.status})`);
      push(o.confirmed_at, 'order_confirmed', `Order ${o.order_no} confirmed`);
      push(o.released_at, 'order_released', `Order ${o.order_no} released to production`);
    }
    for (const e of stageEvents.rows) push(e.created_at, `production_${e.stage}`, `Production ${e.stage} ${e.status}`);
    history.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

    return {
      data: { ...head, stages, history },
      meta: {
        available: true,
        // Honest count of what a school can actually see on this pipeline.
        stagesAvailable: stages.filter((s) => s.status !== 'not_available').length,
        stagesTotal: stages.length,
        note: 'Allocation is the only prototype step with no school-scoped source; every other step is derived from design / proof / order / production rows.',
      },
    };
  }


  async attendanceTrend(user: AuthedUser, days: number) {
    // D-82 (security, D-75 class): this is a SCHOOL-WIDE aggregate. The route is
    // `@RequireScope('client')`-only, and every client-scoped role (student,
    // parent, driver) carries that claim — so the service must gate the ROLE.
    // Intended caller: the coordinator app's attendance chart
    // (`lib/coordinator/coordinator_screens.dart`).
    this.assertAdminOrCoordinator(user);
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);
    const n = Math.min(Number(days) || 14, 60);
    const r = await this.pool.query(
      `SELECT a.att_date,
              COUNT(*) FILTER (WHERE a.status = 'present')::int  AS present,
              COUNT(*) FILTER (WHERE a.status = 'absent')::int   AS absent,
              COUNT(*) FILTER (WHERE a.status = 'late')::int     AS late,
              COUNT(*)::int                                       AS total
         FROM attendance a
        WHERE a.client_id = ANY($1::uuid[]) AND a.att_date >= CURRENT_DATE - ($2::int - 1)
        GROUP BY a.att_date
        ORDER BY a.att_date`,
      [...cf.params, n],
    );
    return {
      data: r.rows.map((d) => ({
        date: d.att_date,
        present: d.present,
        absent: d.absent,
        late: d.late,
        total: d.total,
      })),
    };
  }

  /** GET /school/notices — the caller's own school notices (newest first). */
  async notices(user: AuthedUser) {
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);
    const r = await this.pool.query(
      `SELECT id, title, body, created_at, read_at, target_scope, target_ids, attachments, push_enabled, voice_call_enabled
         FROM notices
        WHERE client_id = ANY($1::uuid[]) AND deleted_at IS NULL
        ORDER BY created_at DESC`,
      cf.params,
    );
    return {
      data: r.rows.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        createdAt: n.created_at,
        readAt: n.read_at ?? null,
        targetScope: n.target_scope ?? 'full_school',
        targetIds: n.target_ids ?? [],
        attachments: n.attachments ?? [],
        pushEnabled: n.push_enabled ?? false,
        voiceCallEnabled: n.voice_call_enabled ?? false,
      })),
    };
  }

  /** POST /school/notices — publish a notice to the caller's own school. */
  async createNotice(user: AuthedUser, dto: CreateNoticeDto) {
    this.assertAdminOrCoordinator(user);
    const clientId = await this.resolveWriteCampus(user, dto.campusId);
    if (!dto.title) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'title is required' });
    }
    const scope = this.normalizeNoticeScope(dto.targetScope);
    const targetIds = this.normalizeNoticeTargetIds(dto.targetIds);
    const attachments = this.normalizeNoticeAttachments(dto.attachments);
    const push = dto.pushEnabled === true;
    const voiceCall = dto.voiceCallEnabled === true;
    const r = await this.pool.query(
      `INSERT INTO notices (client_id, title, body, created_by, target_scope, target_ids, attachments, push_enabled, voice_call_enabled)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, title, body, created_at, target_scope, target_ids, attachments, push_enabled, voice_call_enabled`,
      [clientId, dto.title, dto.body ?? null, user.sub, scope, targetIds, JSON.stringify(attachments), push, voiceCall],
    );
    const n = r.rows[0];
    // PUSH INFRASTRUCTURE (owner-approved "A+B", 2026-12-20): a voice-call
    // notice fans out to every target user's active subscriptions. FIRE AND
    // FORGET on purpose — a push failure (or an unconfigured channel) must
    // never fail or slow the notice create. PushService never throws.
    if (this.pushService) {
      void this.pushService
        .notifyVoiceCall({
          clientId,
          noticeId: n.id,
          noticeTitle: n.title,
          targetScope: n.target_scope ?? scope,
          targetIds: Array.isArray(n.target_ids) ? n.target_ids : targetIds,
          pushEnabled: n.push_enabled ?? push,
          voiceCallEnabled: n.voice_call_enabled ?? voiceCall,
        })
        .catch((e) => {
          // eslint-disable-next-line no-console
          console.error(`push: notice ${n.id} fan-out rejected: ${e?.message ?? e}`);
        });
    }
    return {
      data: {
        id: n.id,
        title: n.title,
        body: n.body,
        createdAt: n.created_at,
        targetScope: n.target_scope,
        targetIds: n.target_ids,
        attachments: n.attachments,
        pushEnabled: n.push_enabled ?? false,
        voiceCallEnabled: n.voice_call_enabled ?? false,
      },
    };
  }

  /** PR21 scope ∈ {full_school, class, student, teacher, staff}; default full_school. */
  private normalizeNoticeScope(raw?: string): string {
    const s = (raw ?? 'full_school').toLowerCase();
    return ['full_school', 'class', 'student', 'teacher', 'staff'].includes(s) ? s : 'full_school';
  }

  /** target_ids must be a uuid array; anything malformed is dropped (never a 500). */
  private normalizeNoticeTargetIds(raw?: string[]): string[] {
    if (!Array.isArray(raw)) return [];
    return raw.filter((x) => typeof x === 'string' && this.isUuid(x));
  }

  /** Attachments must be {type, ...} with type ∈ {image,pdf,voice}; malformed entries dropped. */
  private normalizeNoticeAttachments(raw?: NoticeAttachmentDto[]): NoticeAttachmentDto[] {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (a) =>
          a &&
          typeof a === 'object' &&
          ['image', 'pdf', 'voice'].includes(String(a.type)) &&
          (typeof a.assetId === 'string' || typeof a.name === 'string'),
      )
      .map((a) => ({
        type: String(a.type) as 'image' | 'pdf' | 'voice',
        assetId: typeof a.assetId === 'string' ? a.assetId : undefined,
        name: typeof a.name === 'string' ? a.name : undefined,
        size: typeof a.size === 'number' ? a.size : undefined,
        durationSec: typeof a.durationSec === 'number' ? a.durationSec : undefined,
      }));
  }

  /** POST /school/notices/asset — store an attachment (image/pdf/voice) privately; returns only a receipt. */
  async uploadNoticeAsset(user: AuthedUser, file: any, typeRaw?: string) {
    this.assertAdminOrCoordinator(user);
    if (!file || !file.buffer) {
      throw new BadRequestException({ code: 'NOTICE_FILE_REQUIRED', message: 'Attach a file to upload.' });
    }
    const type = String(typeRaw ?? '').toLowerCase();
    if (!['image', 'pdf', 'voice'].includes(type)) {
      throw new BadRequestException({ code: 'NOTICE_INVALID_TYPE', message: 'Unknown attachment type (image|pdf|voice).' });
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException({ code: 'NOTICE_TOO_LARGE', message: 'Each attachment must be 10 MB or smaller.' });
    }
    const ext = this.extForNotice(file.originalname, type);
    const rel = this.saveUpload(file.buffer, ext);
    return {
      data: {
        assetId: rel,
        name: file.originalname ?? rel,
        type,
        size: file.size,
      },
    };
  }

  private extForNotice(originalname: string | undefined, type: string): string {
    const dot = (originalname ?? '').lastIndexOf('.');
    if (dot >= 0) {
      const ext = originalname!.slice(dot).toLowerCase();
      if (/^\.[a-z0-9]{1,5}$/.test(ext)) return ext;
    }
    return type === 'image' ? '.png' : type === 'pdf' ? '.pdf' : '.m4a';
  }

  /** GET /school/notices/asset/:assetId — serve a notice attachment the caller's
   *  own school can see. Tenant-scoped: the asset must belong to a notice in the
   *  caller's campuses (empty-not-leak); the path is guarded against traversal. */
  async serveNoticeAsset(user: AuthedUser, assetId: string, res: any) {
    if (
      typeof assetId !== 'string' ||
      !assetId.startsWith('uploads/') ||
      assetId.includes('..') ||
      assetId.includes('\\') ||
      assetId.length > 255
    ) {
      throw new NotFoundException({ code: 'NOTICE_ASSET_NOT_FOUND', message: 'Attachment not found.' });
    }
    const campuses = await this.resolveReadCampuses(user);
    const n = await this.pool.query(
      `SELECT 1 FROM notices
        WHERE client_id = ANY($1::uuid[]) AND deleted_at IS NULL
          AND attachments @> $2::jsonb
        LIMIT 1`,
      [campuses, JSON.stringify([{ assetId }])],
    );
    if (!n.rowCount) {
      throw new NotFoundException({ code: 'NOTICE_ASSET_NOT_FOUND', message: 'Attachment not found.' });
    }
    const abs = path.resolve(process.cwd(), assetId);
    if (!fs.existsSync(abs)) {
      throw new NotFoundException({ code: 'NOTICE_ASSET_NOT_FOUND', message: 'Attachment file missing.' });
    }
    const buf = fs.readFileSync(abs);
    res.setHeader('Content-Type', this.mimeForNoticeAsset(assetId));
    res.setHeader('Cache-Control', 'private, max-age=300');
    return buf;
  }

  private mimeForNoticeAsset(assetId: string): string {
    const ext = assetId.slice(assetId.lastIndexOf('.')).toLowerCase();
    if (ext === '.pdf') return 'application/pdf';
    if (ext === '.png') return 'image/png';
    if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
    if (ext === '.webp') return 'image/webp';
    if (ext === '.gif') return 'image/gif';
    if (ext === '.m4a' || ext === '.mp4' || ext === '.aac') return 'audio/mp4';
    if (ext === '.wav') return 'audio/wav';
    if (ext === '.ogg') return 'audio/ogg';
    if (ext === '.mp3') return 'audio/mpeg';
    return 'application/octet-stream';
  }

  private isUuid(s: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
  }

  /** PATCH /school/notices/read-all — mark the caller's own school notices read (0028). */
  async markAllNoticesRead(user: AuthedUser) {
    const allowed = await this.resolveReadCampuses(user);
    const r = await this.pool.query(
      `UPDATE notices SET read_at = now()
        WHERE client_id = ANY($1::uuid[]) AND read_at IS NULL
        RETURNING id`,
      [allowed],
    );
    return { data: { marked: r.rowCount } };
  }

  /** PATCH /school/notices/:id/read — mark ONE of the caller's own notices read (0028). */
  async markNoticeRead(user: AuthedUser, noticeId: string) {
    this.assertUuidId(noticeId, 'NOTICE_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const r = await this.pool.query(
      `UPDATE notices SET read_at = now()
        WHERE id = $1 AND client_id = ANY($2::uuid[]) AND deleted_at IS NULL AND read_at IS NULL
        RETURNING id, read_at`,
      [noticeId, allowed],
    );
    const n = r.rows[0];
    if (!n) throw new NotFoundException({ code: 'NOTICE_NOT_FOUND' });
    return { data: { id: n.id, readAt: n.read_at } };
  }

  /** GET /school/complaints — the caller's own school complaints (newest first). */
  async complaints(user: AuthedUser) {
    // D-87 (security, D-76/D-79 class): this is the SCHOOL-WIDE grievance
    // ledger, `detail` included. The route carries `@RequireScope('client')`
    // only and every client-scoped role (student/parent/teacher/staff/driver)
    // carries that claim — so the ROLE gate lives here. Shipped callers are
    // the coordinator + owner screens (`schoolComplaints()`), both school
    // authority; no end-recipient screen reads this ledger.
    this.assertAdminOrCoordinator(user);
    const campuses = await this.resolveReadCampuses(user);
    const cf = this.campusFilter(campuses);
    const r = await this.pool.query(
      `SELECT id, subject, detail, status, created_at
         FROM complaints
        WHERE client_id = ANY($1::uuid[]) AND deleted_at IS NULL
        ORDER BY created_at DESC`,
      cf.params,
    );
    return {
      data: r.rows.map((c) => ({
        id: c.id,
        subject: c.subject,
        detail: c.detail,
        status: c.status,
        createdAt: c.created_at,
      })),
    };
  }

  /**
   * PATCH /school/complaints/:id — set the status of the caller's OWN
   * complaint. Only rows of the caller's school are touchable; a foreign id →
   * 404. Status validated against the open/resolved/closed lifecycle.
   */
  async updateComplaintStatus(user: AuthedUser, complaintId: string, dto: UpdateComplaintDto) {
    this.assertAdminOrCoordinator(user);
    this.assertUuidId(complaintId, 'COMPLAINT_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    if (!dto.status || !(COMPLAINT_STATUSES as readonly string[]).includes(dto.status)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `status must be one of ${COMPLAINT_STATUSES.join(', ')}` });
    }
    const r = await this.pool.query(
      `UPDATE complaints SET status = $1, updated_at = now()
        WHERE id = $2 AND client_id = ANY($3::uuid[]) AND deleted_at IS NULL
        RETURNING id, subject, detail, status, created_at`,
      [dto.status, complaintId, allowed],
    );
    const c = r.rows[0];
    if (!c) throw new NotFoundException({ code: 'COMPLAINT_NOT_FOUND' });
    return { data: { id: c.id, subject: c.subject, detail: c.detail, status: c.status, createdAt: c.created_at } };
  }

  /**
   * POST /school/students/:id/send-for-printing (P1-3 §20.8 / D8).
   * A school-side role releases ONE student's ID-card data for printing. The
   * vendor card build is denied until this is set (cards.buildCard gate);
   * defaults to 'not_sent'. Teacher is class-scoped (matrix §6).
   *
   * OWNER RULES (2026-12-20) — the release is validated SERVER-SIDE against the
   * school's own Form Settings document (`required:true && show:true` fields with
   * a blank value in the record):
   *  1. a NON-authority role (teacher / staff / anything not in
   *     PRINT_CLARIFICATION_AUTHORITY_ROLES) may not release an incomplete
   *     record at all → 400 REQUIRED_FIELDS_MISSING, even if it sends
   *     clarifications (no bypass);
   *  2. an AUTHORITY role (Principal / Super Principal / Vice Principal /
   *     Co-ordinator / Owner) may release it ONLY with one clarification per
   *     blank required field → otherwise 400 CLARIFICATION_REQUIRED; the
   *     clarifications are persisted in `card_print_clarifications` (migration
   *     0071) and echoed in the `send_print` card event's metadata.
   */
  async sendForPrinting(user: AuthedUser, studentId: string, dto?: SendPrintDto) {
    const allowed = await this.resolveReadCampuses(user);
    if (!this.isSuperAdmin(user) && !(SEND_FOR_PRINTING_ROLES as readonly string[]).includes(user.role)) {
      throw new ForbiddenException({ code: 'NOT_PERMITTED', message: 'You are not permitted to send students for printing' });
    }
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const s = await this.pool.query(
      `SELECT s.id, s.class_id, s.client_id, s.admission_no, s.full_name, s.roll_no,
              s.profile, s.custom_fields, c.name AS class_name
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.id = $1 AND s.client_id = ANY($2::uuid[]) AND s.deleted_at IS NULL`,
      [studentId, allowed],
    );
    const student = s.rows[0];
    if (!student) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    await this.assertTeacherClassScope(user, student.class_id ?? null);

    // ── Owner rules 1+2: the required-field gate (never client-trusted) ──────
    const missing = await this.missingRequiredFields(student);
    const isAuthority =
      this.isSuperAdmin(user) || (PRINT_CLARIFICATION_AUTHORITY_ROLES as readonly string[]).includes(user.role);
    let clarifications: { fieldKey: string; label: string; reason: string }[] = [];
    if (missing.length) {
      if (!isAuthority) {
        // Rule 1: teacher / staff / any non-authority role cannot release an
        // incomplete record. A clarification does NOT unlock this.
        throw new BadRequestException({
          code: 'REQUIRED_FIELDS_MISSING',
          message:
            'This record is missing required fields; only the Principal, Vice Principal or Co-ordinator can send it with clarifications',
          fields: missing,
        });
      }
      const supplied = this.validateClarifications(dto?.clarifications);
      const byKey = new Map<string, string>();
      for (const c of supplied) if (!byKey.has(c.fieldKey)) byKey.set(c.fieldKey, c.reason);
      const unanswered = missing.filter((f) => !byKey.has(f.key));
      if (unanswered.length) {
        // Rule 2: every blank required field needs its own reason.
        throw new BadRequestException({
          code: 'CLARIFICATION_REQUIRED',
          message: 'Every missing required field needs a clarification before this record can be sent for printing',
          fields: unanswered,
        });
      }
      clarifications = missing.map((f) => ({ fieldKey: f.key, label: f.label, reason: byKey.get(f.key) as string }));
    }

    await this.pool.query(
      `UPDATE students SET print_release_status='sent', sent_for_printing_by=$1, sent_for_printing_at=now()
       WHERE id = $2 AND client_id = ANY($3::uuid[])`,
      [user.sub, studentId, allowed],
    );
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [user.sub, 'cards.sent_for_printing', `student:${studentId}`, String(student.client_id),
       JSON.stringify({ via: 'school_side', clarifications })],
    );
    // Persist the clarifications (append-only; read back by tracking / card-payload).
    for (const c of clarifications) {
      await this.pool.query(
        `INSERT INTO card_print_clarifications
           (client_id, student_id, field_key, field_label, reason, actor_user_id, actor_role)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [student.client_id, studentId, c.fieldKey, c.label, c.reason, user.sub, user.role],
      );
    }
    // BW3 item 1: send-print is a card stage change → append the history row.
    await this.recordCardEvent({
      studentId,
      clientId: student.client_id,
      stage: 'send_print',
      status: 'sent',
      actorId: user.sub,
      note: clarifications.length
        ? `sent for printing with ${clarifications.length} clarification(s)`
        : 'sent for printing',
      meta: { clarifications },
    });
    return {
      data: {
        id: studentId,
        print_release_status: 'sent',
        /** Blank required fields at send time (empty on a complete record). */
        missingRequired: missing,
        clarifications,
      },
    };
  }

  /**
   * The record's BLANK required fields, resolved from the school's Form Settings
   * `students` document (owner ruling 2026-12-19: that document is the single
   * source of truth). Only `show:true && required:true` fields count; a value of
   * null / '' / whitespace-only is blank. Same value mapping as the card payload
   * (`buildStudentCardPayload`), so send-print and the printed card can never
   * disagree about what is missing.
   */
  private async missingRequiredFields(student: {
    id: string;
    client_id: string;
    admission_no: string | null;
    full_name: string | null;
    roll_no: string | null;
    class_name: string | null;
    profile: any;
    custom_fields: any;
  }): Promise<{ key: string; label: string }[]> {
    const payload = await this.forms.buildStudentCardPayload(student.client_id, student);
    const out: { key: string; label: string }[] = [];
    for (const f of payload.fields) {
      if (f.required && this.isBlankValue(f.value)) out.push({ key: f.key, label: f.label });
    }
    for (const c of payload.custom) {
      if (c.required && this.isBlankValue(c.value)) out.push({ key: c.key, label: c.label });
    }
    return out;
  }

  /** null / undefined / '' / whitespace-only / empty array = blank. */
  private isBlankValue(v: unknown): boolean {
    if (v === null || v === undefined) return true;
    if (typeof v === 'string') return v.trim() === '';
    if (Array.isArray(v)) return v.length === 0;
    return false;
  }

  /**
   * Validate the send-print `clarifications` body: every entry needs a non-empty
   * `fieldKey` and a `reason` of 3–500 characters (owner rule: a clarification
   * must actually say why the field is not printed). Anything else → 400
   * VALIDATION. An absent/empty list is valid (a complete record needs none).
   */
  private validateClarifications(input: unknown): { fieldKey: string; reason: string }[] {
    if (input === undefined || input === null) return [];
    if (!Array.isArray(input)) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'clarifications must be an array of {fieldKey, reason}',
      });
    }
    return input.map((raw: any, i: number) => {
      const fieldKey = typeof raw?.fieldKey === 'string' ? raw.fieldKey.trim() : '';
      const reason = typeof raw?.reason === 'string' ? raw.reason.trim() : '';
      if (!fieldKey || fieldKey.length > 64) {
        throw new BadRequestException({
          code: 'VALIDATION',
          message: `clarifications[${i}].fieldKey is required (max 64 chars)`,
        });
      }
      if (reason.length < 3 || reason.length > 500) {
        throw new BadRequestException({
          code: 'VALIDATION',
          message: `clarifications[${i}].reason must be 3–500 characters`,
        });
      }
      return { fieldKey, reason };
    });
  }

  /**
   * The persisted send-print clarifications of ONE student (migration 0071),
   * campus-scoped. Defensive: a pre-0071 database returns an empty list rather
   * than breaking the whole tracking / card-payload read.
   */
  private async loadClarifications(
    clientIds: string[],
    studentId: string,
  ): Promise<{ fieldKey: string; label: string | null; reason: string; actor: string | null; actorRole: string | null; createdAt: string }[]> {
    try {
      const r = await this.pool.query(
        `SELECT c.field_key, c.field_label, c.reason, c.actor_role, u.full_name AS actor_name, c.created_at
           FROM card_print_clarifications c
           LEFT JOIN users u ON u.id = c.actor_user_id
          WHERE c.student_id = $1 AND c.client_id = ANY($2::uuid[])
          ORDER BY c.created_at ASC, c.id ASC
          LIMIT 200`,
        [studentId, clientIds],
      );
      return (r?.rows ?? []).map((x: any) => ({
        fieldKey: x.field_key,
        label: x.field_label ?? null,
        reason: x.reason,
        actor: x.actor_name ?? x.actor_role ?? null,
        actorRole: x.actor_role ?? null,
        createdAt: x.created_at,
      }));
    } catch {
      // Pre-0071 database (no card_print_clarifications table): the read must not
      // break — an empty list is the honest answer.
      return [];
    }
  }

  // ─────────────── BW3 item 1 — Card Status History ───────────────

  /**
   * GET /school/students/:id/card-events — append-only per-student ID-card
   * stage history (tracker_mobile.html "Card Status History", visible to
   * parents). Client-scoped: a foreign / soft-deleted id → 404. Rows are
   * written ONLY through CardEventsService.recordCardEvent(); this read never
   * derives or invents an event.
   */
  async listCardEvents(user: AuthedUser, studentId: string) {
    this.assertRoleIn(
      user,
      SCHOOL_ROSTER_READ_ROLES,
      'NOT_AUTHORISED',
      'Only a school role that uses the student roster may read its card history (D-105b)',
    );
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const own = await this.pool.query(
      `SELECT id, class_id FROM students WHERE id = $1 AND client_id = ANY($2::uuid[]) AND deleted_at IS NULL LIMIT 1`,
      [studentId, allowed],
    );
    if (!own.rows.length) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    // MATRIX §6 teacher class-scope (owner audit 2026-12-20, P0-1): the card
    // history is per-student PII-adjacent data (who did what, when) — a teacher
    // reads it for their OWN classes only; another class is 403 CLASS_SCOPE.
    await this.assertTeacherClassScope(user, own.rows[0].class_id ?? null);

    const r = await this.pool.query(
      `SELECT ce.stage, ce.status, ce.actor_id, u.full_name AS actor_name, ce.note, ce.created_at
         FROM card_events ce
         LEFT JOIN users u ON u.id = ce.actor_id
        WHERE ce.student_id = $1 AND ce.client_id = ANY($2::uuid[])
        ORDER BY ce.created_at ASC, ce.id ASC
        LIMIT 500`,
      [studentId, allowed],
    );
    return {
      data: r.rows.map((x: any) => ({
        stage: x.stage,
        status: x.status,
        actorId: x.actor_id ?? null,
        actorName: x.actor_name ?? (x.actor_id ? null : 'System'),
        note: x.note ?? null,
        at: x.created_at,
      })),
      meta: { count: r.rows.length },
    };
  }

  // ─────────────── BW3 item 2 — Lock Profile ───────────────

  /**
   * PATCH /school/students/:id/lock — `{locked:true|false, reason?}`.
   * "Prevent further edits once verified": a locked student refuses
   * PATCH /school/students/:id and the photo route with 409 PROFILE_LOCKED.
   * Principal / Super Principal / school_admin only (ADMIN_MANAGE_ROLES) +
   * Owner; audited; idempotent.
   */
  async setProfileLock(user: AuthedUser, studentId: string, dto: SetProfileLockDto) {
    if (!this.isSuperAdmin(user) && !(ADMIN_MANAGE_ROLES as readonly string[]).includes(user?.role ?? '')) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only the Principal, Super Principal or Owner may lock a student profile',
      });
    }
    if (typeof dto?.locked !== 'boolean') {
      throw new BadRequestException({ code: 'VALIDATION', message: 'locked must be true|false' });
    }
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const cur = await this.pool.query(
      `SELECT id, client_id, profile_locked_at FROM students
        WHERE id = $1 AND client_id = ANY($2::uuid[]) AND deleted_at IS NULL`,
      [studentId, allowed],
    );
    const row = cur.rows[0];
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    const r = await this.pool.query(
      `UPDATE students
          SET profile_locked_at = CASE WHEN $3::boolean THEN COALESCE(profile_locked_at, now()) ELSE NULL END,
              profile_locked_by = CASE WHEN $3::boolean THEN $2::uuid ELSE NULL END,
              updated_at = now()
        WHERE id = $1 AND client_id = ANY($4::uuid[]) AND deleted_at IS NULL
        RETURNING id, profile_locked_at, profile_locked_by`,
      [studentId, user.sub, dto.locked, allowed],
    );
    const updated = r.rows[0];
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [user.sub, dto.locked ? 'student.profile_locked' : 'student.profile_unlocked',
       `student:${studentId}`, String(row.client_id),
       JSON.stringify({ reason: dto.reason ?? null })],
    );
    await this.recordCardEvent({
      studentId,
      clientId: row.client_id,
      stage: 'status',
      status: dto.locked ? 'locked' : 'unlocked',
      actorId: user.sub,
      note: dto.reason ?? null,
    });
    return {
      data: {
        id: studentId,
        locked: updated.profile_locked_at !== null,
        lockedAt: updated.profile_locked_at ?? null,
        lockedBy: updated.profile_locked_by ?? null,
        message: dto.locked ? 'Prevent further edits once verified' : 'Profile unlocked — edits allowed',
      },
    };
  }

  // ─────────────── BW3 item 3 — Editable Parent Profile Link ───────────────

  /**
   * POST /school/students/:id/parent-link — mint a signed, expiring
   * parent-profile token for ONE student of the caller's OWN school (same HMAC
   * mechanism as the vCard QR link — `/identity/vcard/:token`, NOT a new scheme).
   * The public read (GET /public/parent-profile/:token) returns ONLY the
   * parent's own contact fields + the child's name/admission/class: no Aadhaar,
   * no RFID, no sibling data.
   */
  async parentLink(user: AuthedUser, studentId: string, dto?: CreateParentLinkDto) {
    this.assertRoleIn(
      user,
      SCHOOL_ROSTER_READ_ROLES,
      'NOT_AUTHORISED',
      'Only a school role may mint a parent profile link',
    );
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const r = await this.pool.query(
      `SELECT s.id, s.client_id, s.full_name, s.profile FROM students s
        WHERE s.id = $1 AND s.client_id = ANY($2::uuid[]) AND s.deleted_at IS NULL LIMIT 1`,
      [studentId, allowed],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    // The link only makes sense for a student whose parent contact exists.
    const p = (row.profile ?? {}) as Record<string, unknown>;
    if (!p.parentMobile && !p.fatherWhatsapp && !p.motherMobile && !p.motherWhatsapp && !p.fatherName && !p.motherName) {
      throw new ConflictException({
        code: 'PARENT_CONTACT_MISSING',
        message: 'No parent contact is on this student — add the parent details first',
      });
    }
    const days = Number(dto?.expiresInDays ?? 7);
    const ttl = Math.min(Math.max(Number.isFinite(days) ? days : 7, 1), 90) * 24 * 60 * 60;
    const token = mintIdentityToken(studentId, row.client_id, 'parent', ttl);
    const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
    const url = `/api/v1/public/parent-profile/${token}`;
    // Bind the minted token to the student's ONE `parent_links` row, so a later
    // PATCH {label,note} (and the PUBLIC read of this very token) hits the same
    // record. Degrades to "nothing stored" when 0070 is not applied yet — a mint
    // must never fail because the caption store is missing.
    let stored: Awaited<ReturnType<SchoolDataService['upsertParentLink']>> | null = null;
    try {
      stored = await this.upsertParentLink({
        studentId,
        clientId: String(row.client_id),
        userId: user.sub,
        tokenHash: tokenHash(token),
        url,
        expiresAt,
      });
    } catch {
      stored = null;
    }
    return {
      data: {
        token,
        url: stored?.url ?? url,
        expiresAt: stored?.expiresAt ?? expiresAt,
        label: stored?.label ?? null,
        note: stored?.note ?? null,
        studentId,
        studentName: row.full_name,
      },
    };
  }

  // ─────────────── BW3 item 3b — SAVE the parent profile link ───────────────

  /**
   * PATCH /school/students/:id/parent-link — SAVE the share sheet's
   * "Editable Parent Profile Link". The principal may
   *   * `url`           — correct the link (validated: https + known EdumID host
   *                       or a well-formed /public/parent-profile/<token> path),
   *   * `expiresInDays` — re-mint a fresh signed token (1–90 days) and store it,
   *   * `label`/`note`  — the caption the PARENT sees on the public page.
   * ONE live record per student (`parent_links`, migration 0070). The public
   * read GET /public/parent-profile/:token reflects the saved label/note.
   * A LOCKED profile refuses the save with 409 PROFILE_LOCKED (same rule as the
   * profile edit). Role gate: Principal / Super Principal / Owner only —
   * teacher, staff, parent and vendor callers get 403 NOT_AUTHORISED. The write
   * is audited in the append-only `audit_events` (action 'parent_link.saved').
   */
  async saveParentLink(user: AuthedUser, studentId: string, dto?: SaveParentLinkDto) {
    if (!this.isSuperAdmin(user) && !(ADMIN_MANAGE_ROLES as readonly string[]).includes(user?.role ?? '')) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only the Principal, Super Principal or Owner may edit the parent profile link',
      });
    }
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const d = dto ?? {};
    const hasUrl = d.url !== undefined && d.url !== null && String(d.url).trim() !== '';
    const hasLabel = d.label !== undefined;
    const hasNote = d.note !== undefined;
    const hasExpiry = d.expiresInDays !== undefined && d.expiresInDays !== null;
    if (!hasUrl && !hasLabel && !hasNote && !hasExpiry) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'Nothing to save — send url, label, note or expiresInDays',
      });
    }
    // label / note are parent-facing strings: bounded, trimmed, clearable.
    let label: string | null = null;
    if (hasLabel) {
      label = d.label === null ? null : String(d.label).trim();
      if (label !== null && label.length > 120) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'label must be 120 characters or fewer' });
      }
      if (label === '') label = null;
    }
    let note: string | null = null;
    if (hasNote) {
      note = d.note === null ? null : String(d.note).trim();
      if (note !== null && note.length > 500) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'note must be 500 characters or fewer' });
      }
      if (note === '') note = null;
    }
    // A saved `url` is shown to a parent — it must be a real EdumID link.
    let url: string | null = null;
    let hash: string | null = null;
    if (hasUrl) {
      const v = this.validateParentLinkUrl(String(d.url));
      url = v.url;
      hash = v.token ? tokenHash(v.token) : null;
    }
    // `expiresInDays` re-mints a fresh token (same HMAC scheme as the POST).
    let expiresAt: string | null = null;
    let token: string | null = null;
    if (hasExpiry) {
      const days = Number(d.expiresInDays);
      if (!Number.isFinite(days) || days < 1 || days > 90) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'expiresInDays must be between 1 and 90' });
      }
    }
    const allowed = await this.resolveReadCampuses(user);
    const cur = await this.pool.query(
      `SELECT id, client_id, full_name, profile, profile_locked_at FROM students
        WHERE id = $1 AND client_id = ANY($2::uuid[]) AND deleted_at IS NULL LIMIT 1`,
      [studentId, allowed],
    );
    const row = cur.rows[0];
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    this.assertNotLocked(row);
    if (hasExpiry) {
      // A minted link exposes the parent's contact fields — they must exist.
      const p = (row.profile ?? {}) as Record<string, unknown>;
      if (!p.parentMobile && !p.fatherWhatsapp && !p.motherMobile && !p.motherWhatsapp && !p.fatherName && !p.motherName) {
        throw new ConflictException({
          code: 'PARENT_CONTACT_MISSING',
          message: 'No parent contact is on this student — add the parent details first',
        });
      }
      const ttl = Math.round(Number(d.expiresInDays)) * 24 * 60 * 60;
      token = mintIdentityToken(studentId, row.client_id, 'parent', ttl);
      url = `/api/v1/public/parent-profile/${token}`;
      hash = tokenHash(token);
      expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
    }
    const saved = await this.upsertParentLink({
      studentId,
      clientId: String(row.client_id),
      userId: user.sub,
      tokenHash: hash,
      url,
      label,
      note,
      expiresAt,
      hasLabel,
      hasNote,
    });
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [user.sub, 'parent_link.saved', `student:${studentId}`, String(row.client_id),
       JSON.stringify({
         url: saved.url ?? url,
         label: saved.label ?? label,
         note: saved.note ?? note,
         expires_at: saved.expiresAt ?? expiresAt,
         reminted: hasExpiry,
       })],
    );
    return {
      data: {
        studentId,
        url: saved.url ?? url,
        label: saved.label ?? label,
        note: saved.note ?? note,
        expiresAt: saved.expiresAt ?? expiresAt,
        updatedAt: saved.updatedAt ?? new Date().toISOString(),
        updatedBy: saved.updatedBy ?? user.sub,
        // Only set on a re-mint — lets the client refresh the copied link.
        token,
      },
    };
  }

  /**
   * The ONE `parent_links` row per student (migration 0070). The POST mint and
   * the PATCH save both write through here, so the PUBLIC read
   * GET /public/parent-profile/:token resolves the very same record the school
   * just saved. Unset columns keep their stored value (COALESCE / CASE): a
   * label-only save never wipes the token, a re-mint never wipes the caption.
   */
  private async upsertParentLink(p: {
    studentId: string;
    clientId: string;
    userId: string;
    tokenHash?: string | null;
    url?: string | null;
    label?: string | null;
    note?: string | null;
    expiresAt?: string | null;
    hasLabel?: boolean;
    hasNote?: boolean;
  }): Promise<{
    url: string | null;
    label: string | null;
    note: string | null;
    expiresAt: string | null;
    updatedAt: string | null;
    updatedBy: string | null;
  }> {
    const saved = await this.pool.query(
      `INSERT INTO parent_links AS pl
         (student_id, client_id, token_hash, url, label, note, expires_at, created_by, updated_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, now())
       ON CONFLICT (student_id) DO UPDATE SET
         token_hash = COALESCE(EXCLUDED.token_hash, pl.token_hash),
         url        = COALESCE(EXCLUDED.url, pl.url),
         expires_at = COALESCE(EXCLUDED.expires_at, pl.expires_at),
         label      = CASE WHEN $9::boolean THEN EXCLUDED.label ELSE pl.label END,
         note       = CASE WHEN $10::boolean THEN EXCLUDED.note ELSE pl.note END,
         updated_by = EXCLUDED.updated_by,
         updated_at = now()
       RETURNING url, label, note, expires_at, updated_at, updated_by`,
      [p.studentId, p.clientId, p.tokenHash ?? null, p.url ?? null, p.label ?? null,
       p.note ?? null, p.expiresAt ?? null, p.userId, !!p.hasLabel, !!p.hasNote],
    );
    const row = (saved.rows[0] ?? {}) as Record<string, any>;
    return {
      url: row.url ?? null,
      label: row.label ?? null,
      note: row.note ?? null,
      expiresAt: row.expires_at ?? null,
      updatedAt: row.updated_at ?? null,
      updatedBy: row.updated_by ?? null,
    };
  }

  /**
   * A saved parent-profile `url` is rendered to a PARENT, so it is never a
   * free-form redirect: it must be https (http only on loopback / private-LAN
   * hosts — that is how the dev app reaches the backend), must not carry
   * credentials, and must either live on a known EdumID host
   * (`PARENT_LINK_ALLOWED_HOSTS` overrides the default list) or carry a
   * well-formed /public/parent-profile/<token> path.
   */
  private validateParentLinkUrl(raw: string): { url: string; token: string | null } {
    const s = String(raw ?? '').trim();
    if (!s || s.length > 1024) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'url must be 1–1024 characters' });
    }
    let u: URL;
    try {
      u = new URL(s);
    } catch {
      throw new BadRequestException({ code: 'VALIDATION', message: 'url must be an absolute URL' });
    }
    const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    const isLocal =
      host === 'localhost' || host === '127.0.0.1' || host === '::1' ||
      /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && isLocal)) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'url must use https' });
    }
    if (u.username || u.password) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'url must not carry credentials' });
    }
    if (!isLocal && !this.parentLinkHostAllowed(host)) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'url host is not an EdumID host — save a /public/parent-profile link instead',
      });
    }
    const m = u.pathname.match(/\/public\/parent-profile\/([A-Za-z0-9._-]{20,})$/);
    if (u.pathname.includes('/public/parent-profile/') && !m) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'url carries a malformed parent-profile token' });
    }
    return { url: u.toString(), token: m ? m[1] : null };
  }

  /** Known EdumID hosts a saved parent link may point at (+ env override). */
  private parentLinkHostAllowed(host: string): boolean {
    const env = String(process.env.PARENT_LINK_ALLOWED_HOSTS ?? '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    const defaults = [
      'edumid.in',
      'www.edumid.in',
      'app.edumid.in',
      'edumid-production.up.railway.app',
      'edumid-web-production.up.railway.app',
      'edumid-flutter-web-production.up.railway.app',
    ];
    return env.includes(host) || defaults.includes(host);
  }

  // ─────────────── BW3 item 5 — Student → user link (admission login) ───────

  /**
   * POST /school/students/:id/link-user — provision / re-link the roster row's
   * login account so `{schoolCode, admissionNo}` login works.
   *   body `{}`            → create the D-021 student account (password = DOB
   *                          DDMMYYYY, phone = parent's mobile when free) and
   *                          set students.user_id (idempotent).
   *   body `{userId}`      → link an EXISTING user of the same campus
   *                          (parent/guardian account) instead.
   * A foreign student id → 404; a foreign userId → 404 (empty-not-leak).
   */
  async linkStudentUser(user: AuthedUser, studentId: string, dto: LinkStudentUserDto) {
    if (!this.isSuperAdmin(user) && !(ADMIN_MANAGE_ROLES as readonly string[]).includes(user?.role ?? '')) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only the Principal, Super Principal or Owner may link a student login',
      });
    }
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const r = await this.pool.query(
      `SELECT s.id, s.client_id, s.full_name, s.admission_no, s.profile, s.user_id,
              c.owner_vendor_id
         FROM students s JOIN clients c ON c.id = s.client_id
        WHERE s.id = $1 AND s.client_id = ANY($2::uuid[]) AND s.deleted_at IS NULL LIMIT 1`,
      [studentId, allowed],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    let userId: string;
    let mode: 'existing' | 'provisioned';
    if (dto?.userId) {
      this.assertUuidId(dto.userId, 'USER_NOT_FOUND');
      const u = await this.pool.query(
        `SELECT id FROM users WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL LIMIT 1`,
        [dto.userId, row.client_id],
      );
      if (!u.rows.length) throw new NotFoundException({ code: 'USER_NOT_FOUND' });
      await this.pool.query(
        `UPDATE students SET user_id = $1, updated_at = now() WHERE id = $2 AND client_id = ANY($3::uuid[])`,
        [dto.userId, studentId, allowed],
      );
      userId = dto.userId;
      mode = 'existing';
    } else {
      const p = (row.profile ?? {}) as Record<string, unknown>;
      const dob = String(p.dob ?? p.dateOfBirth ?? '');
      if (!dob) {
        throw new ConflictException({
          code: 'DOB_MISSING',
          message: 'This student has no date of birth on record — the login password derives from it. Add the DOB first.',
        });
      }
      const phone = (p.parentMobile ?? p.fatherWhatsapp ?? p.motherMobile ?? p.motherWhatsapp ?? null) as string | null;
      userId = await provisionStudentLogin(this.pool, {
        studentId,
        clientId: row.client_id,
        fullName: row.full_name,
        dob,
        phone,
        ownerVendorId: row.owner_vendor_id ?? null,
        createdBy: user.sub,
      });
      mode = 'provisioned';
    }
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [user.sub, 'student.user_linked', `student:${studentId}`, String(row.client_id),
       JSON.stringify({ user_id: userId, mode })],
    );
    return {
      data: {
        studentId,
        userId,
        linked: true,
        mode,
        admissionNo: row.admission_no,
        /** How the student signs in once linked (D-021 Option A). */
        login: { schoolCode: true, admissionNo: row.admission_no, password: 'DOB (DDMMYYYY) or registered mobile' },
      },
    };
  }

  // ─────────────── C36 — order request approve/reject (matrix row 34) ───────────────

  /**
   * POST /school/requests/:id/decide — `{decision:'approve'|'reject', note?}`.
   * The Principal's correction/request sheet (principal prototype: "Authorize
   * override" / "Reject"). Decides a school-raised order request
   * (`client_order_requests`, BW1 row 34/35) with the SAME decision vocabulary
   * and decision columns as the design change-request decide — no new state
   * machine, no new table. Principal / Super Principal / Owner only; a
   * foreign or already-decided request → 404 / 409.
   */
  async decideClientRequest(user: AuthedUser, requestId: string, dto: DecideRequestDto) {
    if (!this.isSuperAdmin(user) && !(ADMIN_MANAGE_ROLES as readonly string[]).includes(user?.role ?? '')) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only the Principal, Super Principal or Owner may decide a school request (C36)',
      });
    }
    const decision = dto?.decision;
    if (decision !== 'approve' && decision !== 'reject') {
      throw new BadRequestException({ code: 'VALIDATION', message: "decision must be 'approve'|'reject'" });
    }
    this.assertUuidId(requestId, 'REQUEST_NOT_FOUND');
    const allowed = await this.resolveReadCampuses(user);
    const cur = await this.pool.query(
      `SELECT id, client_id, status FROM client_order_requests WHERE id = $1 AND client_id = ANY($2::uuid[]) LIMIT 1`,
      [requestId, allowed],
    );
    const row = cur.rows[0];
    if (!row) throw new NotFoundException({ code: 'REQUEST_NOT_FOUND' });
    if (row.status !== 'pending') {
      throw new ConflictException({
        code: 'ALREADY_DECIDED',
        message: `This request is already ${row.status}`,
      });
    }
    const status = decision === 'approve' ? 'approved' : 'rejected';
    const r = await this.pool.query(
      `UPDATE client_order_requests
          SET status = $2, decided_by = $3, decided_at = now(), decision_note = $4, updated_at = now()
        WHERE id = $1 AND client_id = ANY($5::uuid[]) AND status = 'pending'
        RETURNING id, request_no, status, decided_at, decision_note`,
      [requestId, status, user.sub, dto.note ?? null, allowed],
    );
    if (!r.rows.length) throw new ConflictException({ code: 'ALREADY_DECIDED', message: 'This request was already decided' });
    const out = r.rows[0];
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [user.sub, `request.${status}`, `client_order_request:${requestId}`, String(row.client_id),
       JSON.stringify({ note: dto.note ?? null })],
    );
    return {
      data: {
        id: out.id,
        requestNo: out.request_no,
        status: out.status,
        decidedAt: out.decided_at,
        decisionNote: out.decision_note ?? null,
      },
    };
  }

  /**
   * GET /school/settings (P1-3 §20.8 / D8) — the parent/student channels the
   * Principal can toggle, for the caller's OWN school. Defaults applied
   * server-side (ON unless a settings row explicitly says OFF).
   *
   * D-104: the route carries `@RequireScope('client')` only, so without the gate
   * below every client-scoped token (student / parent / teacher / staff /
   * coordinator / driver) read the school's configuration surface. The allow-list
   * is the WRITE audience (`settings.manage`); the gate is the FIRST statement,
   * before `resolveReadCampuses`, so a refused caller performs zero DATA queries
   * (no campus resolve, no settings read; the guard's own set_config still runs).
   */
  async schoolSettings(user: AuthedUser) {
    this.assertRoleIn(
      user,
      SCHOOL_SETTINGS_ROLES,
      'NOT_AUTHORISED',
      'Only the Principal, Super Principal or Owner may read the school channel settings (D8)',
    );
    const campuses = await this.resolveReadCampuses(user);
    // Multi-campus (Owner platform / SP across several): a channel reads as
    // enabled unless EVERY accessible campus has explicitly disabled it.
    const anyEnabled = async (key: string) => {
      if (campuses.length === 1) {
        return clientSettingEnabled(this.pool, campuses[0], key);
      }
      const r = await this.pool.query(
        `SELECT value FROM settings
          WHERE scope='client' AND scope_id = ANY($1::uuid[])
            AND role_key IS NULL AND key = $2`,
        [campuses, key],
      );
      const disabled = r.rows.filter(
        (x) => typeof x.value === 'object' && x.value !== null && x.value.enabled === false,
      );
      // Disabled only when every campus carrying a row is disabled; a campus
      // with no row defaults to enabled.
      return disabled.length === 0 || disabled.length < r.rows.length;
    };
    const [parentPhoto, parentCorrection, studentPhoto, studentCorrection] = await Promise.all([
      anyEnabled(D8_SETTINGS.parentPhotoUpload),
      anyEnabled(D8_SETTINGS.parentCorrection),
      anyEnabled(D8_SETTINGS.studentPhotoUpload),
      anyEnabled(D8_SETTINGS.studentCorrection),
    ]);
    return {
      data: {
        parents: { photo_upload: parentPhoto, correction: parentCorrection },
        students: { photo_upload: studentPhoto, correction: studentCorrection },
      },
    };
  }

  /**
   * GET /school/campuses (SP6) — the campuses the authenticated user may access.
   * Role-gated to the settings audience (Principal / Super Principal / Owner +
   * platform admin) and denies BEFORE any data query (assertRoleIn first).
   *   - super_admin / admin (platform) → every live campus.
   *   - super_principal → its OWN user_campuses (empty → empty-not-leak).
   *   - school_admin → its single token campus.
   * Response: array of { id, name, code }.
   */
  async userCampuses(user: AuthedUser) {
    this.assertRoleIn(
      user,
      SCHOOL_SETTINGS_ROLES,
      'NOT_AUTHORISED',
      'Only the Principal, Super Principal or Owner may list campuses (SP6)',
    );
    const campuses = await this.resolveReadCampuses(user);
    if (campuses.length === 0) return { data: [] };
    const r = await this.pool.query(
      `SELECT id, name, school_code FROM clients
        WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL
        ORDER BY name`,
      [campuses],
    );
    return {
      data: r.rows.map((x) => ({ id: x.id, name: x.name, code: x.school_code })),
    };
  }

  /**
   * PUT /school/settings (P1-3 §20.8 / D8) — the Principal toggles ONE channel.
   * body: { group: 'parents'|'students', setting: 'photo_upload'|'correction',
   * enabled: boolean }.
   * SP7: optional `campusId` lets a Super Principal / Owner target a campus they
   * manage; school_admin stays locked to its own token campus.
   */
  async updateSchoolSettings(user: AuthedUser, dto: UpdateSchoolSettingsDto) {
    if (!['parents', 'students'].includes(dto.group ?? '') || !['photo_upload', 'correction'].includes(dto.setting ?? '')
        || typeof dto.enabled !== 'boolean') {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'group ∈ {parents,students}, setting ∈ {photo_upload,correction}, enabled boolean required',
      });
    }
    const key = `${dto.group}.${dto.setting}`;

    // SP7: optional `campusId` override — only the Super Principal or Owner may
    // target a (possibly different) campus they manage. school_admin stays
    // locked to its own token campus. Deny before any write query.
    let targetId: string;
    if (dto.campusId) {
      if (!this.isSuperAdmin(user) && user.role !== 'super_principal') {
        throw new ForbiddenException({
          code: 'NOT_PERMITTED',
          message: 'Only the Super Principal or Owner may update another campus\'s settings',
        });
      }
      targetId = await this.resolveWriteCampus(user, dto.campusId);
    } else {
      const resolved = await this.resolveClient(user);
      if (!resolved) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
      targetId = resolved;
      if (!this.isSuperAdmin(user) && user.role !== 'school_admin' && user.role !== 'super_principal') {
        throw new ForbiddenException({ code: 'NOT_PERMITTED', message: 'Only the Principal may change these school settings' });
      }
    }

    await upsertClientSetting(this.pool, targetId, key, { enabled: dto.enabled }, user.sub);
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [user.sub, 'settings.school_updated', `client:${targetId}`, String(targetId),
       JSON.stringify({ key, enabled: dto.enabled, campusId: targetId })],
    );
    return { data: { key, value: { enabled: dto.enabled } } };
  }

  /**
   * POST /school/campuses — add a new campus (Super Principal / Owner).
   * owner_vendor_id is resolved from the caller's verified `vendor` claim
   * (school-side callers) or the default vendor (platform callers) — never
   * body-supplied; tenant isolation is preserved (C59/C-1).
   */
  async createCampus(user: AuthedUser, dto: CreateCampusDto) {
    this.assertRoleIn(
      user,
      ['super_admin', 'admin', 'super_principal'],
      'NOT_AUTHORISED',
      'Only the Owner or Super Principal may add a campus',
    );
    if (!dto.name || !dto.schoolCode || typeof dto.name !== 'string' || typeof dto.schoolCode !== 'string') {
      throw new BadRequestException({ code: 'VALIDATION', message: 'name and schoolCode are required' });
    }
    const name = dto.name.trim();
    const code = dto.schoolCode.trim().toUpperCase(); // MR-7/C22: normalized
    if (!name || !code) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'name and schoolCode are required' });
    }
    const existing = await this.pool.query(
      `SELECT id FROM clients WHERE school_code = $1 AND deleted_at IS NULL LIMIT 1`,
      [code],
    );
    if (existing.rows.length) {
      throw new ConflictException({ code: 'CAMPUS_EXISTS', message: 'A campus with this school code already exists' });
    }
    let vendorId = user.vendor ?? null;
    if (!vendorId) {
      // Platform caller (super_admin / admin) without a vendor claim: attach
      // the campus to the default vendor so the NOT NULL column is satisfied.
      const d = await this.pool.query(`SELECT id FROM vendors WHERE is_default = TRUE AND deleted_at IS NULL LIMIT 1`);
      vendorId = d.rows[0]?.id ?? null;
    }
    if (!vendorId) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'No vendor scope to create a campus under' });
    }
    try {
      const r = await this.pool.query(
        `INSERT INTO clients (name, school_code, owner_vendor_id, created_by)
         VALUES ($1,$2,$3,$4)
         RETURNING id, name, school_code, owner_vendor_id`,
        [name, code, vendorId, user.sub],
      );
      await this.pool.query(
        `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
         VALUES ($1,$2,$3,$4,$5::jsonb)`,
        [user.sub, 'school.campus_created', `client:${r.rows[0].id}`, String(vendorId),
         JSON.stringify({ name, schoolCode: code })],
      );
      return { data: { id: r.rows[0].id, name: r.rows[0].name, schoolCode: r.rows[0].school_code } };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({ code: 'CAMPUS_EXISTS', message: 'A campus with this school code already exists' });
      }
      throw err;
    }
  }

  /**
   * POST /school/invite — invite a Principal (school_admin) or Vice Principal
   * to a campus. The invitee is created `pending` (D-021 signup completes the
   * account on first login) and assigned to the target campus via
   * user_campuses. Campus scope follows resolveWriteCampus (SP/Owner may
   * target a managed campus; Principal is locked to its own).
   */
  async inviteCampusUser(user: AuthedUser, dto: InviteDto) {
    this.assertAdminManage(user);
    if (dto.role !== 'school_admin' && dto.role !== 'vice_principal') {
      throw new BadRequestException({ code: 'VALIDATION', message: "role must be 'school_admin' or 'vice_principal'" });
    }
    if (!dto.email && !dto.phone) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'email or phone is required' });
    }
    if (dto.email !== undefined && dto.email !== null && typeof dto.email !== 'string') {
      throw new BadRequestException({ code: 'VALIDATION', message: 'email must be a string' });
    }
    if (dto.phone !== undefined && dto.phone !== null && typeof dto.phone !== 'string') {
      throw new BadRequestException({ code: 'VALIDATION', message: 'phone must be a string' });
    }
    if (dto.fullName !== undefined && dto.fullName !== null && typeof dto.fullName !== 'string') {
      throw new BadRequestException({ code: 'VALIDATION', message: 'fullName must be a string' });
    }
    const campusId = await this.resolveWriteCampus(user, dto.campusId);
    if (dto.email) {
      const e = await this.pool.query(`SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL LIMIT 1`, [dto.email]);
      if (e.rows.length) throw new ConflictException({ code: 'ACCOUNT_EXISTS', message: 'An account with this email already exists' });
    }
    if (dto.phone) {
      const p = await this.pool.query(`SELECT id FROM users WHERE phone = $1 AND deleted_at IS NULL LIMIT 1`, [dto.phone]);
      if (p.rows.length) throw new ConflictException({ code: 'ACCOUNT_EXISTS', message: 'An account with this phone already exists' });
    }
    const role = await this.pool.query(`SELECT id FROM roles WHERE key = $1`, [dto.role]);
    if (!role.rows[0]) throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: `No role '${dto.role}'` });
    const r = await this.pool.query(
      `INSERT INTO users (client_id, email, phone, full_name, status, created_by)
       VALUES ($1,$2,$3,$4,'pending',$5)
       RETURNING id, email, phone, full_name, status, client_id`,
      [campusId, dto.email ?? null, dto.phone ?? null, dto.fullName ?? null, user.sub],
    );
    const u = r.rows[0];
    await this.pool.query(`INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [u.id, role.rows[0].id]);
    await this.pool.query(`INSERT INTO user_campuses (user_id, client_id, assigned_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [u.id, campusId, user.sub]);
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [user.sub, 'school_user.invite', `user:${u.id}`, String(campusId),
       JSON.stringify({ role: dto.role, email: dto.email ?? null, phone: dto.phone ?? null, campusId })],
    );
    return { data: { id: u.id, role: dto.role, campusId, status: u.status, email: u.email, phone: u.phone } };
  }

  /** Build a `profile` jsonb fragment from the student DTO (C28-safe fields only). */
  private profileFromDto(dto: CreateStudentDto | UpdateStudentDto): Record<string, unknown> {
    const profile: Record<string, unknown> = {};
    if (dto.gender !== undefined) profile.gender = dto.gender;
    if (dto.guardian !== undefined) profile.guardian = dto.guardian;
    if (dto.bloodGroup !== undefined) profile.bloodGroup = dto.bloodGroup;
    // BW2: the rest of the prototype's New Student form (Personal / Parent /
    // Contact & ID / School Details groups). Stored in `students.profile` jsonb
    // — no migration needed (the column exists since 0002). Only defined values
    // are written, so a PATCH merges without clobbering untouched keys.
    const extra: (keyof CreateStudentDto)[] = [
      'religion', 'caste', 'subcaste',
      'fatherName', 'fatherWhatsapp', 'motherName', 'motherMobile', 'motherWhatsapp',
      'email', 'address', 'aadhaar', 'session', 'rfid', 'boarding', 'transport',
      'house', 'busRoute', 'busNo', 'photo',
      'vehicle',
    ];
    const cd = dto as CreateStudentDto;
    for (const k of extra) {
      const v = cd[k];
      if (v === undefined) continue;
      profile[k] = typeof v === 'string' ? v.trim() : v;
    }
    // §D-021: DOB + registered mobile are stored in `profile` (jsonb) only —
    // they feed the login password / alternate password. projectStudent never
    // exposes them (C28/§15.4). Updates never change DOB/mobile (they are the
    // login-password basis), so only the Create DTO carries them.
    const cdto = dto as CreateStudentDto;
    if (cdto.dob !== undefined) profile.dob = cdto.dob;
    if (cdto.parentMobile !== undefined) profile.parentMobile = cdto.parentMobile;
    return profile;
  }

  /** Student projection — never exposes parent phone/address/DOB (C28/§15.4). */
  private projectStudent(row: any, profile: Record<string, unknown>) {
    return {
      id: row.id,
      admissionNo: row.admission_no,
      fullName: row.full_name,
      rollNo: row.roll_no,
      gender: profile.gender ?? '',
      guardian: profile.guardian ?? '',
      bloodGroup: profile.bloodGroup ?? '',
      status: row.status,
    };
  }

  /**
   * BW2: the extended New Student form fields. The CREATE response echoes them
   * (the school just typed them), and the per-student detail read
   * (GET /school/students/:id) returns them. `dob` and `parentMobile` are the
   * login-password basis (§D-021) and are never projected.
   */
  private static readonly STUDENT_EXTRA_KEYS = [
    'religion', 'caste', 'subcaste',
    'fatherName', 'fatherWhatsapp', 'motherName', 'motherMobile', 'motherWhatsapp',
    'email', 'address', 'aadhaar', 'session', 'rfid', 'boarding', 'transport',
    'house', 'busRoute', 'busNo', 'photo',
    'vehicle',
  ] as const;

  private projectStudentExtras(profile: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const k of SchoolDataService.STUDENT_EXTRA_KEYS) out[k] = profile?.[k] ?? null;
    return out;
  }

  /**
   * Indian academic year (April–March), e.g. Dec 2026 → "2026-27".
   */
  private static currentAcademicYear(): string {
    const now = new Date();
    const y = now.getUTCFullYear();
    const start = now.getUTCMonth() + 1 >= 4 ? y : y - 1;
    return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
  }
}

/**
 * BW2 — the extended New Student form fields (prototype `PR_screenNewStudent`
 * groups Personal / Parent / Contact & ID / School Details). Stored in
 * `students.profile` jsonb; `customFields` goes to `students.custom_fields`.
 * Every key optional: a field the Form Settings screen turns off is simply
 * absent. Nothing here is a login credential.
 */
export interface StudentFormFields {
  religion?: string;
  caste?: string;
  subcaste?: string;
  fatherName?: string;
  /** Father WhatsApp number (the prototype's 10-digit WhatsApp field). */
  fatherWhatsapp?: string;
  motherName?: string;
  motherMobile?: string;
  motherWhatsapp?: string;
  email?: string;
  address?: string;
  /** 12-digit Aadhaar. Stored as text (never derived from). */
  aadhaar?: string;
  /** Academic session label, e.g. "2026-27". */
  session?: string;
  /** RFID tag (optional). */
  rfid?: string;
  /** 'Day Scholar' | 'Hostel'. */
  boarding?: string;
  /** 'School Bus' | 'Van' | 'Private' | 'Walking'. */
  transport?: string;
  /** School house, e.g. Blue / Green / Red / Yellow. */
  house?: string;
  busRoute?: string;
  busNo?: string;
  /** Profile photo reference (asset id / URL); binary upload stays on the photo route. */
  photo?: string;
  /** Vehicle number (form settings key 'vehicle'). */
  vehicle?: string;
  /** Form Settings → Students → Additional Details (customStudent) values. */
  customFields?: Record<string, unknown>;
}

export interface CreateStudentDto extends StudentFormFields {
  admissionNo?: string;
  fullName?: string;
  rollNo?: number;
  gender?: string;
  guardian?: string;
  bloodGroup?: string;
  classId?: string;
  campusId?: string;
  /** Date of birth — required (D-021: derives the student login password). */
  dob?: string;
  /** Registered parent/student mobile — accepted as an alternate login password. */
  parentMobile?: string;
}

export interface UpdateStudentDto extends StudentFormFields {
  fullName?: string;
  rollNo?: number;
  gender?: string;
  guardian?: string;
  bloodGroup?: string;
  status?: string;
  classId?: string;
}

export interface CreateUserDto {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
  campusId?: string;
  // Teacher / Staff profile fields — stored in `users.profile` jsonb (mirrors
  // `students.profile`). All optional: a field left blank is omitted from the
  // profile object, never stored as empty noise. `memberId` is the protected
  // Employee ID / Staff ID (C24). Teacher-only: `subjects`, `designation`,
  // `classIds`. Staff-only: `role`, `department`, `employmentType`,
  // `workLocation`, `shift`.
  memberId?: string;
  designation?: string;
  role?: string;
  department?: string;
  qualification?: string;
  specialization?: string;
  experience?: string;
  dateOfJoining?: string;
  bloodGroup?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  subjects?: string;
  employmentType?: string;
  workLocation?: string;
  shift?: string;
  classIds?: string[];
  /**
   * BW2 — Form Settings → Teachers/Staff → Additional Details
   * (customTeacher / customStaff). Stored in `users.profile.customFields`
   * (jsonb; `users.profile` exists since 0001) and returned by
   * GET /school/teachers|staff.
   */
  customFields?: Record<string, unknown>;
}

export interface CreateClassDto {
  name?: string;
  classScope?: string;
  campusId?: string;
}

/** Bulk-assign a list of students to one class (Unassigned Students → class). */
export interface AssignStudentsDto {
  studentIds: string[];
  classId: string;
}

/** Set an existing teacher's assigned class set (user_classes) — replace semantics. */
export interface SetTeacherClassesDto {
  classIds: string[];
}

export interface CreateNoticeDto {
  title?: string;
  body?: string;
  campusId?: string;
  /** PR21 targeting scope (0061): full_school | class | student | teacher | staff. */
  targetScope?: string;
  /** PR21 target ids (classes.id / students.id / users.id) — entity-agnostic. */
  targetIds?: string[];
  /** PR21 attachments (0062): image / pdf / voice note, each {type, assetId?, name?, size?, durationSec?}. */
  attachments?: NoticeAttachmentDto[];
  /** PR21 push flag (0063): alert parents in the app. */
  pushEnabled?: boolean;
  /** PR21 voice-call flag (0063): call parents & read this notice aloud. */
  voiceCallEnabled?: boolean;
}

export interface NoticeAttachmentDto {
  type: 'image' | 'pdf' | 'voice';
  assetId?: string;
  name?: string;
  size?: number;
  durationSec?: number;
}

export interface UpdateComplaintDto {
  status?: string;
}

/** Self-service own-student photo upload (matrix §3.7) — base64-in-JSON. */
export interface UploadStudentPhotoDto {
  data_base64?: string;
  mime?: string;
  filename?: string;
}

/**
 * PUT /school/settings (P1-3 §20.8 / D8) — the Principal toggles ONE
 * parent/student channel. group ∈ {parents, students}; setting ∈
 * {photo_upload, correction}; enabled boolean. Stored as a client-scoped
 * `settings` row keyed `<group>.<setting>`.
 *
 * SP7 — Super Principal / Owner may pass an optional `campusId` to toggle the
 * channel on a campus they manage (school_admin stays locked to its own token
 * campus). Audit records the target campusId.
 */
export interface UpdateSchoolSettingsDto {
  group?: 'parents' | 'students';
  setting?: 'photo_upload' | 'correction';
  enabled?: boolean;
  /** SP7: target campus for a Super Principal / Owner cross-campus write. */
  campusId?: string;
}

/** POST /school/campuses — add a new campus (Super Principal / Owner). */
export interface CreateCampusDto {
  name?: string;
  schoolCode?: string;
}

/**
 * POST /school/invite — invite a Principal (school_admin) or Vice Principal
 * to a campus. At least one of email/phone is required; the account is
 * created `pending` and the invitee completes D-021 signup on first login.
 * `campusId` lets a Super Principal / Owner target a managed campus;
 * omitted → the caller's own campus.
 */
export interface InviteDto {
  role?: 'school_admin' | 'vice_principal';
  email?: string | null;
  phone?: string | null;
  fullName?: string | null;
  campusId?: string;
}

/** BW3 item 2 — PATCH /school/students/:id/lock ("Prevent further edits once verified"). */
export interface SetProfileLockDto {
  locked?: boolean;
  reason?: string;
}

/** BW3 item 3 — POST /school/students/:id/parent-link (1–90 days, default 7). */
export interface CreateParentLinkDto {
  expiresInDays?: number;
}

/**
 * BW3 item 3b — PATCH /school/students/:id/parent-link (save the share-sheet
 * link). Every field is optional, but at least one must be sent:
 *   `url`           — the corrected link (https + known EdumID host / well-formed
 *                     /public/parent-profile/<token> path), stored as saved;
 *   `expiresInDays` — 1–90: re-mint a fresh signed token and store that URL;
 *   `label` (≤120) / `note` (≤500) — the caption the parent sees publicly.
 */
export interface SaveParentLinkDto {
  url?: string | null;
  label?: string | null;
  note?: string | null;
  expiresInDays?: number | null;
}

/**
 * BW3 item 5 — POST /school/students/:id/link-user.
 * `{}` provisions the D-021 student account; `{userId}` links an existing
 * campus user (parent/guardian) as the student's login.
 */
export interface LinkStudentUserDto {
  userId?: string;
}

/** C36 — POST /school/requests/:id/decide (Principal request sheet). */
export interface DecideRequestDto {
  decision?: 'approve' | 'reject';
  note?: string;
}

/**
 * POST /school/students/:id/send-print (owner rules 2026-12-20) — a school-side
 * release of ONE student's ID-card data. `clarifications` is required for an
 * AUTHORITY role (Principal / Super Principal / VP / Co-ordinator / Owner) when
 * the record still has blank `required:true && show:true` Form Settings fields:
 * one `{fieldKey, reason}` per blank field (reason 3–500 chars). A non-authority
 * role (teacher / staff) can never release an incomplete record, with or without
 * clarifications.
 */
export interface SendPrintDto {
  clarifications?: { fieldKey: string; reason: string }[];
}

/** Map a MIME type to a file extension for stored self-service uploads. */
function extForMime(mime: string): string {
  const m = (mime || '').toLowerCase();
  if (m.includes('jpeg') || m.includes('jpg')) return '.jpg';
  if (m.includes('png')) return '.png';
  if (m.includes('webp')) return '.webp';
  if (m.includes('gif')) return '.gif';
  return '.bin';
}
