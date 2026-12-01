import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Attendance DTOs (C16/C34). The ONLY approved attendance states are
 * present | absent | late — nothing beyond these three is accepted.
 */
export const ATTENDANCE_STATUSES = ['present', 'absent', 'late'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

/** One student's mark inside a bulk request. */
export class AttendanceMarkDto {
  @IsUUID() student_id!: string;
  @IsIn(ATTENDANCE_STATUSES) status!: AttendanceStatus;
}

/**
 * POST /attendance/bulk — a Class Teacher bulk-marks a class for a date.
 * `period` omitted/null = a DAILY mark (C16); a number = a PERIOD-wise mark
 * (C34). class_id is validated server-side against the caller's OWN school and
 * their ASSIGNED classes — a body-supplied foreign/out-of-scope class is never
 * trusted (403/404).
 */
export class BulkMarkDto {
  @IsUUID() class_id!: string;
  @IsString() @IsNotEmpty() att_date!: string; // YYYY-MM-DD
  @IsOptional() @IsInt() @Min(1) @Max(12) period?: number | null;
  @IsArray() @ValidateNested({ each: true }) @Type(() => AttendanceMarkDto)
  marks!: AttendanceMarkDto[];
}

/** GET /attendance/summary query (date and/or range, optional class filter). */
export class AttendanceSummaryQuery {
  @IsOptional() @IsString() class_id?: string;
  @IsOptional() @IsString() att_date?: string;   // single date (YYYY-MM-DD)
  @IsOptional() @IsString() date_from?: string;  // range start (inclusive)
  @IsOptional() @IsString() date_to?: string;    // range end (inclusive)
}

/** PATCH /attendance/:id/override — Principal audited override (C16). */
export class OverrideAttendanceDto {
  @IsIn(ATTENDANCE_STATUSES) status!: AttendanceStatus;
  @IsString() @IsNotEmpty() override_reason!: string;
}
