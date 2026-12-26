import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Req, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  SchoolDataService,
  CreateStudentDto,
  UpdateStudentDto,
  CreateUserDto,
  CreateClassDto,
  CreateCampusDto,
  CreateNoticeDto,
  UpdateComplaintDto,
  AssignStudentsDto,
  SetTeacherClassesDto,
  UploadStudentPhotoDto,
  UpdateSchoolSettingsDto,
  InviteDto,
  SetProfileLockDto,
  CreateParentLinkDto,
  SaveParentLinkDto,
  LinkStudentUserDto,
  DecideRequestDto,
  SendPrintDto,
} from './school-data.service';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Client-scoped school data (client role contract): dashboard overview, full
 * student roster and the Principal CRUD surface — students, teachers, staff,
 * classes, proofs, notices and complaints — for SCHOOL roles
 * (Principal=school_admin, vice_principal, super_principal). Every route is
 * tenant-scoped to the caller's OWN school via the `client` claim on the
 * verified token — never a body/query-supplied id (empty-not-leak).
 * Guard chain (AuthGuard → PermissionsGuard → ScopeGuard('client') → AbacGuard)
 * is composed globally in GuardsModule.
 */
@Controller('school')
export class SchoolDataController {
  constructor(private readonly schoolData: SchoolDataService) {}

  /**
   * GET /school/overview — dashboard summary for the caller's own school.
   * D-86: role-gated in the service (school authority + teacher); the route has
   * no permission decorator, so `@RequireScope('client')` alone let every
   * client-scoped token read the aggregate.
   */
  @Get('overview')
  @RequireScope('client')
  async overview(@Req() req: any) {
    return this.schoolData.overview(req.user as AuthedUser);
  }

  /**
   * GET /school/reports — report-group breakdowns for the report drill (K).
   * D-84: the payload is school-wide, so the service also gates the ROLE —
   * Principal / Super Principal / Owner / VP / Coordinator, plus `admin` (the
   * platform admin, whose read is every school). `report.view_scoped` is held by
   * teacher and staff too, and that key alone is not school-wide authority.
   */
  @Get('reports')
  @RequireScope('client')
  @RequirePermission('report.view_scoped')
  async reports(@Req() req: any) {
    return this.schoolData.reports(req.user as AuthedUser);
  }

  /**
   * GET /school/reports/export?format=csv|json — REAL report file (C28):
   * exports need explicit permission + audit. Same live data as /school/reports,
   * serialized to CSV (default) or raw JSON, gated by `report.export` (TASK-1:
   * report VIEW is `report.view_scoped` for VP/Coordinator/Staff/Teacher, but
   * EXPORT is a Principal / Super Principal / Owner power ONLY — a role must
   * hold `report.export`, distinct from `report.view_scoped`), and an
   * `reports.exported` audit event is written. Returns text/csv with a
   * Content-Disposition attachment filename.
   */
  @Get('reports/export')
  @RequireScope('client')
  @RequirePermission('report.export')
  async exportReports(@Req() req: any, @Res({ passthrough: true }) res: any, @Query('format') format = 'csv') {
    const out = await this.schoolData.exportReports(req.user as AuthedUser, format);
    if (out.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${out.filename}"`);
      return out.csv;
    }
    return { data: out.data };
  }

  /** GET /school/profile — the caller's own profile (name/email/phone/status + school). */
  @Get('profile')
  @RequireScope('client')
  async profile(@Req() req: any) {
    return this.schoolData.profile(req.user as AuthedUser);
  }

  /** GET /school/students — full roster of the caller's own school.
   *  `?unassigned=1` returns only students with no current class
   *  (Students → Unassigned Students, from the class-deletion policy).
   *  D-105(b): the permission guard above is NOT the whole policy — the service
   *  gates the ROLE too (roster readers only, so a future `student.view` grant
   *  cannot open the school-wide roster). */
  @Get('students')
  @RequireScope('client')
  @RequirePermission('student.view')
  async students(@Req() req: any, @Query('unassigned') unassigned?: string, @Query('unlinked') unlinked?: string) {
    return this.schoolData.students(req.user as AuthedUser, unassigned === '1', unlinked === '1');
  }

  /**
   * GET /school/students/:id — BW2 per-student detail read (the New Student
   * form's ~19 fields re-read; the campus-wide list stays PII-light). Same
   * role gate as the roster; a foreign/soft-deleted id is 404.
   */
  @Get('students/:id')
  @RequireScope('client')
  @RequirePermission('student.view')
  async student(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.getStudent(req.user as AuthedUser, id);
  }

  /**
   * GET /school/students/:id/card-payload — the ID-card preview/print payload:
   * ONLY the school's Form Settings `show:true` fields (owner ruling 2026-12-19,
   * single source of truth). A field switched off in Form Settings is absent
   * from `fields` and listed in `hidden`; `missingRequired` lists shown required
   * fields still without a value (honest nulls, never a made-up value).
   */
  @Get('students/:id/card-payload')
  @RequireScope('client')
  @RequirePermission('student.view')
  async studentCardPayload(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.cardPayload(req.user as AuthedUser, id);
  }

  /**
   * GET /school/students/:id/tracking — G3 (spec §5/§9#2): one student's
   * tracking summary + chronological audit timeline, aggregated from REAL
   * sources (proof lock, print send, production job, shipment events, delivery
   * receipts, reprint audit). Client-scoped — a caller can never read another
   * school's student. Read-only; requires student.view.
   */
  @Get('students/:id/tracking')
  @RequireScope('client')
  @RequirePermission('student.view')
  async studentTracking(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.studentTracking(req.user as AuthedUser, id);
  }

  /**
   * GET /school/tracking/exceptions — G5 (spec §9#10): exception queue —
   * reported issues (missing/damaged/misprinted) + open reprint requests for
   * the caller's own school's projects. Client-scoped, read-only.
   * D-85: the queue is school-wide, so the service also gates the ROLE
   * (school authority set) — `report.view_scoped` alone is held by teacher/staff.
   */
  @Get('tracking/exceptions')
  @RequireScope('client')
  @RequirePermission('report.view_scoped')
  async trackingExceptions(@Req() req: any) {
    return this.schoolData.trackingExceptions(req.user as AuthedUser);
  }

  /** POST /school/students/assign — bulk reassign students to one of the
   *  caller's OWN classes (Unassigned Students → class). */
  @Post('students/assign')
  @RequireScope('client')
  async assignStudents(@Req() req: any, @Body() dto: AssignStudentsDto) {
    return this.schoolData.assignStudents(req.user as AuthedUser, dto);
  }

  /** POST /school/students — add a student to the caller's own school. */
  @Post('students')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  @RequirePermission('student.create')
  async createStudent(@Req() req: any, @Body() dto: CreateStudentDto) {
    return this.schoolData.createStudent(req.user as AuthedUser, dto);
  }

  /** PATCH /school/students/:id — update the caller's own student. */
  @Patch('students/:id')
  @RequireScope('client')
  @RequirePermission('student.edit')
  async updateStudent(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateStudentDto) {
    return this.schoolData.updateStudent(req.user as AuthedUser, id, dto);
  }

  /** DELETE /school/students/:id — school-side soft delete (matrix §6; §3.2).
   *  Client-scoped, school-authority + teacher-class-scoped, audited. */
  @Delete('students/:id')
  @RequireScope('client')
  @RequirePermission('student.soft_delete')
  async deleteStudent(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.deleteStudent(req.user as AuthedUser, id);
  }

  /** POST /school/students/:id/photo — self-service own-student photo upload
   *  (matrix §3.7). Client-scoped; student/parent own-profile only; the target
   *  student must belong to the caller's own school (empty-not-leak). */
  @Post('students/:id/photo')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  @RequirePermission('student.photo.upload')
  async uploadStudentPhoto(@Req() req: any, @Param('id') id: string, @Body() dto: UploadStudentPhotoDto) {
    return this.schoolData.uploadOwnStudentPhoto(req.user as AuthedUser, id, dto);
  }

  /** GET /school/students/:id/photo-jobs — the student's photo processing
   *  history (owner ruling 2026-12-20: the app shows "Processing…" until the
   *  crop/beautify/background-removal job lands). Same read gate as the card
   *  payload; a teacher is limited to their own classes. */
  @Get('students/:id/photo-jobs')
  @RequireScope('client')
  @RequirePermission('student.view')
  async listPhotoJobs(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.listPhotoJobs(req.user as AuthedUser, id);
  }

  /** POST /school/students/:id/send-print (P1-3 §20.8 / D8) — a school-side role
   *  releases ONE student's ID-card data for printing. This is the explicit
   *  school release that the vendor card build gate (cards.buildCard) requires;
   *  defaults to 'not_sent' so nothing reaches the vendor before it. Teacher is
   *  class-scoped (service enforces matrix §6).
   *
   *  Owner rules (2026-12-20): the server resolves the blank `required:true &&
   *  show:true` Form Settings fields itself. A non-authority role (teacher /
   *  staff) gets 400 REQUIRED_FIELDS_MISSING; an authority role (Principal / Super
   *  Principal / VP / Co-ordinator / Owner) must send one `{fieldKey, reason}`
   *  clarification per blank field or gets 400 CLARIFICATION_REQUIRED. */
  @Post('students/:id/send-print')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  @RequirePermission('student.card.send_print')
  async sendStudentForPrinting(@Req() req: any, @Param('id') id: string, @Body() dto: SendPrintDto) {
    return this.schoolData.sendForPrinting(req.user as AuthedUser, id, dto ?? {});
  }

  /** BW3 item 1 — GET /school/students/:id/card-events: append-only per-student
   *  ID-card stage history (tracker "Card Status History"). Client-scoped. */
  @Get('students/:id/card-events')
  @RequireScope('client')
  @RequirePermission('student.view')
  async cardEvents(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.listCardEvents(req.user as AuthedUser, id);
  }

  /** BW3 item 2 — PATCH /school/students/:id/lock `{locked, reason?}`:
   *  "Prevent further edits once verified". Locked → PATCH/photo answer
   *  409 PROFILE_LOCKED. Principal / Super Principal / Owner. */
  @Patch('students/:id/lock')
  @RequireScope('client')
  async setProfileLock(@Req() req: any, @Param('id') id: string, @Body() dto: SetProfileLockDto) {
    return this.schoolData.setProfileLock(req.user as AuthedUser, id, dto);
  }

  /** BW3 item 3 — POST /school/students/:id/parent-link: signed, expiring
   *  parent-profile link (same HMAC token as the vCard QR link). */
  @Post('students/:id/parent-link')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  @RequirePermission('student.view')
  async parentLink(@Req() req: any, @Param('id') id: string, @Body() dto: CreateParentLinkDto) {
    return this.schoolData.parentLink(req.user as AuthedUser, id, dto ?? {});
  }

  /** BW3 item 3b — PATCH /school/students/:id/parent-link `{url?, label?, note?,
   *  expiresInDays?}`: SAVE the "Editable Parent Profile Link" (server-side, so
   *  the edit survives a reload and the PUBLIC page shows the label/note).
   *  Principal / Super Principal / Owner only (teacher/staff/vendor → 403),
   *  locked profile → 409 PROFILE_LOCKED, foreign/unknown student → 404. */
  @Patch('students/:id/parent-link')
  @RequireScope('client')
  async saveParentLink(@Req() req: any, @Param('id') id: string, @Body() dto: SaveParentLinkDto) {
    return this.schoolData.saveParentLink(req.user as AuthedUser, id, dto ?? {});
  }

  /** BW3 item 5 — POST /school/students/:id/link-user `{}` | `{userId}`:
   *  provision/re-link the roster→login account so admissionNo+schoolCode
   *  login works. */
  @Post('students/:id/link-user')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async linkUser(@Req() req: any, @Param('id') id: string, @Body() dto: LinkStudentUserDto) {
    return this.schoolData.linkStudentUser(req.user as AuthedUser, id, dto ?? {});
  }

  /** C36 — POST /school/requests/:id/decide `{decision:'approve'|'reject', note?}`:
   *  Principal's request sheet approve/reject (row 34's dead buttons). */
  @Post('requests/:id/decide')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async decideRequest(@Req() req: any, @Param('id') id: string, @Body() dto: DecideRequestDto) {
    return this.schoolData.decideClientRequest(req.user as AuthedUser, id, dto ?? {});
  }

  /** GET /school/settings (P1-3 §20.8 / D8) — the parent/student channels the
   *  Principal can toggle, for the caller's OWN school (defaults ON server-side).
   *  D-104: role-gated in the service (Principal / Super Principal / Owner +
   *  platform admin — the `settings.manage` audience); `@RequireScope('client')`
   *  alone let every client-scoped token read the toggles. */
  @Get('settings')
  @RequireScope('client')
  async schoolSettings(@Req() req: any) {
    return this.schoolData.schoolSettings(req.user as AuthedUser);
  }

  /** SP6 — GET /school/campuses: the campuses the authenticated user may access. */
  @Get('campuses')
  @RequireScope('client')
  async campuses(@Req() req: any) {
    return this.schoolData.userCampuses(req.user as AuthedUser);
  }

  /** SP8 — POST /school/campuses: add a new campus (Super Principal / Owner). */
  @Post('campuses')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  async createCampus(@Req() req: any, @Body() dto: CreateCampusDto) {
    return this.schoolData.createCampus(req.user as AuthedUser, dto);
  }

  /** SP9 — POST /school/invite: invite a Principal / Vice Principal to a campus. */
  @Post('invite')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  async inviteCampusUser(@Req() req: any, @Body() dto: InviteDto) {
    return this.schoolData.inviteCampusUser(req.user as AuthedUser, dto);
  }

  /** PUT /school/settings (P1-3 §20.8 / D8) — the Principal toggles ONE channel. */
  @Patch('settings')
  @RequireScope('client')
  @RequirePermission('settings.manage')
  async updateSchoolSettings(@Req() req: any, @Body() dto: UpdateSchoolSettingsDto) {
    return this.schoolData.updateSchoolSettings(req.user as AuthedUser, dto);
  }

  /** GET /school/teachers — the caller's own school teachers. */
  @Get('teachers')
  @RequireScope('client')
  @RequirePermission('staff.view')
  async teachers(@Req() req: any) {
    return this.schoolData.roleUsers(req.user as AuthedUser, 'teacher');
  }

  /** POST /school/teachers — create a teacher for the caller's own school. */
  @Post('teachers')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  async createTeacher(@Req() req: any, @Body() dto: CreateUserDto) {
    return this.schoolData.createRoleUser(req.user as AuthedUser, 'teacher', dto);
  }

  /** PATCH /school/teachers/:id/classes — set a teacher's assigned classes (replace). */
  @Patch('teachers/:id/classes')
  @RequireScope('client')
  async setTeacherClasses(@Req() req: any, @Param('id') id: string, @Body() dto: SetTeacherClassesDto) {
    return this.schoolData.setTeacherClasses(req.user as AuthedUser, id, dto);
  }

  /** GET /school/staff — the caller's own school staff. */
  @Get('staff')
  @RequireScope('client')
  @RequirePermission('staff.view')
  async staff(@Req() req: any) {
    return this.schoolData.roleUsers(req.user as AuthedUser, 'staff');
  }

  /** POST /school/staff — create a staff member for the caller's own school. */
  @Post('staff')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  async createStaff(@Req() req: any, @Body() dto: CreateUserDto) {
    return this.schoolData.createRoleUser(req.user as AuthedUser, 'staff', dto);
  }

  /** GET /school/classes — the caller's own school classes.
   *  `?deleted=1` returns the Deleted Classes section (name, deleted_at,
   *  deleted_by, restore). Active classes carry `studentCount`. */
  @Get('classes')
  @RequireScope('client')
  async classes(@Req() req: any, @Query('deleted') deleted?: string) {
    return this.schoolData.classes(req.user as AuthedUser, deleted === '1');
  }

  /** POST /school/classes — create a class for the caller's own school. */
  @Post('classes')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  async createClass(@Req() req: any, @Body() dto: CreateClassDto) {
    return this.schoolData.createClass(req.user as AuthedUser, dto);
  }

  /** PATCH /school/classes/:id — rename / re-scope the caller's own class. */
  @Patch('classes/:id')
  @RequireScope('client')
  async updateClass(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: CreateClassDto,
  ) {
    return this.schoolData.updateClass(req.user as AuthedUser, id, dto);
  }

  /** GET /school/classes/:id/impact — students affected BEFORE class deletion. */
  @Get('classes/:id/impact')
  @RequireScope('client')
  async classImpact(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.classImpact(req.user as AuthedUser, id);
  }

  /** DELETE /school/classes/:id — soft-delete the caller's own class.
   *  Students are NOT deleted; their current class assignment is removed
   *  (they become Unassigned Students). Audited. */
  @Delete('classes/:id')
  @RequireScope('client')
  async deleteClass(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.deleteClass(req.user as AuthedUser, id);
  }

  /** POST /school/classes/:id/restore — restore a soft-deleted class WITHOUT
   *  touching student assignments (never overwrites newer assignments). */
  @Post('classes/:id/restore')
  @RequireScope('client')
  async restoreClass(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.restoreClass(req.user as AuthedUser, id);
  }

  /** GET /school/proofs — the caller's own school card proofs. */
  @Get('proofs')
  @RequireScope('client')
  @RequirePermission('proof.review')
  async proofs(@Req() req: any) {
    return this.schoolData.proofs(req.user as AuthedUser);
  }

  /** GET /school/projects — the caller's own school design projects (master designs). */
  @Get('projects')
  @RequireScope('client')
  async projects(@Req() req: any) {
    return this.schoolData.projects(req.user as AuthedUser);
  }

  /**
   * GET /school/projects/:id/stages — BW2 studio read (matrix row 3): the
   * prototype's studio steps + a real event history for ONE project (or design
   * template) of the caller's own school. Steps with no school-scoped source
   * answer `status:'not_available'` with a reason — never a fake count.
   */
  @Get('projects/:id/stages')
  @RequireScope('client')
  async projectStages(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.projectStages(req.user as AuthedUser, id);
  }

  /** GET /school/attendance-trend?days=14 — day-by-day present/absent/late for the school. */
  @Get('attendance-trend')
  @RequireScope('client')
  async attendanceTrend(@Req() req: any, @Query('days') days?: string) {
    return this.schoolData.attendanceTrend(req.user as AuthedUser, Number(days) || 14);
  }

  /** GET /school/notices — the caller's own school notices. */
  @Get('notices')
  @RequireScope('client')
  async notices(@Req() req: any) {
    return this.schoolData.notices(req.user as AuthedUser);
  }

  /** POST /school/notices — publish a notice to the caller's own school. */
  @Post('notices')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  async createNotice(@Req() req: any, @Body() dto: CreateNoticeDto) {
    return this.schoolData.createNotice(req.user as AuthedUser, dto);
  }

  /** POST /school/notices/asset — store a notice attachment (image/pdf/voice) privately. */
  @Post('notices/asset')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file'))
  async uploadNoticeAsset(@Req() req: any, @UploadedFile() file: any, @Body() body: { type?: string }) {
    return this.schoolData.uploadNoticeAsset(req.user as AuthedUser, file, body?.type);
  }

  /** GET /school/notices/asset/:assetId — serve a notice attachment the caller's
   *  own school can see (image/pdf/voice). Tenant-scoped: the asset must belong
   *  to a notice in the caller's campuses (empty-not-leak, no path traversal). */
  @Get('notices/asset/:assetId')
  @RequireScope('client')
  async getNoticeAsset(@Req() req: any, @Param('assetId') assetId: string,
      @Res({ passthrough: true }) res: any) {
    return this.schoolData.serveNoticeAsset(req.user as AuthedUser, assetId, res);
  }

  /** PATCH /school/notices/read-all — mark the caller's own school notices read (0028). */
  @Patch('notices/read-all')
  @RequireScope('client')
  async markAllNoticesRead(@Req() req: any) {
    return this.schoolData.markAllNoticesRead(req.user as AuthedUser);
  }

  /** PATCH /school/notices/:id/read — mark ONE of the caller's own notices read (0028). */
  @Patch('notices/:id/read')
  @RequireScope('client')
  async markNoticeRead(@Req() req: any, @Param('id') id: string) {
    return this.schoolData.markNoticeRead(req.user as AuthedUser, id);
  }

  /** GET /school/complaints — the caller's own school complaints. */
  @Get('complaints')
  @RequireScope('client')
  async complaints(@Req() req: any) {
    return this.schoolData.complaints(req.user as AuthedUser);
  }

  /** PATCH /school/complaints/:id — set a complaint's status (own school only). */
  @Patch('complaints/:id')
  @RequireScope('client')
  async updateComplaintStatus(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateComplaintDto) {
    return this.schoolData.updateComplaintStatus(req.user as AuthedUser, id, dto);
  }
}
