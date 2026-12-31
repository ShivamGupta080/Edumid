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

/**
 * POST /attendance/scan — QR-scan attendance (digital vcard / ID-card token).
 * `token` is the same HMAC-signed identity token minted by /student/id-card and
 * surfaced by the vCard QR (C13/C24). `att_date` defaults to today (IST);
 * `status` defaults to `present`; `period` (C34) is optional. The student is
 * resolved server-side from the VERIFIED token — never a body-supplied id.
 */
export class ScanMarkDto {
  @IsString() @IsNotEmpty() token!: string;
  @IsOptional() @IsString() att_date?: string; // YYYY-MM-DD (default today)
  @IsOptional() @IsInt() @Min(1) @Max(12) period?: number | null;
  @IsOptional() @IsIn(ATTENDANCE_STATUSES) status?: AttendanceStatus;
}

/**
 * POST /attendance/face — face-capture attendance (C16/C34). `student_id` is
 * the student the teacher is marking (the face photo is the proof — the
 * attendance row is upserted present). `photo` is a data-URL / base64 image
 * captured from the device camera; it is written to `uploads/face/` and the
 * resulting URL is returned. The student must be in the caller's OWN school
 * and in a class they are assigned to (C16).
 */
export class ScanFaceDto {
  @IsUUID() student_id!: string;
  @IsString() @IsNotEmpty() photo!: string; // data URL or base64
  @IsOptional() @IsString() att_date?: string; // YYYY-MM-DD (default today)
}

/**
 * POST /attendance/face-recognize — group-photo attendance (C16/C34). The
 * teacher captures the WHOLE class (1-2 photos); the backend detects every
 * face, embeds it (128-d), matches it against the enrolled student profile
 * photos and marks attendance present for every match. The photo can contain
 * multiple faces (person 1, person 2, …) — each is matched independently.
 */
export class RecognizeFaceDto {
  @IsString() @IsNotEmpty() photo!: string; // data URL or base64 (group photo)
  @IsOptional() @IsString() att_date?: string; // YYYY-MM-DD (default today)
}
