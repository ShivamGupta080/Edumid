import { Injectable, ConflictException, Inject, BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { DB_POOL } from '../db/db.module';
import { SessionConfig } from '../../config/session.config';
import { MfaConfig } from '../../config/mfa.config';
import { generateTotpSecret, verifyTotp } from './totp';
import { validatePassword, passwordMessage } from './identifier';
import { AuditService } from '../audit/audit.service';
import { VendorSignUpDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';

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
        private readonly sessionConfig: SessionConfig,
        private readonly mfaConfig: MfaConfig,
        private readonly audit: AuditService,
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
      // §5.4/C2: resolve the linked Main Vendor. A valid, active Vendor Code links
      // the applicant to that Main Vendor (sub_vendor code → its Active parent);
      // no code → the Default Vendor queue (C52). Never a client-supplied vendor id.
      const linked = await this.resolveLinkedVendor(client, dto.vendor_code);
      const ownerVendorId = linked.vendorId;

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

      // MR-3: record a pending vendor application (restricted until approved),
      // linked to the Main Vendor that will review it (C2/C41 two-stage).
      await client.query(
        `INSERT INTO vendor_applications
           (applicant_user_id, requested_role, status, linked_main_vendor_id, vendor_code_entered, route_type)
         VALUES ($1,'vendor_admin','pending',$2,$3,$4)`,
        [user.id, linked.vendorId, dto.vendor_code ?? null, linked.routeType],
      );

      return { userId: user.id, status: user.status };
    } finally {
      client.release();
    }
  }

  /** §5.4/C2: resolve the linked Main Vendor for an applicant.
   *  - Valid + active code → that vendor (sub_vendor code → its Active parent).
   *  - No/unknown/unusable code → the Default Vendor queue (C52).
   *  Never links to a suspended/inactive vendor; never trusts a client id. */
  private async resolveLinkedVendor(
    client: PoolClient,
    rawCode?: string,
  ): Promise<{ vendorId: string | null; routeType: string }> {
    const defaultVendor = async () => {
      const def = await client.query(
        'SELECT id FROM vendors WHERE is_default = TRUE AND deleted_at IS NULL LIMIT 1',
      );
      return { vendorId: (def.rows[0]?.id as string | undefined) ?? null, routeType: 'default' };
    };
    const code = (rawCode ?? '').trim().toUpperCase();
    if (!code) return defaultVendor();
    const res = await client.query(
      `SELECT id, kind, status, parent_vendor_id FROM vendors
       WHERE UPPER(vendor_code) = $1 AND deleted_at IS NULL LIMIT 1`,
      [code],
    );
    const v = res.rows[0];
    if (!v || v.status !== 'active') return defaultVendor();
    if (v.kind === 'sub_vendor') {
      if (!v.parent_vendor_id) return defaultVendor();
      const parent = await client.query(
        'SELECT id, status FROM vendors WHERE id = $1 AND deleted_at IS NULL',
        [v.parent_vendor_id],
      );
      if (!parent.rows[0] || parent.rows[0].status !== 'active') return defaultVendor();
      return { vendorId: parent.rows[0].id as string, routeType: 'code' };
    }
    return { vendorId: v.id as string, routeType: 'code' };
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

  /** Resolve a user's primary role key server-side (role never trusted from client). */
  async resolveRoleKey(userId: string): Promise<string> {
    const res = await this.pool.query(
      `SELECT r.key FROM user_roles ur JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = $1 ORDER BY r.key LIMIT 1`,
      [userId],
    );
    return res.rows[0]?.key ?? 'pending_applicant';
  }

  /**
   * Login (PRS §13.5, C61): verify password, require activation, issue
   * access + rotating refresh. Role + tenant read from server relationships.
   */
  async login(dto: LoginDto, meta: { ip?: string; userAgent?: string }) {
    const res = await this.pool.query(
      'SELECT id, password_hash, status, email_verified, phone_verified, owner_vendor_id, client_id FROM users WHERE email = $1',
      [dto.email],
    );
    const user = res.rows[0];
    // Uniform failure (no user enumeration).
    if (!user || !user.password_hash) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }
    const ok = await argon2.verify(user.password_hash, dto.password);
    if (!ok) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }
    if (user.status !== 'active') {
      throw new UnauthorizedException({ code: 'NOT_ACTIVE', message: 'Account not activated/approved' });
    }
    // BR-021: both OTP (phone) + email verification required before activation.
    if (!user.email_verified || !user.phone_verified) {
      throw new UnauthorizedException({ code: 'NOT_VERIFIED', message: 'Verify email and phone first' });
    }

    const roleKey = await this.resolveRoleKey(user.id);
    const accessTtl = this.sessionConfig.accessTtlSeconds();
    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        role: roleKey,
        vendor: user.owner_vendor_id ?? null,
        client: user.client_id ?? null,
      },
      { expiresIn: accessTtl },
    );

    const refreshToken = await this.createSession(user.id, meta);
    return { accessToken, refreshToken, role: roleKey, userId: user.id };
  }

  /** Create a session row with a hashed refresh token; returns plaintext refresh. */
  private async createSession(
    userId: string,
    meta: { ip?: string; userAgent?: string },
  ): Promise<string> {
    const refreshToken = crypto.randomBytes(48).toString('hex');
    const tokenPrefix = refreshToken.slice(0, 32); // O(1) lookup index
    const refreshHash = await argon2.hash(refreshToken);
    const refreshTtl = this.sessionConfig.refreshTtlSeconds();
    await this.pool.query(
      `INSERT INTO sessions (user_id, refresh_token_hash, token_prefix, expires_at, ip, user_agent)
       VALUES ($1,$2,$3, now() + ($4 || ' seconds')::interval, $5, $6)`,
      [userId, refreshHash, tokenPrefix, String(refreshTtl), meta.ip ?? null, meta.userAgent ?? null],
    );
    return refreshToken;
  }

  /**
   * Rotate the refresh token (PRS §13.5): the presented token is revoked and a
   * new pair issued. Reuse of a rotated (revoked) token is rejected.
   * Lookup is O(1) via token_prefix, then full argon2 verify (hash at rest).
   */
  async refresh(presentedToken: string, meta: { ip?: string; userAgent?: string }) {
    const tokenPrefix = presentedToken.slice(0, 32);
    const res = await this.pool.query(
      `SELECT s.id, s.user_id, s.refresh_token_hash, s.revoked_at, s.expires_at,
              u.status, u.owner_vendor_id, u.client_id
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_prefix = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [tokenPrefix],
    );
    const match = res.rows[0];
    if (!match || !(await argon2.verify(match.refresh_token_hash, presentedToken))) {
      throw new UnauthorizedException({ code: 'BAD_REFRESH', message: 'Invalid or expired refresh token' });
    }
    if (match.status !== 'active') {
      throw new UnauthorizedException({ code: 'NOT_ACTIVE', message: 'Account not active' });
    }

    // Rotate: revoke old, issue new.
    await this.pool.query('UPDATE sessions SET revoked_at = now() WHERE id = $1', [match.id]);
    const roleKey = await this.resolveRoleKey(match.user_id);
    const accessTtl = this.sessionConfig.accessTtlSeconds();
    const accessToken = await this.jwt.signAsync(
      { sub: match.user_id, role: roleKey, vendor: match.owner_vendor_id ?? null, client: match.client_id ?? null },
      { expiresIn: accessTtl },
    );
    const refreshToken = await this.createSession(match.user_id, meta);
    return { accessToken, refreshToken, role: roleKey };
  }

  /** Logout: revoke the refresh token immediately (C61). O(1) prefix lookup. */
  async logout(presentedToken: string): Promise<void> {
    const tokenPrefix = presentedToken.slice(0, 32);
    const res = await this.pool.query(
      'SELECT id, refresh_token_hash FROM sessions WHERE token_prefix = $1 AND revoked_at IS NULL',
      [tokenPrefix],
    );
    const row = res.rows[0];
    if (row && (await argon2.verify(row.refresh_token_hash, presentedToken))) {
      await this.pool.query('UPDATE sessions SET revoked_at = now() WHERE id = $1', [row.id]);
    }
    // Idempotent: unknown/expired token is a silent no-op on logout.
  }

  // ─── MFA (C60) ────────────────────────────────────────────────────────────
  // Mandatory: Super Admin, Main Vendor, Vendor Admin. Optional: Sub Vendor,
  // vendor staff. Available: Principals. Methods: authenticator app (TOTP) +
  // email OTP. Enrolment/changes/failed attempts audited.

  /** Whether a role is REQUIRED to enrol MFA (C60) — env-driven via MfaConfig. */
    isMfaMandatoryRole(roleKey: string): boolean {
      return this.mfaConfig.isMandatoryRole(roleKey);
    }

  /** Whether the user has an ENABLED MFA enrollment. */
  async hasMfaEnabled(userId: string): Promise<boolean> {
    const res = await this.pool.query(
      'SELECT 1 FROM mfa_enrollments WHERE user_id = $1 AND enabled = TRUE LIMIT 1',
      [userId],
    );
    return (res.rowCount ?? 0) > 0;
  }

  /** Begin TOTP enrolment: generate + store a (disabled) secret, return it. */
  async beginTotpEnrolment(userId: string): Promise<string> {
    const secret = generateTotpSecret();
    await this.pool.query(
      `INSERT INTO mfa_enrollments (user_id, method, secret, enabled)
       VALUES ($1,'totp',$2,FALSE)`,
      [userId, secret],
    );
    return secret;
  }

  /** Confirm TOTP enrolment with a valid code → mark enabled. */
  async confirmTotpEnrolment(userId: string, code: string): Promise<boolean> {
    const res = await this.pool.query(
      `SELECT id, secret FROM mfa_enrollments
       WHERE user_id = $1 AND method = 'totp' AND enabled = FALSE
       ORDER BY created_at DESC LIMIT 1`,
      [userId],
    );
    const row = res.rows[0];
    if (!row || !row.secret) return false;
    if (!verifyTotp(row.secret, code)) return false;
    await this.pool.query('UPDATE mfa_enrollments SET enabled = TRUE WHERE id = $1', [row.id]);
    // Keep only the enabled enrollment; drop other pending ones.
    await this.pool.query(
      "DELETE FROM mfa_enrollments WHERE user_id = $1 AND method = 'totp' AND enabled = FALSE",
      [userId],
    );
    return true;
  }

  /** Verify a TOTP code against the user's ENABLED enrollment. */
  async verifyTotpCode(userId: string, code: string): Promise<boolean> {
    const res = await this.pool.query(
      "SELECT secret FROM mfa_enrollments WHERE user_id = $1 AND method = 'totp' AND enabled = TRUE LIMIT 1",
      [userId],
    );
    const secret = res.rows[0]?.secret;
    if (!secret) return false;
    return verifyTotp(secret, code);
  }

  // ─── Session revocation (C61) ─────────────────────────────────────────────
  // Revoke on: logout, password change, account disabled, role change,
  // suspension, security incident.

  /** Revoke ALL of a user's sessions (password change, role change, suspension). */
  async revokeAllSessions(userId: string): Promise<number> {
    const res = await this.pool.query(
      'UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL',
      [userId],
    );
    return res.rowCount ?? 0;
  }

  /** Change password + revoke all sessions (force re-login everywhere). */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    // §10.1 policy: 10..128 + blocklist + personal fields (mobile/full_name/user_id).
    const u = await this.pool.query(
      'SELECT password_hash, phone, full_name, user_id FROM users WHERE id = $1',
      [userId],
    );
    const current = u.rows[0]?.password_hash;
    if (!current || !(await argon2.verify(current, currentPassword))) {
      throw new UnauthorizedException({ code: 'BAD_PASSWORD', message: 'Current password incorrect' });
    }
    const check = validatePassword(newPassword, {
      mobile: u.rows[0]?.phone ?? null,
      name: u.rows[0]?.full_name ?? null,
      userId: u.rows[0]?.user_id ?? null,
    });
    if (!check.ok) {
      throw new BadRequestException({ code: 'PASSWORD_POLICY', message: passwordMessage(check.code) });
    }
    const newHash = await argon2.hash(newPassword);
    await this.pool.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [newHash, userId]);
    await this.revokeAllSessions(userId);
    await this.audit.write({ actorId: userId, action: 'auth.password_change', meta: { changed: true } });
  }

  /**
   * Self-service profile update (P-171). Updates the caller's own display
   * name. The login identifier (phone) is intentionally NOT editable here —
   * it requires OTP verification. Audits `auth.profile_update`.
   */
  async updateProfile(userId: string, fullName: string): Promise<void> {
    const u = await this.pool.query('SELECT id FROM users WHERE id = $1', [userId]);
    if (!u.rows[0]) {
      throw new NotFoundException({ code: 'NO_USER', message: 'User not found' });
    }
    await this.pool.query('UPDATE users SET full_name = $1, updated_at = now() WHERE id = $2', [fullName, userId]);
    await this.audit.write({ actorId: userId, action: 'auth.profile_update', meta: { field: 'full_name' } });
  }
}
