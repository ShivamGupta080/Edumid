import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Req } from '@nestjs/common';
import { StudentsService, CreateStudentDto, UpdateStudentDto } from './students.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/**
 * M3 (Project & Data) — student roster routes. All access is scoped server-side
 * via StudentsService (vendor→client join); a foreign client/student ID yields
 * 404, never another tenant's data.
 */
@Controller('clients/:clientId/students')
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get()
  @RequireScope('vendor')
  async list(@Req() req: any, @Param('clientId') clientId: string) {
    return this.students.list(req.user, clientId, req.query?.class_id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  async create(@Req() req: any, @Param('clientId') clientId: string, @Body() dto: CreateStudentDto) {
    return this.students.create(req.user, clientId, dto);
  }

  @Patch(':studentId')
  @RequireScope('vendor')
  async update(@Req() req: any, @Param('studentId') studentId: string, @Body() dto: UpdateStudentDto) {
    return this.students.update(req.user, studentId, dto);
  }

  /** Soft delete (C6) — record retained, excluded from active roster. */
  @Delete(':studentId')
  @HttpCode(HttpStatus.OK)
  @RequireScope('vendor')
  async softDelete(@Req() req: any, @Param('studentId') studentId: string) {
    return this.students.softDelete(req.user, studentId);
  }

  @Get('roster-counts')
  @RequireScope('vendor')
  async rosterCounts(@Req() req: any, @Param('clientId') clientId: string) {
    return this.students.rosterCounts(req.user, clientId);
  }
}
