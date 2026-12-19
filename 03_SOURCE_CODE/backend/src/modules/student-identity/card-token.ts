import * as crypto from 'crypto';
import { cardVerifySecret } from '../../common/config/app-secrets';

/**
 * Signed card-verification token (PRS §15.4 QR verification).
 * The QR / share link carries an HMAC-signed, expiring token — NEVER a raw
 * database id. Format:  base64url(payloadJson) + '.' + base64url(hmac)
 * where payload = { sid, cid, exp }. The signing key is server-held
 * (CARD_VERIFY_SECRET, falling back to JWT_ACCESS_SECRET) and never leaves
 * the server. Tokens are verified with a constant-time compare.
 */
export type CardTokenKind = 'student' | 'staff' | 'parent';

export interface CardTokenPayload {
  sid: string; // person id (student id, or user id when kind === 'staff')
  cid: string; // client (school) id
  exp: number; // epoch seconds
  kind?: CardTokenKind; // 'student' (default) | 'staff' — backward-compatible
}

function b64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

function secret(): string {
  return cardVerifySecret();
}

function sign(data: string): string {
  return b64url(crypto.createHmac('sha256', secret()).update(data).digest());
}

/** Default validity: 7 days (share links are time-limited, §15.4). */
export const CARD_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

/** Mint a token for any person kind (student or staff). */
export function mintIdentityToken(
  pid: string,
  cid: string,
  kind: CardTokenKind,
  ttlSeconds = CARD_TOKEN_TTL_SECONDS,
): string {
  const payload: CardTokenPayload = { sid: pid, cid, kind, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const body = b64url(Buffer.from(JSON.stringify(payload), 'utf8'));
  return `${body}.${sign(body)}`;
}

export function mintCardToken(sid: string, cid: string, ttlSeconds = CARD_TOKEN_TTL_SECONDS): string {
  return mintIdentityToken(sid, cid, 'student', ttlSeconds);
}

/** sha256 hex of a token — the blacklist key (token itself is never stored). */
export function tokenHash(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Verify signature + expiry; returns the payload or null (never throws). */
export function verifyCardToken(token: string | undefined | null): CardTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, mac] = parts;
  const expected = sign(body);
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(fromB64url(body).toString('utf8')) as CardTokenPayload;
    if (!payload?.sid || !payload?.cid || typeof payload.exp !== 'number') return null;
    if (payload.exp * 1000 < Date.now()) return null; // expired
    return payload;
  } catch {
    return null;
  }
}
