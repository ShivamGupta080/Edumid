import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put, Query, Req } from '@nestjs/common';
import { CorrectionsService } from './corrections.service';
import {
  CreateCorrectionDto,
  ListCorrectionsQuery,
  RejectCorrectionDto,
  SignOffCorrectionDto,
  TeacherApproveCorrectionDto,
  UpdateCorrectionDto,
} from './corrections.dto';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Corrections module (Type-2 reprint source; owner ruling D6=A).
 *
 * MIXED-ACTOR ROUTE — NO scope decorator (reprint precedent): these routes are
 * called by school roles (student/parent/teacher raise; teacher review; the
 * sign-off set) AND Super Admin (platform). ALL tenant isolation and authority is
 * enforced SERVER-SIDE in CorrectionsService on the VERIFIED token role/claims —
 * a body/query student_id or client_id is never trusted for scoping.
 *
 * Routes:
 *  • POST /corrections                raise a correction (student/parent/teacher)
 *  • PUT  /corrections/:id            revise corrected data / a revised proof (C7/C36)
 *  • POST /corrections/:id/teacher-approve   class-scoped teacher review+approve (C24)
 *  • POST /corrections/:id/sign-off   final sign-off — ANY of {Principal,VP,SuperP,Coordinator}
 *  • POST /corrections/:id/reject     teacher rejects with a reason
 *  • GET  /corrections                scoped list (school own; SA all)
 */
@Controller('corrections')
export class CorrectionsController {
  constructor(private readonly corrections: CorrectionsService) {}

  /** POST /corrections — raise a data correction (Type-2 reprint source). */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async raise(@Req() req: any, @Body() dto: CreateCorrectionDto) {
    return this.corrections.raise(req.user as AuthedUser, dto);
  }

  /** PUT /corrections/:id — revise corrected data / a revised proof while open (C7/C36). */
  @Put(':id')
  async update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateCorrectionDto) {
    return this.corrections.update(req.user as AuthedUser, id, dto);
  }

  /** POST /corrections/:id/teacher-approve — class-scoped teacher review + approve (C24). */
  @Post(':id/teacher-approve')
  @HttpCode(HttpStatus.OK)
  async teacherApprove(@Req() req: any, @Param('id') id: string, @Body() dto: TeacherApproveCorrectionDto) {
    return this.corrections.teacherApprove(req.user as AuthedUser, id, dto);
  }

  /** POST /corrections/:id/sign-off — final sign-off (any of the approver set, no threshold). */
  @Post(':id/sign-off')
  @HttpCode(HttpStatus.OK)
  async signOff(@Req() req: any, @Param('id') id: string, @Body() dto: SignOffCorrectionDto) {
    return this.corrections.signOff(req.user as AuthedUser, id);
  }

  /** POST /corrections/:id/reject — teacher rejects with a reason. */
  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  async reject(@Req() req: any, @Param('id') id: string, @Body() dto: RejectCorrectionDto) {
    return this.corrections.reject(req.user as AuthedUser, id, dto);
  }

  /** GET /corrections — scoped list (school own; SA all). */
  @Get()
  async list(@Req() req: any, @Query() query: ListCorrectionsQuery) {
    return this.corrections.list(req.user as AuthedUser, query);
  }
}
