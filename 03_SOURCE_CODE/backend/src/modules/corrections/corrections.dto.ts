import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * Corrections module DTOs (Type-2 reprint source; owner ruling D6=A + design,
 * docs/reprint §2.4 + DB/API spec §3.3).
 *
 * The only approved statuses / raiser roles are the ones below — nothing beyond
 * these is accepted. `old_value` is re-read server-side where possible (the UI
 * shows the ON-RECORD data; the client never decides the canonical value).
 */

export const CORRECTION_STATUSES = ['pending', 'teacher_approved', 'signed_off', 'rejected'] as const;
export type CorrectionStatus = (typeof CORRECTION_STATUSES)[number];

export const RAISER_ROLES = ['student', 'parent', 'teacher'] as const;
export type RaiserRole = (typeof RAISER_ROLES)[number];

/**
 * Flow B fault attribution (owner decision D1 §20.1 + D9 §20.9). When the fault
 * is the TEACHER's, the correction must ESCALATE to a higher authority (Principal
 * / VP / Coordinator) — a teacher can never approve a correction of their own
 * fault. Any other value (or null) is the normal class-teacher-approved path.
 */
export const FAULT_PARTIES = ['student', 'parent', 'teacher', 'school', 'other'] as const;
export type FaultParty = (typeof FAULT_PARTIES)[number];

/** POST /corrections — a student / parent / teacher raises a data correction. */
export class CreateCorrectionDto {
  @IsUUID() student_id!: string;
  @IsString() @IsNotEmpty() field!: string; // the on-record field that is wrong (e.g. full_name)
  @IsOptional() @IsString() old_value?: string; // on-record data (server re-reads canonical where possible)
  @IsOptional() @IsString() new_value?: string; // CORRECT data (filled below)
  @IsOptional() @IsString() evidence_ref?: string; // C9=B dedicated correction evidence
  @IsOptional() @IsIn(RAISER_ROLES) raised_by_role?: RaiserRole;
  @IsOptional() @IsIn(FAULT_PARTIES) fault_party?: FaultParty; // 'teacher' → escalate to higher authority (D1/D9)
  @IsOptional() @IsString() note?: string;
}

/** POST /corrections/:id/teacher-approve — the CLASS-SCOPED teacher reviews + approves (C24). */
export class TeacherApproveCorrectionDto {
  @IsOptional() @IsString() note?: string;
}

/** POST /corrections/:id/sign-off — final approver: ANY of {Principal, VP, Super Principal, Coordinator}, no threshold. */
export class SignOffCorrectionDto {
  @IsOptional() @IsString() note?: string;
}

/** PUT /corrections/:id — revise the corrected data / a revised proof while open (C7/C36). */
export class UpdateCorrectionDto {
  @IsOptional() @IsString() new_value?: string;
  @IsOptional() @IsString() evidence_ref?: string;
}

/** POST /corrections/:id/reject — the reviewing teacher rejects with a reason. */
export class RejectCorrectionDto {
  @IsString() @IsNotEmpty() reject_reason!: string;
}

/** GET /corrections — list, scoped to the caller's school. */
export class ListCorrectionsQuery {
  @IsOptional() @IsIn(CORRECTION_STATUSES) status?: CorrectionStatus;
  @IsOptional() @IsUUID() student_id?: string;
}
