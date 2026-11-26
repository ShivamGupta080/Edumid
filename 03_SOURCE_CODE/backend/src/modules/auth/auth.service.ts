import { Injectable, ConflictException, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { DB_POOL } from '../db/db.module';
import { VendorSignUpDto } from './dto/signup.dto';

/** Postgres unique-violation → 409 (email/phone/vendor-code). */
function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

/**
 * Restricted token (MR-3): a pending (unapproved) account gets a token that
 * grants NO data access — only verify/resubmit/approval-status routes accept it.
 */
export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Vendor applicant sign-up (PRS §13.1–13.2, C2/C41).
   * The backend resolves the role — any client-supplied `role` is ignored.
   * Account starts `pending` and receives a RESTRICTED token (MR-3).
   */
  async signUpVendor(dto: VendorSignUpDto): Promise<{ userId: string; status: string }> {
    const client = await this.pool.connect();
    try {
      const exists = await client.query('SELECT id FROM users WHERE email = $1', [dto.email]);
      if (exists.rowCount && exists.rowCount > 0) {
        throw new ConflictException({ code: 'EMAIL_TAKEN', message: 'Email already registered' });
      }

      const passwordHash = await argon2.hash(dto.password);
      // New vendor applicants attach to the Default Vendor (is_default) as sub_vendor applicant.
      const defaultVendor = await client.query(
        'SELECT id FROM vendors WHERE is_default = TRUE AND deleted_at IS NULL LIMIT 1',
      );
      const ownerVendorId = defaultVendor.rows[0]?.id ?? null;

      let inserted;
      try {
        inserted = await client.query(
          `INSERT INTO users (email, phone, password_hash, full_name, status, owner_vendor_id)
           VALUES ($1,$2,$3,$4,'pending',$5) RETURNING id, status`,
          [dto.email, dto.phone, passwordHash, dto.name, ownerVendorId],
        );
      } catch (err) {
        if (isUniqueViolation(err)) {
          throw new ConflictException({
            code: 'ACCOUNT_EXISTS',
            message: 'An account with this email or phone already exists',
          });
        }
        throw err;
      }
      const user = inserted.rows[0];

      // MR-3: record a pending vendor application (restricted until approved).
      await client.query(
        `INSERT INTO vendor_applications (applicant_user_id, requested_role, status)
         VALUES ($1,'vendor_admin','pending')`,
        [user.id],
      );

      return { userId: user.id, status: user.status };
    } finally {
      client.release();
    }
  }

  /** Issue a restricted token for a pending account (MR-3). No data-scoped claims. */
  async issueRestrictedToken(userId: string): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, account_status: 'pending', scope: 'restricted' },
      { expiresIn: 900 },
    );
  }

  /** Decode (verify) a restricted token; returns its payload or null. */
  decodeRestricted(token: string): { sub?: string; scope?: string } | null {
    try {
      return this.jwt.verify(token) as { sub?: string; scope?: string };
    } catch {
      return null;
    }
  }

  /**
   * Issue a mobile OTP (BR-030): 6-digit, hashed at rest, single-use, expires,
   * retry-limited. Returns the plaintext code ONLY so the dev transport can
   * deliver it; production sends via Sms and discards the plaintext.
   */
  async issuePhoneOtp(userId: string): Promise<string> {
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    const codeHash = await argon2.hash(code);
    const client = await this.pool.connect();
    try {
      await client.query(
        `INSERT INTO otp_challenges (user_id, channel, purpose, code_hash, expires_at)
         VALUES ($1,'sms','signup',$2, now() + interval '10 minutes')`,
        [userId, codeHash],
      );
    } finally {
      client.release();
    }
    return code;
  }

  /**
   * Verify a mobile OTP (BR-021/030): single-use, expiry, retry limit.
   * Marks phone_verified on success.
   */
  async verifyPhoneOtp(userId: string, code: string): Promise<void> {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        `SELECT id, code_hash, expires_at, consumed_at, attempts FROM otp_challenges
         WHERE user_id = $1 AND channel = 'sms' AND purpose = 'signup'
           AND consumed_at IS NULL
         ORDER BY created_at DESC LIMIT 1`,
        [userId],
      );
      const row = res.rows[0];
      if (!row) throw new NotFoundException({ code: 'OTP_NOT_FOUND', message: 'No pending OTP' });
      if (new Date(row.expires_at) < new Date()) {
        throw new BadRequestException({ code: 'OTP_EXPIRED', message: 'OTP expired' });
      }
      if (row.attempts >= 5) {
        throw new BadRequestException({ code: 'OTP_LOCKED', message: 'Too many attempts' });
      }
      const ok = await argon2.verify(row.code_hash, code);
      if (!ok) {
        await client.query('UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1', [row.id]);
        throw new BadRequestException({ code: 'OTP_INVALID', message: 'Invalid OTP' });
      }
      await client.query('UPDATE otp_challenges SET consumed_at = now() WHERE id = $1', [row.id]);
      await client.query('UPDATE users SET phone_verified = TRUE, updated_at = now() WHERE id = $1', [userId]);
    } finally {
      client.release();
    }
  }

  /**
   * Issue an email-verification token (single-use, opaque, hashed at rest).
   * Returns the plaintext token for the dev transport only.
   */
  async issueEmailVerification(userId: string): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = await argon2.hash(token);
    const client = await this.pool.connect();
    try {
      await client.query(
        `INSERT INTO otp_challenges (user_id, channel, purpose, code_hash, expires_at)
         VALUES ($1,'email','signup',$2, now() + interval '24 hours')`,
        [userId, tokenHash],
      );
    } finally {
      client.release();
    }
    return token;
  }

  /** Verify email token (BR-021): marks email_verified on success. */
  async verifyEmail(userId: string, token: string): Promise<void> {
    const client = await this.pool.connect();
    try {
      const res = await client.query(
        `SELECT id, code_hash, expires_at, consumed_at FROM otp_challenges
         WHERE user_id = $1 AND channel = 'email' AND purpose = 'signup'
           AND consumed_at IS NULL
         ORDER BY created_at DESC LIMIT 1`,
        [userId],
      );
      const row = res.rows[0];
      if (!row) throw new NotFoundException({ code: 'VERIFY_NOT_FOUND', message: 'No pending verification' });
      if (new Date(row.expires_at) < new Date()) {
        throw new BadRequestException({ code: 'VERIFY_EXPIRED', message: 'Verification link expired' });
      }
      const ok = await argon2.verify(row.code_hash, token);
      if (!ok) {
        throw new BadRequestException({ code: 'VERIFY_INVALID', message: 'Invalid verification token' });
      }
      await client.query('UPDATE otp_challenges SET consumed_at = now() WHERE id = $1', [row.id]);
      await client.query('UPDATE users SET email_verified = TRUE, updated_at = now() WHERE id = $1', [userId]);
    } finally {
      client.release();
    }
  }

  /** Find a user id by email (for verify flows that only carry email). */
  async findIdByEmail(email: string): Promise<string | null> {
    const client = await this.pool.connect();
    try {
      const res = await client.query('SELECT id FROM users WHERE email = $1', [email]);
      return res.rows[0]?.id ?? null;
    } finally {
      client.release();
    }
  }
}
