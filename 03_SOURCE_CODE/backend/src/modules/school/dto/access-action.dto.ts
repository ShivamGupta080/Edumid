import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Body for the principal-scoped access-governance actions
 * (POST /school/access/:userId/restrict | deactivate | force-logout | activate).
 *
 * `reason` is OPTIONAL at the DTO layer for deactivate / force-logout / activate,
 * but the RESTRICT action enforces a non-empty `reason` in the service (C37:
 * every governance mutation is audited with a stated cause). Never accepts a
 * client_id from the body — the campus scope is always derived from the
 * authenticated caller (S1.4).
 */
export class AccessActionDto {
  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'reason must be at most 200 characters' })
  reason?: string;
}
