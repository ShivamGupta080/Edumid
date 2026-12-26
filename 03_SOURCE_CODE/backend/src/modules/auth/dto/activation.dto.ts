import { IsString, MinLength, MaxLength } from 'class-validator';

/** POST /auth/activate-link — verify an activation link sent by a Principal. */
export class ActivateLinkDto {
  @IsString() @MinLength(32) @MaxLength(512)
  activationLink!: string; // base64url(payload).base64url(hmac) signed token
}

/** POST /auth/verify-qr — verify a QR code scanned from Principal's shared QR. */
export class VerifyQrDto {
  @IsString() @MinLength(32) @MaxLength(512)
  qrToken!: string; // base64url(payload).base64url(hmac) signed token
}
