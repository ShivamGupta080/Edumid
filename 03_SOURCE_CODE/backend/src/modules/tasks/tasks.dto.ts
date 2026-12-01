import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Task DTOs (PRS §3.8 C51, §14.12). The ONLY approved task statuses are
 * todo | in_progress | done | blocked, and the ONLY approved priorities are
 * Critical | High | Medium | Low — nothing beyond these is accepted.
 */
export const TASK_STATUSES = ['todo', 'in_progress', 'done', 'blocked'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

/**
 * POST /tasks — create a project task / milestone (PRS §14.12, C51).
 * `client_visible = TRUE` marks a milestone/pending action a school may see
 * (C51); `notes` is INTERNAL and never returned to a client scope. For a
 * school caller client_id is resolved from the token; a vendor/Super Admin
 * caller supplies it (the token carries no client claim for them).
 */
export class CreateTaskDto {
  @IsOptional() @IsUUID() client_id?: string;
  @IsOptional() @IsUUID() project_id?: string;
  @IsOptional() @IsUUID() order_id?: string;

  @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @IsOptional() @IsString() detail?: string;

  @IsOptional() @IsIn(TASK_STATUSES) status?: TaskStatus;
  @IsOptional() @IsIn(TASK_PRIORITIES) priority?: TaskPriority;
  @IsOptional() @IsDateString() deadline?: string;

  @IsOptional() @IsBoolean() client_visible?: boolean;
  @IsOptional() @IsString() notes?: string; // INTERNAL (C51)

  @IsOptional() @IsUUID() assigned_to_vendor_id?: string;
  @IsOptional() @IsUUID() assigned_to_user_id?: string;
  @IsOptional() @IsBoolean() is_blocker?: boolean;
}

/** PATCH /tasks/:id — update fields on an existing task. */
export class UpdateTaskDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) title?: string;
  @IsOptional() @IsString() detail?: string;

  @IsOptional() @IsIn(TASK_STATUSES) status?: TaskStatus;
  @IsOptional() @IsIn(TASK_PRIORITIES) priority?: TaskPriority;
  @IsOptional() @IsDateString() deadline?: string;

  @IsOptional() @IsBoolean() client_visible?: boolean;
  @IsOptional() @IsString() notes?: string; // INTERNAL (C51)

  @IsOptional() @IsUUID() assigned_to_vendor_id?: string;
  @IsOptional() @IsUUID() assigned_to_user_id?: string;
  @IsOptional() @IsBoolean() is_blocker?: boolean;
}
