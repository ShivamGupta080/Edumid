import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

/**
 * Notifications DTOs (C55).
 *
 * The approved channel set and the C55 channel→category gating constants live
 * here and are re-exported by the service so the rules are defined once.
 *
 * C55 verbatim:
 *  • in_app   — MANDATORY for every supported event (never gated).
 *  • email    — approvals, proofs, quotes, invoices, payments, complaints,
 *               account events.
 *  • sms      — OTPs, critical security alerts, urgent approvals, delivery
 *               updates (and NOTHING else).
 *  • whatsapp — OPTIONAL, subject to integration AND explicit user consent.
 */
export const NOTIFICATION_CHANNELS = ['in_app', 'email', 'sms', 'whatsapp'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_CATEGORIES = [
  'approval',
  'proof',
  'quote',
  'invoice',
  'payment',
  'complaint',
  'account_event',
  'otp',
  'security_alert',
  'urgent_approval',
  'delivery_update',
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

/** Categories for which SMS is permitted (C55). Everything else → no SMS. */
export const SMS_CATEGORIES: readonly NotificationCategory[] = [
  'otp',
  'security_alert',
  'urgent_approval',
  'delivery_update',
];

/** Categories for which email is permitted (C55). */
export const EMAIL_CATEGORIES: readonly NotificationCategory[] = [
  'approval',
  'proof',
  'quote',
  'invoice',
  'payment',
  'complaint',
  'account_event',
];

/**
 * Roles that may read the delivery logs / trigger a dispatch (admin/audit).
 * `super_admin` is the platform authority used by audit/commission (C59);
 * `admin` is the seeded Admin-staff role.
 */
export const NOTIFICATION_ADMIN_ROLES = new Set(['super_admin', 'admin']);

/**
 * POST /notifications/send — enqueue a notification for an event + recipient(s).
 * `user_ids` is optional for convenience: when omitted, recipients are resolved
 * SERVER-SIDE from the caller's own tenant by `audience_role` (never a body
 * client/vendor id). Recipients may also be narrowed to one client with
 * `client_id`, which must be the caller's own tenant.
 */
export class SendNotificationDto {
  @IsString() @IsNotEmpty() event_key!: string;
  @IsOptional() @IsArray() @IsUUID('all', { each: true }) user_ids?: string[];
  @IsOptional() @IsString() audience_role?: string;
  @IsOptional() @IsUUID() client_id?: string;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() body?: string;
  /** Template variables — reserved for a future templating pass (not interpolated today). */
  @IsOptional() variables?: Record<string, unknown>;
}

/** GET /notifications — the caller's own in-app notifications. */
export class ListNotificationsQuery {
  @IsOptional() @IsBoolean() @IsIn([true, false, 'true', 'false'])
  unread_only?: boolean | string;
  @IsOptional() @IsString() event_key?: string;
  @IsOptional() @IsInt() @Min(1) limit?: number;
  @IsOptional() @IsInt() @Min(0) offset?: number;
}

/** POST /notifications/:id/read — mark ONE of the caller's in-app notifications read. */
export class MarkReadDto {}

/** POST /notifications/preferences — set a per-event per-channel preference (C55). */
export class SetPreferenceDto {
  @IsString() @IsNotEmpty() event_key!: string;
  @IsIn(NOTIFICATION_CHANNELS) channel!: NotificationChannel;
  @IsBoolean() enabled!: boolean;
  /**
   * WhatsApp opt-in CONSENT flag (C55). Required and must be TRUE to enable the
   * whatsapp channel — the user must have explicitly consented.
   */
  @IsOptional() @IsBoolean() whatsapp_consent?: boolean;
}

/** POST /notifications/dispatch — process pending notifications (delivery worker stub). */
export class DispatchDto {
  @IsOptional() @IsInt() @Min(1) limit?: number;
}
