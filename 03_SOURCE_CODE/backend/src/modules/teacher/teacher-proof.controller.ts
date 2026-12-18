import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';
import { TeacherProofService } from './teacher-proof.service';

/**
 * POST /teacher/proofs/:id/flag — the teacher flags a defect on a proof.
 * `reason` is a short machine-ish code ('wrong-photo', 'name-mismatch', …);
 * `note` is the free-text detail shown to the designer/vendor.
 */
export class FlagProofDto {
  @IsString() @IsNotEmpty() @MaxLength(60) reason!: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

/**
 * POST /teacher/proofs/:id/correction — a Type-2 data correction raised from the
 * proof review. `student_id` is an EXTRA optional field (the task's body is
 * {field, old_value, new_value, evidence_ref?}): a correction row is per-student
 * (`correction_requests.student_id NOT NULL`), so the server resolves the only
 * student of the proof's class automatically and requires this field otherwise.
 */
export class CreateProofCorrectionDto {
  @IsString() @IsNotEmpty() @MaxLength(50) field!: string;
  @IsOptional() @IsString() old_value?: string;
  @IsString() @IsNotEmpty() new_value!: string;
  @IsOptional() @IsString() evidence_ref?: string;
  @IsOptional() @IsUUID() student_id?: string;
}

/**
 * Teacher Phase-1 proof REVIEW routes (ID-card / printing) — the three routes the
 * teacher proof screen needs beside the existing `GET /teacher/proof-queue`.
 * Kept in its own controller so `teacher.controller.ts` / `teacher.service.ts`
 * (owner WIP) are untouched.
 *
 * Permissions: `proof.review` (detail + flag) and `student.edit` (correction) —
 * both already held by the `teacher` role (migrations_chain/0010), so no new key
 * and no grant migration. The ROLE gate + class scope live in the service.
 */
@Controller('teacher/proofs')
export class TeacherProofController {
  constructor(private readonly proofs: TeacherProofService) {}

  /** GET /api/v1/teacher/proofs/:id — proof detail for review (own class only). */
  @Get(':id')
  @RequireScope('client')
  @RequirePermission('proof.review')
  async detail(@Req() req: any, @Param('id') id: string) {
    return this.proofs.detail(req.user, id);
  }

  /** POST /api/v1/teacher/proofs/:id/flag — record a defect (audited). */
  @Post(':id/flag')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  @RequirePermission('proof.review')
  async flag(@Req() req: any, @Param('id') id: string, @Body() dto: FlagProofDto) {
    return this.proofs.flag(req.user, id, dto);
  }

  /** POST /api/v1/teacher/proofs/:id/correction — raise a correction (audited). */
  @Post(':id/correction')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  @RequirePermission('student.edit')
  async correction(@Req() req: any, @Param('id') id: string, @Body() dto: CreateProofCorrectionDto) {
    return this.proofs.correction(req.user, id, dto);
  }
}
