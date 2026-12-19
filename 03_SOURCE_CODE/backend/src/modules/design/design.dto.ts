import { IsOptional } from 'class-validator';

/** Design / VDP module DTOs (PROPOSED scaffold — D2 owner-gate pending).
 *  Field shapes mirror the prototype's Data Model; all optional until confirmed.
 *  Every field carries @IsOptional so the global whitelist+forbidNonWhitelisted
 *  ValidationPipe keeps them — an undecorated property is stripped/forbidden (400). */

export class CreateDesignDto {
  @IsOptional() name?: string;
  @IsOptional() category?: string;
  @IsOptional() product?: string;
  @IsOptional() card_w_mm?: number;
  @IsOptional() card_h_mm?: number;
  @IsOptional() orientation?: 'landscape' | 'portrait';
  @IsOptional() front_back?: 'front' | 'back' | 'both';
  @IsOptional() design_json?: unknown;
  @IsOptional() field_defs?: unknown;
}

export class PublishRevisionDto {
  @IsOptional() revision?: number;
  @IsOptional() design_json?: unknown;
  @IsOptional() field_defs?: unknown;
}

export class CreateInstanceDto {
  @IsOptional() template_design_id?: string;
  @IsOptional() source_revision?: number;
  @IsOptional() form_settings_snapshot?: unknown;
  @IsOptional() applicability?: unknown;
}

export class UpdateMappingsDto {
  @IsOptional() mappings?: Array<{ template_field_key: string; project_field_key: string; match_source: string }>;
}

export class GenerateProofDto {
  @IsOptional() data_ref?: unknown;
  @IsOptional() card_count?: number;
}

export class CreateBatchDto {
  @IsOptional() proof_id?: string;
  @IsOptional() sheet_count?: number;
  @IsOptional() card_count?: number;
}

export class RaiseChangeDto {
  @IsOptional() reason?: string;
  @IsOptional() scope?: string;
}

export class DecideChangeDto {
  @IsOptional() decision?: 'approve' | 'reject';
  @IsOptional() decision_by?: string;
}

/**
 * BW3 DS2 — POST /proofs/:id/review (designer_app_prototype.html proof review).
 * Same decision vocabulary as the change-request decide; the approve path
 * reuses the lock state machine (POST /api/proofs/:id/lock).
 */
export class ReviewProofDto {
  @IsOptional() decision?: 'approve' | 'reject';
  @IsOptional() note?: string;
}

export class EnqueueJobDto {
  @IsOptional() job_type?: string;
  @IsOptional() payload?: unknown;
}
