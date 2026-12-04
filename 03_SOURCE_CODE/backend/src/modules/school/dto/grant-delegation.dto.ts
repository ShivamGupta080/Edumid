import { IsIn, IsISO8601, IsOptional, IsString, IsUUID } from 'class-validator';

/** The authorities a Principal may delegate (C88; abac.decorator.ts). */
export const DELEGABLE_AUTHORITIES = [
  'proof.approve',
  'attendance.override',
  'complaint.close',
  'delivery.coordinate',
] as const;

/**
 * R-2 delegation grant (POST /school/delegations). A campus Principal
 * (school_admin / super_principal / admin) delegates one of the C88
 * authorities to a VP/Coordinator, scoped to a campus and optionally
 * time-boxed (expires_at — R-2 condition #2/#7).
 */
export class GrantDelegationDto {
  @IsUUID('4', { message: 'delegate_id must be a UUID' })
  delegate_id!: string;

  @IsIn(DELEGABLE_AUTHORITIES as unknown as string[], {
    message: 'authority must be one of the delegable C88 authorities',
  })
  authority!: string;

  @IsOptional()
  @IsUUID('4', { message: 'client_id must be a UUID' })
  client_id?: string;

  @IsOptional()
  @IsISO8601({}, { message: 'expires_at must be an ISO-8601 timestamp' })
  expires_at?: string;
}
