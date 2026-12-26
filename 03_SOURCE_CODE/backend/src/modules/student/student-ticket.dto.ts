import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * POST /api/student/tickets body — the prototype's "file a ticket" form.
 *
 * priority is client-facing (low | normal | high); the service maps it onto the
 * DB's stored values (Critical | High | Medium | Low, migration 0016) before
 * the INSERT.
 */
export class StudentTicketDto {
  @IsString()
  @IsNotEmpty({ message: 'subject is required' })
  @MaxLength(200)
  subject!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  detail?: string;

  @IsOptional()
  @IsIn(['low', 'normal', 'high'], {
    message: 'priority must be one of low, normal, high',
  })
  priority?: 'low' | 'normal' | 'high';
}
