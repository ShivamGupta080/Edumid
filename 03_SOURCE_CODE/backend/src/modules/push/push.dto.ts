import { Type } from 'class-transformer';
import { IsIn, IsObject, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';

/**
 * Push DTOs. The global ValidationPipe runs with `forbidNonWhitelisted`, so
 * EVERY field the clients send must be declared here or the request is 400.
 */

export class WebPushKeysDto {
  @IsString()
  @MaxLength(512)
  p256dh: string;

  @IsString()
  @MaxLength(512)
  auth: string;
}

/** POST /push/subscribe — a browser PushSubscription. */
export class SubscribeWebDto {
  @IsOptional()
  @IsIn(['web'])
  kind?: 'web';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  endpoint?: string;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => WebPushKeysDto)
  keys?: WebPushKeysDto;

  /**
   * The Flutter web lane posts the raw browser `PushSubscription.toJSON()` here
   * (`{subscription:{endpoint, expirationTime, keys:{p256dh,auth}}}`) — see
   * `mobile/lib/api.dart` `pushSubscribe`. Both shapes are accepted and
   * normalized to one row; the flat shape stays the documented contract.
   * Deliberately NOT `@ValidateNested`: `expirationTime` and friends are
   * browser-owned and must survive the global `forbidNonWhitelisted` pipe.
   */
  @IsOptional()
  @IsObject()
  subscription?: Record<string, any>;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  deviceLabel?: string;
}

/** POST /push/device — the native Flutter lane's FCM registration token. */
export class RegisterDeviceDto {
  @IsIn(['android', 'ios'])
  kind: 'android' | 'ios';

  @IsString()
  @MaxLength(4096)
  token: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  deviceLabel?: string;
}

/** POST /push/unsubscribe — one of the two identifiers. */
export class UnsubscribeDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  endpoint?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4096)
  token?: string;
}
