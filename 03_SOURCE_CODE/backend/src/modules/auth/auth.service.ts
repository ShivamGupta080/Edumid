import { Injectable, ConflictException, Inject } from '@nestjs/common';
import { Pool } from 'pg';
import * as argon2 from 'argon2';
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
}
