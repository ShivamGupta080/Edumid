import {
  ArrayMaxSize,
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
 * Roles that may ORIGINATE a notification (`POST /notifications/send`).
 *
 * D-81 (security): the route carries no `@RequireScope`/`@RequirePermission`
 * (mixed-actor, C51 precedent), so without this set ANY authenticated token —
 * student, parent, teacher, driver — could enqueue a notification with a
 * caller-supplied title/body into another user's feed (spoofing inside the
 * tenant). The set is the module's own "authorised internal callers" statement,
 * made explicit.
 *
 * ⚠️ C55 says only "role permissions" — it does NOT enumerate notification
 * originators, and no shipped flow calls this route yet. This set is therefore a
 * DENY-BY-DEFAULT SECURITY GATE, not a new business rule: it is the union of the
 * three groups that plausibly originate a notification (platform administration,
 * school management/office, vendor management). It is recorded for owner review
 * in PROJECT_TRACKER/EDUMID_TASK_QUEUE.md (D-81) — an owner-approved list can
 * widen or narrow it without touching any other code.
 *
 * Deliberately OUT (end-recipient roles): student, parent, teacher, driver,
 * operator, designer, photographer, field_executive, auditor_*.
 */
export const NOTIFICATION_SEND_ROLES = new Set([
  // platform
  'super_admin',
  'admin',
  // school management / office
  'school_admin',
  'super_principal',
  'vice_principal',
  'school_coordinator',
  'staff',
  // vendor management (main_vendor = top vendor-actor role, same set as approvals)
  'main_vendor',
  'vendor_admin',
  'vendor_staff',
  'production_manager',
]);

/**
 * POST /notifications/send — enqueue a notification for an event + recipient(s).
 * Caller must hold an originator role (`NOTIFICATION_SEND_ROLES`, D-81).
 * `user_ids` is optional for convenience and is NARROWED to the caller's own
 * tenant; when omitted, recipients are resolved SERVER-SIDE from the caller's own
 * tenant by `audience_role` (never a body client/vendor id). Recipients may also
 * be narrowed to one client with `client_id`, which must be the caller's own tenant.
 */
export class SendNotificationDto {
  @IsString() @IsNotEmpty() event_key!: string;
  @IsOptional() @IsArray() @ArrayMaxSize(1000) @IsUUID('all', { each: true }) user_ids?: string[];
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
