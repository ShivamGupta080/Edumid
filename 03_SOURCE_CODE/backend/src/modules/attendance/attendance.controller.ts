import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Req } from '@nestjs/common';
import {
  AttendanceService,
  BulkMarkDto,
  AttendanceSummaryQuery,
  OverrideAttendanceDto,
} from './attendance.service';
import { ScanMarkDto, ScanFaceDto, RecognizeFaceDto } from './attendance.dto';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Attendance (C16/C34). All routes are tenant-scoped to the caller's OWN school
 * via the `client` claim on the verified token — never a body/query id
 * (empty-not-leak). Guard chain (AuthGuard → PermissionsGuard → ScopeGuard
 * ('client') → AbacGuard) is composed globally in GuardsModule.
 *
 * Route → role contract (§15.3): Teacher, Principal and Student.
 *  • POST /attendance/bulk            Class/Subject Teacher (assigned classes).
 *  • GET  /attendance/summary         Principal school-wide; Teacher assigned only.
 *  • PATCH /attendance/:id/override   Principal audited override (C16).
 *
 * The override route's authority is enforced SERVER-SIDE in the service
 * (school-wide role, or vice_principal holding `attendance.override` /
 * an active delegation), consistent with school-proof.controller.ts.
 */
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  /** POST /attendance/bulk — bulk-mark a class for a date (daily) or period. */
  @Post('bulk')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async bulk(@Req() req: any, @Body() dto: BulkMarkDto) {
    return this.attendance.bulkMark(req.user as AuthedUser, dto);
  }

  /** POST /attendance/scan — QR-scan attendance from a digital vcard / ID-card token (C16/C34). */
  @Post('scan')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async scan(@Req() req: any, @Body() dto: ScanMarkDto) {
    return this.attendance.scanMark(req.user as AuthedUser, dto);
  }

  /** POST /attendance/face — face-capture attendance from a student's face photo (C16/C34). */
  @Post('face')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async face(@Req() req: any, @Body() dto: ScanFaceDto) {
    return this.attendance.faceMark(req.user as AuthedUser, dto);
  }

  /** POST /attendance/face-recognize — group-photo attendance (1-2 clicks),
   * every face matched against the students' profile photos (C16/C34). */
  @Post('face-recognize')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async faceRecognize(@Req() req: any, @Body() dto: RecognizeFaceDto) {
    return this.attendance.faceRecognize(req.user as AuthedUser, dto);
  }

  /** GET /attendance/summary — present/absent/late counts within the caller's scope. */
  @Get('summary')
  @RequireScope('client')
  async summary(@Req() req: any, @Query() query: AttendanceSummaryQuery) {
    return this.attendance.summary(req.user as AuthedUser, query);
  }

  /** GET /attendance/roster/:classId — roster of ONE class the caller may mark (C16). */
  @Get('roster/:classId')
  @RequireScope('client')
  async roster(@Req() req: any, @Param('classId') classId: string) {
    return this.attendance.classRoster(req.user as AuthedUser, classId);
  }

  /** GET /attendance/records — per-student attendance rows (with record ids) for a class+date (C16). */
  @Get('records')
  @RequireScope('client')
  async records(@Req() req: any, @Query() query: { class_id?: string; att_date?: string }) {
    return this.attendance.records(req.user as AuthedUser, query);
  }

  /** PATCH /attendance/:id/override — Principal audited override (C16). */
  @Patch(':id/override')
  @RequireScope('client')
  async override(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: OverrideAttendanceDto,
  ) {
    return this.attendance.override(req.user as AuthedUser, id, dto);
  }
}
