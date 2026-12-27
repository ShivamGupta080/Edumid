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
import { VendorSignUpDto, SchoolSignUpDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { vendorScopeValid } from './vendor-scope.util';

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
   * Malformed-`:id` guard (D-51; house pattern from clients/notifications/design).
   * `school_signup_requests.id` is a uuid column, so a garbage path `:id` would
   * reach pg as `22P02 invalid input syntax for type uuid` → HTTP 500. Reject it
   * as 404 with the module's own code. The vendor-only 403 is thrown in the
   * controller (`vendorOf`) BEFORE this method is reached, so 403 outranks 404
   * (no id-oracle). Scope/tenant checks are untouched — this only rejects
   * malformed ids; valid-format unknown UUIDs still reach pg.
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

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

  /**
   * In-app school signup (owner ruling 2026-12-05) — Principal / Super
   * Principal / Vice Principal. ROUTING: a vendor code maps the request to
   * THAT vendor (sub_vendor code → its active Main parent); no code (direct
   * portal) → the default Main Vendor. Creates a PENDING request in the
   * resolved vendor's queue. NO account is created here; the vendor's approval
   * provisions the school + school-side account.
   */
  async signUpSchool(dto: SchoolSignUpDto): Promise<{ requestId: string; status: string }> {
    const client = await this.pool.connect();
    try {
      const dup = await client.query(
        `SELECT id, status FROM school_signup_requests WHERE LOWER(email) = LOWER($1)`,
        [dto.email],
      );
      if (dup.rowCount && dup.rowCount > 0) {
        throw new ConflictException({
          code: 'EMAIL_TAKEN',
          message: 'A signup request already exists for this email',
        });
      }
      const passwordHash = await argon2.hash(dto.password);
      // §5.4/C2: code → that vendor; no code → default Main Vendor.
      const linked = await this.resolveLinkedVendor(client, dto.vendorCode);
      const role = dto.intendedRole ?? 'school_admin';
      const code = dto.schoolCode.trim().toUpperCase();
      const res = await client.query(
        `INSERT INTO school_signup_requests
           (school_name, school_code, admin_name, email, phone, password_hash,
            intended_role, vendor_code, owner_vendor_id, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending') RETURNING id`,
        [
          dto.schoolName,
          code,
          dto.adminName ?? null,
          dto.email,
          dto.phone ?? null,
          passwordHash,
          role,
          dto.vendorCode ?? null,
          linked.vendorId,
        ],
      );
      return { requestId: res.rows[0].id, status: 'pending' };
    } finally {
      client.release();
    }
  }

  /** Main Vendor queue: pending school signup requests for THIS vendor only. */
  async listSchoolSignupRequests(vendorId: string) {
    const res = await this.pool.query(
      `SELECT id, school_name, school_code, admin_name, email, phone, intended_role,
              status, created_at
         FROM school_signup_requests
        WHERE owner_vendor_id = $1 AND status = 'pending'
        ORDER BY created_at DESC`,
      [vendorId],
    );
    return res.rows;
  }

  /**
   * Vendor approves a school signup request → provisions the school (clients)
   * + the school-side account (intended_role) + user_roles. Idempotent-safe:
   * only a 'pending' request owned by THIS vendor can be approved. `userId` is
   * the APPROVING vendor user (recorded in approved_by → users FK).
   */
  async approveSchoolSignupRequest(userId: string, vendorId: string, requestId: string) {
    // D-51: guard BEFORE the FOR UPDATE transaction opens (a guard inside it
    // would still hand the raw id to pg → 22P02).
    this.assertUuidId(requestId, 'SIGNUP_NOT_FOUND');
    const client = await this.pool.connect();
    try {
      const req = await client.query(
        `SELECT * FROM school_signup_requests
          WHERE id = $1 AND owner_vendor_id = $2 AND status = 'pending'
          FOR UPDATE`,
        [requestId, vendorId],
      );
      if (!req.rowCount) {
        throw new NotFoundException({
          code: 'SIGNUP_NOT_FOUND',
          message: 'No pending school signup request for this vendor',
        });
      }
      const r = req.rows[0];
      const school = await client.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, status, created_by)
         VALUES ($1,$2,$3,'active',$4) RETURNING id`,
        [r.school_code, r.school_name, r.owner_vendor_id, vendorId],
      );
      const roleRes = await client.query('SELECT id FROM roles WHERE key = $1', [r.intended_role]);
      const roleId = roleRes.rows[0]?.id;
      if (!roleId) {
        throw new BadRequestException({
          code: 'INVALID_ROLE',
          message: `Unknown role key: ${r.intended_role}`,
        });
      }
      const user = await client.query(
        `INSERT INTO users (email, phone, password_hash, full_name, status, owner_vendor_id, client_id, email_verified, phone_verified)
         VALUES ($1,$2,$3,$4,'active',$5,$6,TRUE,TRUE) RETURNING id`,
        [
          r.email,
          r.phone,
          r.password_hash,
          r.admin_name || r.school_name,
          r.owner_vendor_id,
          school.rows[0].id,
        ],
      );
      await client.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2)', [
        user.rows[0].id,
        roleId,
      ]);
      await client.query(
        `UPDATE school_signup_requests
            SET status = 'approved', approved_at = now(), approved_by = $1
          WHERE id = $2`,
        [userId, requestId],
      );
      return {
        requestId,
        status: 'approved',
        schoolId: school.rows[0].id,
        userId: user.rows[0].id,
      };
    } finally {
      client.release();
    }
  }

  /** Vendor rejects a pending school signup request (reason optional). */
  async rejectSchoolSignupRequest(vendorId: string, requestId: string, reason?: string) {
    // D-51: guard before the UPDATE runs (raw uuid column → 22P02 → 500).
    this.assertUuidId(requestId, 'SIGNUP_NOT_FOUND');
    const res = await this.pool.query(
      `UPDATE school_signup_requests
          SET status = 'rejected', reject_reason = $3
        WHERE id = $1 AND owner_vendor_id = $2 AND status = 'pending'
        RETURNING id`,
      [requestId, vendorId, reason ?? null],
    );
    if (!res.rowCount) {
      throw new NotFoundException({
        code: 'SIGNUP_NOT_FOUND',
        message: 'No pending school signup request for this vendor',
      });
    }
    return { requestId, status: 'rejected' };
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

  /** Decode (verify) a normal ACCESS token; returns its payload or null. */
  decodeAccess(token: string): { sub?: string; role?: string; client?: string } | null {
    try {
      return this.jwt.verify(token) as { sub?: string; role?: string; client?: string };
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
    // PRS §13.4 / §D-021 vendor authenticator — this legacy email path is what
    // `POST /auth/login` runs for `{email, password}`, and it previously skipped
    // the vendor scope ENTIRELY (a wrong/absent vendor code still minted a
    // token). Same shared rule as the identifier path: a vendor-role account
    // MUST send its Vendor Code and it must match the account's vendor.
    // Checked AFTER password + status so a wrong code is indistinguishable from
    // a wrong password (no vendor-code oracle).
    if (!(await vendorScopeValid(this.pool, user, dto.vendorCode))) {
      throw new UnauthorizedException({ code: 'AUTH_INVALID', message: 'Invalid email or password' });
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

    const { refreshToken, ttlSeconds } = await this.createSession(user.id, meta, dto.persistentLogin === true);
    // Vendor kind + code so the console can route sub-vendors to /sub-vendor
    // (a sub-vendor account carries role vendor_admin — role alone can't tell
    // it apart from a main-vendor admin). Null when not vendor-scoped.
    let vendorKind: string | null = null;
    let vendorCode: string | null = null;
    if (user.owner_vendor_id) {
      const vres = await this.pool.query(
        'SELECT kind, vendor_code FROM vendors WHERE id = $1 AND deleted_at IS NULL',
        [user.owner_vendor_id],
      );
      if (vres.rows[0]) {
        vendorKind = vres.rows[0].kind;
        vendorCode = vres.rows[0].vendor_code;
      }
    }
    return {
      accessToken,
      refreshToken,
      role: roleKey,
      userId: user.id,
      clientId: user.client_id,
      vendorKind,
      vendorCode,
      // C61 — honest "remember me": real refresh-token lifetime, not a no-op.
      persistentLogin: dto.persistentLogin === true,
      refreshExpiresIn: ttlSeconds,
    };
  }

  /**
   * Create a session row with a hashed refresh token.
   * C61 persistentLogin: `persistent:true` → sessions.persistent = TRUE and the
   * school persistent-login window (default 365 days) instead of the 14-day
   * default refresh TTL.
   */
  private async createSession(
    userId: string,
    meta: { ip?: string; userAgent?: string },
    persistent = false,
  ): Promise<{ refreshToken: string; ttlSeconds: number }> {
    const refreshToken = crypto.randomBytes(48).toString('hex');
    const tokenPrefix = refreshToken.slice(0, 32); // O(1) lookup index
    const refreshHash = await argon2.hash(refreshToken);
    const ttlSeconds = persistent
      ? this.sessionConfig.schoolPersistentLoginDays() * 24 * 60 * 60
      : this.sessionConfig.refreshTtlSeconds();
    await this.pool.query(
      `INSERT INTO sessions (user_id, refresh_token_hash, token_prefix, expires_at, ip, user_agent, persistent)
       VALUES ($1,$2,$3, now() + ($4 || ' seconds')::interval, $5, $6, $7)`,
      [userId, refreshHash, tokenPrefix, String(ttlSeconds), meta.ip ?? null, meta.userAgent ?? null, persistent],
    );
    return { refreshToken, ttlSeconds };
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
    // createSession returns {refreshToken, ttlSeconds} — destructure the token
    // string. Returning the whole object here broke every client's reload
    // restore (an `as String?` cast throws, the refresh is swallowed, logout).
    const { refreshToken } = await this.createSession(match.user_id, meta);
    return { accessToken, refreshToken, role: roleKey, clientId: match.client_id };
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

  // ─── Teacher activation via Principal-shared link / QR ────────────────────
  // Prototype: "School-issued access — your Principal shared a secure link /
  // QR to activate this account." Token is HMAC-signed (cardVerifySecret),
  // carries user_id + expiry, never a raw database id.

  private async activateViaToken(token: string): Promise<{
    userId: string; roleKey: string; accessToken: string; refreshToken: string;
  }> {
    // Import card token verification (same pattern as student-identity/card-token.ts)
    const { verifyCardToken } = await import('../student-identity/card-token');
    const payload = verifyCardToken(token);
    if (!payload || !payload.sid) {
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'Invalid or expired activation token' });
    }

    const client = await this.pool.connect();
    try {
      const res = await client.query(
        `SELECT u.id, u.email, u.phone, u.status, u.email_verified, u.phone_verified,
                u.owner_vendor_id, u.client_id
         FROM users u WHERE u.id = $1`,
        [payload.sid],
      );
      const user = res.rows[0];
      if (!user) {
        throw new NotFoundException({ code: 'NO_USER', message: 'User not found' });
      }
      if (user.status === 'active' && user.email_verified && user.phone_verified) {
        throw new BadRequestException({ code: 'ALREADY_ACTIVE', message: 'Account already activated' });
      }

      await client.query(
        `UPDATE users SET status = 'active', email_verified = TRUE, phone_verified = TRUE, updated_at = now() WHERE id = $1`,
        [payload.sid],
      );

      const roleKey = await this.resolveRoleKey(payload.sid);
      const meta = { ip: undefined as string | undefined, userAgent: undefined as string | undefined };
      const accessTtl = this.sessionConfig.accessTtlSeconds();
      const accessToken = await this.jwt.signAsync(
        { sub: payload.sid, role: roleKey, vendor: user.owner_vendor_id ?? null, client: user.client_id ?? null },
        { expiresIn: accessTtl },
      );
      const { refreshToken, ttlSeconds } = await this.createSession(payload.sid, meta, false);

      await this.audit.write({
        actorId: payload.sid,
        action: 'auth.activation',
        meta: { method: 'link_or_qr', role: roleKey },
      });

      return { userId: payload.sid, roleKey, accessToken, refreshToken };
    } finally {
      client.release();
    }
  }

  /** Activate via secure activation link (Principal-shared). */
  async activateViaLink(activationLink: string) {
    return this.activateViaToken(activationLink);
  }

  /** Activate via QR code scanned from Principal's QR. */
  async activateViaQr(qrToken: string) {
    return this.activateViaToken(qrToken);
  }
}
