import { ArrayNotEmpty, IsArray, IsString } from 'class-validator';

/**
 * P-141 bulk proof sign-off (batch wrapper around the C36 single approval).
 * Each proof id is validated + audited individually — the route never skips a
 * proof without an explicit per-proof result.
 */
export class BulkSignOffDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'proofIds must be a non-empty array' })
  @IsString({ each: true, message: 'each proofId must be a string' })
  proofIds!: string[];
}
