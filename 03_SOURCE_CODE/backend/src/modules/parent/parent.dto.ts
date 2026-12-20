import { IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * POST /parent/verify — a parent confirms the ward's data made available under
 * the EdumID project (the Verify screen's "Approve details" / "Confirm
 * information").
 *
 * `student_id` is required and must be the caller's OWN ward (foreign → 404).
 * `fields` (optional) narrows the confirmation to a subset of the visible
 * card-payload field keys; when omitted, every `show:true` field of the ward's
 * card payload is recorded as the confirmed snapshot. `proof_version` /
 * `note` are informational (the server records the ward's latest proof version
 * regardless; a caller-supplied value is never trusted as the version).
 */
export class VerifyWardDto {
  @IsUUID('4', { message: 'student_id must be a UUID' })
  student_id!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  fields?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(64)
  proof_version?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  note?: string;
}
