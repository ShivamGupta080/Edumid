import { IsArray, IsIn, IsObject, IsOptional, IsString } from 'class-validator';

export type BulkSection = 'student' | 'teacher' | 'staff';

export interface BulkOptions {
  /** Auto-generate admission/employee numbers (next-in-transaction) vs use file numbers. */
  idMode: 'auto' | 'file';
  /** Invalid-mobile handling: blank the mobile & import, or skip the row. */
  mobileMode: 'blank' | 'skip';
}

/** POST /bulk-import/preview — mapping + options -> cleaned rows + statuses + notes. No writes. */
export class BulkPreviewDto {
  @IsIn(['student', 'teacher', 'staff'])
  section!: BulkSection;
  @IsOptional() @IsString() campusId?: string;
  /** Vendor-side: the target client (school) id. School-side callers may omit (campus resolved from token). */
  @IsOptional() @IsString() clientId?: string;
  /** Parsed rows (client-side CSV/Excel parse, header-normalised object rows). */
  @IsArray()
  rows!: Record<string, unknown>[];
  /** source header -> canonical field key (one column -> one field, one field -> one column). */
  @IsObject()
  mapping!: Record<string, string>;
  @IsOptional() @IsObject()
  options?: BulkOptions;
}

/** POST /bulk-import/commit — per-row decisions, one transaction per batch, idempotent on batch id. */
export class BulkCommitDto extends BulkPreviewDto {
  /** rowIndex (0-based) -> 'import' | 'skip'. Default for a clean row = import; flagged = skip. */
  @IsOptional() @IsObject()
  decisions?: Record<number, 'import' | 'skip'>;
  /** Client-generated idempotency key — a retry with the same key returns the prior batch. */
  @IsOptional() @IsString() idempotencyKey?: string;
}
