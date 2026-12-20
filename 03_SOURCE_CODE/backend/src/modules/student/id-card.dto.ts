import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

/**
 * POST /api/student/id-card/reprint — the student app's "New reprint request"
 * (student_app_prototype.html → Reprint Requests → reason / quantity / notes).
 *
 * `reason` is the prototype's free text (its select offers "Damaged card",
 * "Lost card", "Photo change", "Name / detail correction"); the service maps it
 * to the schema's canonical `reprint_requests.reason` code and keeps the text
 * verbatim in `sub_reason`. Min 5 characters so an empty "ok" never becomes a
 * request.
 */
export class StudentReprintRequestDto {
  @IsString()
  @MinLength(5)
  @MaxLength(200)
  reason!: string;

  /** Prototype input: min 1, max 5. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  quantity?: number;

  /** Optional note for the teacher / Principal. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
