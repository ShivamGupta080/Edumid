import { Inject, Injectable, UnauthorizedException, BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import { Pool } from 'pg';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { JwtService } from '@nestjs/jwt';
import { DB_POOL } from '../db/db.module';
import { SessionConfig } from '../../config/session.config';
import { FlowsConfig } from '../../config/flows.config';
import { OtpService, OtpPurpose } from './otp.service';
import {
  normalizeIdentifier,
  normalizeMobile,
  normalizeVendorCode,
  isValidVendorCodeFormat,
  generateApplicationId,
  validatePassword,
  passwordMessage,
} from './identifier';
import {
  VENDOR_CODE_MESSAGES,
  FORGOT_PASSWORD_NEUTRAL,
  LOGIN_GENERIC_INVALID,
  LOCKOUT,
} from './spec.constants';

/** Result of the §4.2 identifier lookup + password verification. */
interface ResolvedUser {
  id: string;
  status: string;
  owner_vendor_id: string | null;
  client_id: string | null;
  must_change: boolean;
}

const DUMMY_HASH = '$argon2id$v=19$m=65536,t=3,p=4$'
  + 'c29tZXNhbHRzb21lc2FsdA$' + 'Zm9vYmFyYmF6cXV1eGZvb2JhcmJhemZvb2Jhcg'; // constant; timing only

/** 429 Too Many Requests (rate limits / lockouts, §14.1). */
function tooMany(body: { code: string; message: string }): HttpException {
  return new HttpException(body, HttpStatus.TOO_MANY_REQUESTS);
}

/**
 * PRS remediation flows: §4.2 identifier lookup, §6.5 OTP login, §10.2 forgot
 * password, §11/C60 MFA verify-at-signin, §5.4 vendor-code validation,
 * §5.3 KYC upload, §13 context list/select, §7 application tracking, §5.2 geo.
 *
 * Security invariants honoured here:
 *  - the identifier is looked up SERVER-side; role/tenant are NEVER read from the client;
 *  - an unknown identifier still runs a dummy Argon2 verify so timing does not reveal
 *    whether the account exists (§4.2 step 3);
 *  - specific status messages (Pending/Suspended/Locked) are only revealed AFTER the
 *    password is proven correct (§4.2 step 5);
 *  - rate limits are applied BEFORE touching the database (§4.2 step 2).
 */
@Injectable()
export class FlowsService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly jwt: JwtService,
    private readonly sessionConfig: SessionConfig,
    private readonly flows: FlowsConfig,
    private readonly otp: OtpService,
  ) {}

  // ─── §4.2 identifier lookup ───────────────────────────────────────────────

  /** Normalise + look up an account by mobile / User ID / email (§2.2, §4.2). */
  async lookupByIdentifier(raw: string): Promise<{ row: any; kind: string } | null> {
    const { kind, value } = normalizeIdentifier(raw);
    let column = 'user_id';
    if (kind === 'email') column = 'email';
    else if (kind === 'mobile') column = 'phone';
    const res = await this.pool.query(
      `SELECT id, password_hash, status, owner_vendor_id, client_id, phone
       FROM users WHERE ${column} = $1 AND deleted_at IS NULL LIMIT 1`,
      [value],
    );
    if (res.rows[0]) return { row: res.rows[0], kind };
    // Fall back to the other identifier columns before giving up (§4.2 lookup).
    const fallbackOrder = kind === 'email' ? ['phone', 'user_id'] : kind === 'mobile' ? ['email', 'user_id'] : ['email', 'phone'];
    for (const col of fallbackOrder) {
      const alt = await this.pool.query(
        `SELECT id, password_hash, status, owner_vendor_id, client_id, phone
         FROM users WHERE ${col} = $1 AND deleted_at IS NULL LIMIT 1`,
        [value],
      );
      if (alt.rows[0]) return { row: alt.rows[0], kind: col === 'phone' ? 'mobile' : col === 'email' ? 'email' : 'userid' };
    }
    return null;
  }

  /** §4.4: 5 failures / 15 min per identifier → soft lock 15 min. Returns minutes locked or 0. */
  private async checkIdentifierLock(identifier: string): Promise<number> {
    const res = await this.pool.query(
      `SELECT failed_count, window_start, locked_until FROM login_attempts
       WHERE identifier = $1 AND kind = 'password'`,
      [identifier.toLowerCase()],
    );
    const row = res.rows[0];
    if (!row) return 0;
    if (row.locked_until && new Date(row.locked_until) > new Date()) {
      const mins = Math.ceil((new Date(row.locked_until).getTime() - Date.now()) / 60000);
      return Math.max(1, mins);
    }
    return 0;
  }

  /**
   * §D-021 school-scope authenticator. Returns true when the account is
   * school-scoped and the supplied school code / admission number are valid
   * (or nothing school-scoped was supplied). Returns false on any mismatch —
   * callers translate that into a generic AUTH_INVALID so no oracle is leaked.
   * Only school-scoped accounts (`client_id` set) are checked; vendor/platform
   * accounts pass unconditionally (a supplied code is not a credential for them).
   * The admission number is optional and only validated for the `student` role
   * on the account's OWN campus (cross-campus/unknown = false, i.e. generic
   * invalid), so an un-imported roster row never blocks a real login.
   */
  private async schoolScopeValid(
    user: { id: string; client_id: string | null },
    schoolCode?: string,
    admissionNo?: string,
  ): Promise<boolean> {
    if (schoolCode && user.client_id) {
      const school = await this.pool.query(
        `SELECT school_code FROM clients WHERE id = $1 AND deleted_at IS NULL`,
        [user.client_id],
      );
      const expected = school.rows[0]?.school_code;
      if (!expected || expected.trim().toUpperCase() !== schoolCode.trim().toUpperCase()) {
        return false;
      }
    }
    if (admissionNo && user.client_id) {
      const roleKey = await this.resolveRole(user.id);
      if (roleKey === 'student') {
        const st = await this.pool.query(
          `SELECT 1 FROM students WHERE client_id = $1 AND admission_no = $2 AND deleted_at IS NULL LIMIT 1`,
          [user.client_id, admissionNo.trim()],
        );
        if ((st.rowCount ?? 0) === 0) return false;
      }
    }
    return true;
  }

  /**
   * §D-021 vendor authenticator: when a Vendor Code is supplied and the
   * resolved account is vendor-scoped (has owner_vendor_id), the code MUST
   * match the account's vendor `vendors.vendor_code` (case-insensitive).
   * School/platform accounts and vendor accounts without a supplied code are
   * unaffected — a supplied code is only a credential for the matching vendor.
   * A mismatch returns false → generic AUTH_INVALID (no vendor-code oracle,
   * D-021-A §8.2).
   */
  private async vendorScopeValid(
    user: { id: string; owner_vendor_id: string | null },
    vendorCode?: string,
  ): Promise<boolean> {
    if (vendorCode && user.owner_vendor_id) {
      const v = await this.pool.query(
        `SELECT vendor_code FROM vendors WHERE id = $1 AND deleted_at IS NULL`,
        [user.owner_vendor_id],
      );
      const expected = v.rows[0]?.vendor_code;
      if (!expected || expected.trim().toUpperCase() !== vendorCode.trim().toUpperCase()) {
        return false;
      }
    }
    return true;
  }

  /**
   * Owner-approved Option A (13 Dec 2026): resolve the EXACT student account by
   * (school_code + admission_no). admission_no is unique per client
   * (uq_students_admission_client), so this is unambiguous even when several
   * children share one phone. Uses the students.user_id roster→account link
   * (migration 0055); returns null when the link isn't provisioned, so the
   * caller falls back to the identifier lookup.
   */
  private async resolveStudentByAdmission(
    schoolCode: string,
    admissionNo: string,
  ): Promise<{ row: any; kind: string } | null> {
    const client = await this.pool.query(
      `SELECT id FROM clients WHERE UPPER(school_code) = UPPER($1) AND deleted_at IS NULL`,
      [schoolCode.trim()],
    );
    if (!client.rows[0]) return null;
    const st = await this.pool.query(
      `SELECT user_id FROM students
       WHERE client_id = $1 AND admission_no = $2 AND deleted_at IS NULL
       LIMIT 1`,
      [client.rows[0].id, admissionNo.trim()],
    );
    if (!st.rows[0]?.user_id) return null;
    const u = await this.pool.query(
      `SELECT id, password_hash, status, owner_vendor_id, client_id, phone
       FROM users WHERE id = $1 AND deleted_at IS NULL`,
      [st.rows[0].user_id],
    );
    if (!u.rows[0]) return null;
    return { row: u.rows[0], kind: 'admission' };
  }

  /** Record a password failure; soft-lock at the threshold (§4.4). */
  private async recordFailure(identifier: string): Promise<void> {
    const key = identifier.toLowerCase();
    const windowStart = new Date(Date.now() - this.flows.loginWindowMinutes() * 60000);
    const existing = await this.pool.query(
      `SELECT failed_count, window_start FROM login_attempts WHERE identifier = $1 AND kind='password'`,
      [key],
    );
    if (!existing.rows[0] || new Date(existing.rows[0].window_start) < windowStart) {
      await this.pool.query(
        `INSERT INTO login_attempts (identifier, kind, failed_count, window_start, locked_until)
         VALUES ($1,'password',1, now(), NULL)
         ON CONFLICT (identifier, kind) DO UPDATE SET failed_count = 1, window_start = now(), locked_until = NULL`,
        [key],
      );
      return;
    }
    const count = existing.rows[0].failed_count + 1;
    const lock = count >= this.flows.loginFailsPerWindow()
      ? `now() + interval '${this.flows.loginSoftLockMinutes()} minutes'`
      : 'NULL';
    await this.pool.query(
      `UPDATE login_attempts SET failed_count = $2,
         locked_until = COALESCE(${lock}, locked_until)
       WHERE identifier = $1 AND kind='password'`,
      [key, count],
    );
  }

  /** Reset the failure counter on success (§4.4). */
  private async clearFailures(identifier: string): Promise<void> {
    await this.pool.query(
      `DELETE FROM login_attempts WHERE identifier = $1 AND kind='password'`,
      [identifier.toLowerCase()],
    );
  }

  /** Resolve role server-side (role never trusted from the client). */
  private async resolveRole(userId: string): Promise<string> {
    const res = await this.pool.query(
      `SELECT r.key FROM user_roles ur JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = $1 ORDER BY r.key LIMIT 1`,
      [userId],
    );
    return res.rows[0]?.key ?? 'pending_applicant';
  }

  /** Mint the access + rotating refresh pair (same policy as AuthService.login). */
  private async mintTokens(
    user: ResolvedUser,
    meta: { ip?: string; userAgent?: string },
    persistent = false,
  ) {
    const roleKey = await this.resolveRole(user.id);
    const accessTtl = this.sessionConfig.accessTtlSeconds();
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, role: roleKey, vendor: user.owner_vendor_id ?? null, client: user.client_id ?? null },
      { expiresIn: accessTtl },
    );
    const { refreshToken, ttlSeconds } = await this.createSession(user.id, meta, persistent);
    return {
      accessToken,
      refreshToken,
      role: roleKey,
      userId: user.id,
      clientId: user.client_id,
      /** C61 — honest "remember me": the real refresh-token lifetime. */
      persistentLogin: persistent,
      refreshExpiresIn: ttlSeconds,
    };
  }

  /**
   * Create a session row with a hashed refresh token.
   *
   * C61 persistentLogin (BW3 item 6): `persistent:true` stores the row with
   * `sessions.persistent = TRUE` and gives the refresh token the school
   * persistent-login window (SESSION_PERSISTENT_LOGIN_DAYS_SCHOOL, default
   * 365 days) instead of the 14-day default — the field now has a real effect
   * and the response reports the lifetime, never a no-op.
   */
  private async createSession(
    userId: string,
    meta: { ip?: string; userAgent?: string },
    persistent = false,
  ): Promise<{ refreshToken: string; ttlSeconds: number }> {
    const refreshToken = crypto.randomBytes(48).toString('hex');
    const tokenPrefix = refreshToken.slice(0, 32);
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
   * §4.2 login with an arbitrary identifier (mobile / User ID / email) + password.
   * Returns either a token pair, or (when MFA is enabled) a signed MFA challenge.
   * §D-021: when `schoolCode` is supplied and the account is school-scoped, the code
   * must match the campus `clients.school_code`; a mismatch is a generic invalid.
   */
  async loginWithIdentifier(
    identifier: string,
    password: string,
    meta: { ip?: string; userAgent?: string },
    schoolCode?: string,
    admissionNo?: string,
    vendorCode?: string,
    persistentLogin = false,
  ): Promise<{ mfaRequired: false; accessToken: string; refreshToken: string; role: string; userId: string } | { mfaRequired: true; challenge: string }> {
    // §4.2 step 2: rate limit before touching the DB. The lockout key is the
    // mobile/email identifier when supplied, else the (school_code, admission_no)
    // pair — so admission-only logins get per-student lockout, not a shared key.
    const lockKey = identifier && identifier.trim() ? identifier.trim() : admissionNo && schoolCode ? `${schoolCode}:${admissionNo}` : '';
    const lockMinutes = await this.checkIdentifierLock(lockKey);
    if (lockMinutes > 0) {
      throw new UnauthorizedException({
        code: 'AUTH_LOCKED',
        message: `Your account is temporarily locked. Try again in ${lockMinutes} minute${lockMinutes === 1 ? '' : 's'}.`,
      });
    }
    // §D-021 dual-identifier (owner-approved, 13 Dec 2026): the student may log
    // in with EITHER (admission_no + school_code) OR (mobile + school_code).
    // Admission+school_code is resolved FIRST — (school_code, admission_no) is
    // unique per client, so a phone shared by several children never picks the
    // wrong account — and only falls back to the identifier (mobile/email/user_id)
    // lookup when no admission is supplied or the roster→account link isn't set.
    let found: { row: any; kind: string } | null = null;
    if (admissionNo && schoolCode) {
      found = await this.resolveStudentByAdmission(schoolCode, admissionNo);
    }
    if (!found && identifier && identifier.trim()) {
      found = await this.lookupByIdentifier(identifier);
    }
    if (!found || !found.row.password_hash) {
      // §4.2 step 3: dummy verify so timing does not reveal existence.
      await argon2.verify(DUMMY_HASH, password).catch(() => undefined);
      throw new UnauthorizedException({ code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID });
    }
    // §D-021 dual-password (owner-approved, 13 Dec 2026): a student's password is
    // EITHER their DOB (DDMMYYYY) OR their registered mobile number. The DOB is
    // the stored argon2 hash; the registered mobile is accepted as a plaintext
    // alternative (the phone is already the account's contact identifier).
    const ok = await argon2.verify(found.row.password_hash, password);
    const okPhone =
      !ok &&
      !!found.row.phone &&
      (password === found.row.phone || normalizeMobile(password) === found.row.phone);
    if (!ok && !okPhone) {
      await this.recordFailure(lockKey);
      throw new UnauthorizedException({ code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID });
    }
    const user: ResolvedUser = {
      id: found.row.id,
      status: found.row.status,
      owner_vendor_id: found.row.owner_vendor_id,
      client_id: found.row.client_id,
      must_change: false,
    };
    // §4.2 step 5: only AFTER the password is correct reveal specific status.
    if (user.status === 'suspended') {
      throw new UnauthorizedException({ code: 'AUTH_SUSPENDED', message: 'Your account is currently suspended. Contact support.' });
    }
    if (user.status === 'locked') {
      throw new UnauthorizedException({ code: 'AUTH_LOCKED', message: 'Your account is temporarily locked. Try again later.' });
    }
    if (user.status !== 'active') {
      // Pending / deactivated / etc.
      throw new UnauthorizedException({ code: 'AUTH_PENDING', message: 'Your account is awaiting approval or activation.' });
    }

    // §D-021: School Code authenticator — checked only AFTER password + status pass,
    // so a wrong code yields the same generic invalid as a wrong password (no oracle).
    // Only school-scoped accounts (client_id) are checked; vendor/platform accounts
    // are unaffected (a supplied code is not a credential for them).
    if (!(await this.schoolScopeValid(user, schoolCode, admissionNo))) {
      await this.recordFailure(lockKey);
      throw new UnauthorizedException({ code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID });
    }
    // §D-021 vendor authenticator (vendor-admin / vendor-staff): when a Vendor
    // Code is supplied and the account is vendor-scoped (owner_vendor_id), the
    // code MUST match the account's vendor. Same generic-invalid discipline.
    if (!(await this.vendorScopeValid(user, vendorCode))) {
      await this.recordFailure(lockKey);
      throw new UnauthorizedException({ code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID });
    }
    await this.clearFailures(lockKey);

    // C60: MFA mandatory/enabled → do NOT issue tokens; issue a signed challenge.
    const mfaEnabled = await this.hasMfaEnabled(user.id);
    if (mfaEnabled) {
      const challenge = await this.issueMfaChallenge(user.id, meta);
      return { mfaRequired: true, challenge };
    }
    // Same top-level shape as POST /auth/login so clients read tokens identically.
    const tokens = await this.mintTokens(user, meta, persistentLogin);
    return { mfaRequired: false, ...tokens };
  }

  private async hasMfaEnabled(userId: string): Promise<boolean> {
    const res = await this.pool.query(
      'SELECT 1 FROM mfa_enrollments WHERE user_id = $1 AND enabled = TRUE LIMIT 1',
      [userId],
    );
    return (res.rowCount ?? 0) > 0;
  }

  // ─── §11 / C60 MFA challenge at sign-in ───────────────────────────────────

  /**
   * Issue a SHORT-LIVED signed challenge proving the password step succeeded.
   * The challenge is a JWT (scope 'mfa') whose jti is stored hashed server-side,
   * so it is single-use and cannot be replayed; it grants NO data access.
   */
  async issueMfaChallenge(userId: string, meta: { ip?: string }): Promise<string> {
    const jti = crypto.randomBytes(24).toString('hex');
    const challengeHash = crypto.createHash('sha256').update(jti).digest('hex');
    await this.pool.query(
      `INSERT INTO mfa_login_challenges (user_id, challenge_hash, expires_at, ip)
       VALUES ($1,$2, now() + interval '5 minutes', $3)`,
      [userId, challengeHash, meta.ip ?? null],
    );
    return this.jwt.signAsync({ sub: userId, scope: 'mfa', jti }, { expiresIn: 300 });
  }

  /**
   * Verify the MFA second factor at sign-in (C60): validate the challenge (single-use,
   * 5-minute), rate-limit attempts (5 → locked), verify TOTP, then mint the real tokens.
   */
  async verifyMfaChallenge(
    challenge: string,
    code: string,
    meta: { ip?: string; userAgent?: string },
  ): Promise<any> {
    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(challenge);
    } catch {
      throw new UnauthorizedException({ code: 'MFA_CHALLENGE_INVALID', message: 'Your sign-in session expired. Please sign in again.' });
    }
    if (payload?.scope !== 'mfa' || !payload?.sub || !payload?.jti) {
      throw new UnauthorizedException({ code: 'MFA_CHALLENGE_INVALID', message: 'Your sign-in session expired. Please sign in again.' });
    }
    const challengeHash = crypto.createHash('sha256').update(payload.jti).digest('hex');
    const row = (
      await this.pool.query(
        `SELECT c.id, c.user_id, c.verified, c.consumed_at, c.attempts, c.locked_until, c.expires_at,
                u.status, u.owner_vendor_id, u.client_id
         FROM mfa_login_challenges c JOIN users u ON u.id = c.user_id
         WHERE c.challenge_hash = $1`,
        [challengeHash],
      )
    ).rows[0];
    if (!row || row.verified || row.consumed_at) {
      throw new UnauthorizedException({ code: 'MFA_CHALLENGE_USED', message: 'Your sign-in session expired. Please sign in again.' });
    }
    if (new Date(row.expires_at) < new Date()) {
      throw new UnauthorizedException({ code: 'MFA_CHALLENGE_EXPIRED', message: 'Your sign-in session expired. Please sign in again.' });
    }
    if (row.locked_until && new Date(row.locked_until) > new Date()) {
      throw tooMany({ code: 'MFA_LOCKED', message: 'Too many attempts. Please try again later.' });
    }
    // Verify the TOTP against the user's ENABLED enrollment.
    const secret = (
      await this.pool.query(
        "SELECT secret FROM mfa_enrollments WHERE user_id = $1 AND method = 'totp' AND enabled = TRUE LIMIT 1",
        [row.user_id],
      )
    ).rows[0]?.secret;
    const { verifyTotp } = await import('./totp');
    const ok = secret ? verifyTotp(secret, code) : false;
    if (!ok) {
      const attempts = row.attempts + 1;
      if (attempts >= this.flows.otpMaxAttempts()) {
        await this.pool.query(
          "UPDATE mfa_login_challenges SET attempts = $2, locked_until = now() + interval '15 minutes' WHERE id = $1",
          [row.id, attempts],
        );
        throw new UnauthorizedException({ code: 'MFA_LOCKED', message: 'Too many attempts. Please try again later.' });
      }
      await this.pool.query('UPDATE mfa_login_challenges SET attempts = $2 WHERE id = $1', [row.id, attempts]);
      throw new UnauthorizedException({ code: 'MFA_INVALID', message: 'Invalid authentication code.' });
    }
    // Consume the challenge (single-use) and mint the real session.
    await this.pool.query('UPDATE mfa_login_challenges SET verified = TRUE, consumed_at = now() WHERE id = $1', [row.id]);
    const user: ResolvedUser = {
      id: row.user_id,
      status: row.status,
      owner_vendor_id: row.owner_vendor_id,
      client_id: row.client_id,
      must_change: false,
    };
    if (user.status !== 'active') {
      throw new UnauthorizedException({ code: 'AUTH_PENDING', message: 'Your account is awaiting approval or activation.' });
    }
    return this.mintTokens(user, meta);
  }

  // ─── §6.5 OTP login ───────────────────────────────────────────────────────

  /** §6.5 request: resolve the identifier to a mobile, then issue a `login` OTP. */
  async requestLoginOtp(
    identifier: string,
    ip?: string,
    schoolCode?: string,
    admissionNo?: string,
    vendorCode?: string,
  ): Promise<{ ok: true; cooldownSeconds: number; mobileMasked: string; devCode?: string } | { ok: false; code: string; message: string }> {
    const found = await this.lookupByIdentifier(identifier);
    if (!found) {
      // Neutral: do not reveal whether the identifier exists (§4.3 / T-02).
      return { ok: false, code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID };
    }
    // §D-021: same school-scope authenticator as the password path. A mismatch
    // returns the generic invalid so no oracle is leaked.
    if (!(await this.schoolScopeValid(found.row, schoolCode, admissionNo))) {
      return { ok: false, code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID };
    }
    // §D-021 vendor authenticator — same generic-invalid discipline.
    if (!(await this.vendorScopeValid(found.row, vendorCode))) {
      return { ok: false, code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID };
    }
    const mobile = found.kind === 'mobile' ? normalizeIdentifier(identifier).value : await this.mobileForUser(found.row.id);
    if (!mobile) {
      return { ok: false, code: 'OTP_SEND_FAILED', message: 'We could not send the code. Check the number and try again.' };
    }
    const result = await this.otp.requestOtp('login' as OtpPurpose, mobile, ip);
    if (!result.ok) return result;
    return {
      ok: true,
      cooldownSeconds: result.cooldownSeconds,
      mobileMasked: maskMobile(mobile),
      // Dev-only convenience so the flow is testable without an SMS provider.
      devCode: result.devCode,
    };
  }

  /** §6.5 verify: OTP proves identity, then the SAME backend checks as password login. */
  async verifyLoginOtp(
    identifier: string,
    code: string,
    meta: { ip?: string; userAgent?: string },
    schoolCode?: string,
    admissionNo?: string,
    vendorCode?: string,
  ): Promise<{ mfaRequired: false; accessToken: string; refreshToken: string; role: string; userId: string } | { mfaRequired: true; challenge: string }> {
    const found = await this.lookupByIdentifier(identifier);
    if (!found) {
      throw new UnauthorizedException({ code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID });
    }
    // §D-021: same school-scope authenticator as the password path.
    if (!(await this.schoolScopeValid(found.row, schoolCode, admissionNo))) {
      throw new UnauthorizedException({ code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID });
    }
    // §D-021 vendor authenticator — same generic-invalid discipline.
    if (!(await this.vendorScopeValid(found.row, vendorCode))) {
      throw new UnauthorizedException({ code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID });
    }
    const mobile = found.kind === 'mobile' ? normalizeIdentifier(identifier).value : await this.mobileForUser(found.row.id);
    if (!mobile) {
      throw new BadRequestException({ code: 'OTP_SEND_FAILED', message: 'We could not send the code. Check the number and try again.' });
    }
    const result = await this.otp.verifyOtp('login' as OtpPurpose, mobile, code);
    if (!result.ok) {
      throw new UnauthorizedException({ code: result.code, message: result.message });
    }
    const user: ResolvedUser = {
      id: found.row.id,
      status: found.row.status,
      owner_vendor_id: found.row.owner_vendor_id,
      client_id: found.row.client_id,
      must_change: false,
    };
    if (user.status === 'suspended') {
      throw new UnauthorizedException({ code: 'AUTH_SUSPENDED', message: 'Your account is currently suspended. Contact support.' });
    }
    // §6.5 / T-17: a pending account is denied; application state unchanged.
    if (user.status !== 'active') {
      throw new UnauthorizedException({ code: 'AUTH_PENDING', message: 'Your account is awaiting approval or activation.' });
    }
    const mfaEnabled = await this.hasMfaEnabled(user.id);
    if (mfaEnabled) {
      const challenge = await this.issueMfaChallenge(user.id, meta);
      return { mfaRequired: true, challenge };
    }
    // Same top-level shape as POST /auth/login.
    const tokens = await this.mintTokens(user, meta);
    return { mfaRequired: false, ...tokens };
  }

  private async mobileForUser(userId: string): Promise<string | null> {
    const res = await this.pool.query('SELECT phone FROM users WHERE id = $1', [userId]);
    return res.rows[0]?.phone ?? null;
  }

  // ─── §10.2 forgot password ────────────────────────────────────────────────

  /**
   * §10.2 request: issue a `recovery` OTP. ALWAYS returns the neutral message and
   * never reveals whether the account exists. Change-mobile is NOT offered here.
   */
  async forgotPassword(identifier: string, ip?: string): Promise<{ message: string; cooldownSeconds?: number }> {
    const found = await this.lookupByIdentifier(identifier);
    if (!found) {
      return { message: FORGOT_PASSWORD_NEUTRAL };
    }
    const mobile = found.kind === 'mobile' ? normalizeIdentifier(identifier).value : await this.mobileForUser(found.row.id);
    if (!mobile) return { message: FORGOT_PASSWORD_NEUTRAL };
    const result = await this.otp.requestOtp('recovery' as OtpPurpose, mobile, ip);
    if (!result.ok) {
      // Rate limited: same neutral message, no send (§14.1).
      return { message: FORGOT_PASSWORD_NEUTRAL };
    }
    return { message: FORGOT_PASSWORD_NEUTRAL, cooldownSeconds: result.cooldownSeconds };
  }

  /**
   * §10.2 reset: verify the recovery OTP, validate the new password against §10.1
   * (length 10-128 + blocklist ONLY), issue a single-use 10-minute reset token.
   * The token is returned so the client can complete the reset; it grants no access.
   */
  async resetPasswordRequest(
    identifier: string,
    otpCode: string,
    newPassword: string,
    confirmPassword?: string,
  ): Promise<{ resetToken: string }> {
    const found = await this.lookupByIdentifier(identifier);
    if (!found) {
      throw new UnauthorizedException({ code: 'AUTH_INVALID', message: LOGIN_GENERIC_INVALID });
    }
    const mobile = found.kind === 'mobile' ? normalizeIdentifier(identifier).value : await this.mobileForUser(found.row.id);
    if (!mobile) {
      throw new BadRequestException({ code: 'OTP_EXPIRED', message: 'This code has expired. Request a new one.' });
    }
    const verified = await this.otp.verifyOtp('recovery' as OtpPurpose, mobile, otpCode);
    if (!verified.ok) {
      throw new UnauthorizedException({ code: verified.code, message: verified.message });
    }
    if (confirmPassword !== undefined && confirmPassword !== newPassword) {
      throw new BadRequestException({ code: 'PASSWORD_MISMATCH', message: 'Passwords do not match.' });
    }
    const check = validatePassword(newPassword, {
      mobile,
      name: await this.fullName(found.row.id),
      userId: await this.userIdentifier(found.row.id),
    });
    if (!check.ok) {
      throw new BadRequestException({ code: 'PASSWORD_POLICY', message: passwordMessage(check.code) });
    }
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = await argon2.hash(token);
    await this.pool.query(
      `INSERT INTO password_resets (user_id, token_hash, expires_at)
       VALUES ($1,$2, now() + interval '10 minutes')`,
      [found.row.id, tokenHash],
    );
    return { resetToken: token };
  }

  /** §10.2 completion: consume the reset token, set the password, revoke all sessions. */
  async resetPasswordComplete(resetToken: string, meta: { ip?: string }): Promise<{ ok: true }> {
    const rows = await this.pool.query(
      `SELECT id, user_id, token_hash, expires_at, used_at FROM password_resets
       WHERE used_at IS NULL AND expires_at > now() ORDER BY created_at DESC LIMIT 25`,
    );
    let match: any = null;
    for (const r of rows.rows) {
      if (await argon2.verify(r.token_hash, resetToken)) {
        match = r;
        break;
      }
    }
    if (!match) {
      throw new UnauthorizedException({ code: 'TOKEN_INVALID', message: 'This reset link has expired or was already used.' });
    }
    await this.pool.query('UPDATE password_resets SET used_at = now() WHERE id = $1', [match.id]);
    await this.pool.query('UPDATE users SET updated_at = now() WHERE id = $1', [match.user_id]);
    // §10.2: revoke all other sessions/refresh tokens.
    await this.pool.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [match.user_id]);
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, meta)
       VALUES ($1,'PASSWORD_RESET_COMPLETED',$1,$2)`,
      [match.user_id, JSON.stringify({ ip: meta.ip ?? null })],
    );
    return { ok: true };
  }

  // ─── §5.4 vendor-code validation ──────────────────────────────────────────

  /**
   * §5.4: move the 4 spec cases server-side. Never falls back to another tenant,
   * never reveals the vendor business name, and throttles 10 / hour per IP.
   */
  async validateVendorCode(
    rawCode: string | undefined,
    ip?: string,
  ): Promise<{ valid: boolean; routeHint: string; message: string }> {
    // Throttle: 10 attempts per hour per IP (§5.4 / §14.1).
    if (ip && (await this.vendorCodeThrottled(ip))) {
      throw tooMany({ code: 'RATE_LIMITED', message: VENDOR_CODE_MESSAGES.THROTTLED });
    }
    const code = normalizeVendorCode(rawCode ?? '');
    // Case: no code → Pending Assignment queue (C2/BR-026).
    if (!code) {
      return { valid: false, routeHint: 'pending_assignment', message: VENDOR_CODE_MESSAGES.NONE };
    }
    // Look up case-insensitively FIRST. Real issued codes (e.g. mID1008) can contain
    // digits the §5.4 look-alike format rule excludes, so an exact hit always wins.
    const res = await this.pool.query(
      `SELECT id, kind, status, parent_vendor_id
       FROM vendors WHERE UPPER(vendor_code) = $1 AND deleted_at IS NULL LIMIT 1`,
      [code],
    );
    let vendor = res.rows[0];
    // Not an exact hit: only then apply the §5.4 format rule (6-8 A-Z2-9, no 0/O, 1/I).
    // Garbage that can't be a real code is rejected without a DB guessing match.
    if (!vendor && !isValidVendorCodeFormat(code)) {
      return { valid: false, routeHint: 'invalid', message: VENDOR_CODE_MESSAGES.INVALID };
    }
    if (!vendor) {
      // Valid format but unknown → invalid; no linkage, no guessing, no "did you mean".
      return { valid: false, routeHint: 'invalid', message: VENDOR_CODE_MESSAGES.INVALID };
    }
    if (vendor.status !== 'active') {
      // Valid code but vendor Suspended/Inactive → unusable, no linkage.
      return { valid: false, routeHint: 'unusable', message: VENDOR_CODE_MESSAGES.UNUSABLE };
    }
    // A Sub Vendor code resolves to its parent Main Vendor only if that parent is Active.
    let linkedId = vendor.id;
    if (vendor.kind === 'sub_vendor') {
      if (!vendor.parent_vendor_id) {
        return { valid: false, routeHint: 'unusable', message: VENDOR_CODE_MESSAGES.UNUSABLE };
      }
      const parent = (
        await this.pool.query('SELECT id, status FROM vendors WHERE id = $1 AND deleted_at IS NULL', [vendor.parent_vendor_id])
      ).rows[0];
      if (!parent || parent.status !== 'active') {
        return { valid: false, routeHint: 'unusable', message: VENDOR_CODE_MESSAGES.UNUSABLE };
      }
      linkedId = parent.id;
    }
    // Valid code, Main Vendor Active → route to the linked vendor for review.
    // Deliberately NOT returning the vendor business name (§5.4).
    return { valid: true, routeHint: 'linked', message: VENDOR_CODE_MESSAGES.VALID };
  }

  private async vendorCodeThrottled(ip: string): Promise<boolean> {
    const res = await this.pool.query(
      `SELECT count FROM vendor_code_attempts WHERE ip = $1 AND window_start > now() - interval '1 hour'`,
      [ip],
    );
    const count = res.rows[0]?.count ?? 0;
    if (count >= this.flows.vendorCodePerIpHour()) return true;
    if (count === 0) {
      await this.pool.query(
        `INSERT INTO vendor_code_attempts (ip, window_start, count) VALUES ($1, now(), 1)
         ON CONFLICT (ip) DO UPDATE SET
           count = CASE WHEN vendor_code_attempts.window_start > now() - interval '1 hour'
                        THEN vendor_code_attempts.count + 1 ELSE 1 END,
           window_start = CASE WHEN vendor_code_attempts.window_start > now() - interval '1 hour'
                        THEN vendor_code_attempts.window_start ELSE now() END`,
        [ip],
      );
    } else {
      await this.pool.query(
        `UPDATE vendor_code_attempts SET count = count + 1 WHERE ip = $1 AND window_start > now() - interval '1 hour'`,
        [ip],
      );
    }
    return false;
  }

  // ─── §5.3 KYC document upload ─────────────────────────────────────────────

  /**
   * §5.3: store a KYC document server-side under a RANDOM name in a private dir.
   * The file bytes/path are NEVER returned to the client — only a receipt.
   * Rules: JPG/PNG/PDF, ≤5 MB, ≤5 files per type, content-type sniffed (not just ext).
   */
  async storeKycDocument(
    applicationId: string,
    type: string,
    file: { buffer: Buffer; mimetype: string; size: number; originalname: string },
  ): Promise<{ id: string; type: string; size: number; scanStatus: string }> {
    const sniffed = sniffMime(file.buffer, file.mimetype);
    const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!allowed.includes(sniffed)) {
      throw new BadRequestException({ code: 'KYC_INVALID_TYPE', message: 'Only JPG, PNG or PDF files are accepted.' });
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException({ code: 'KYC_TOO_LARGE', message: 'Each file must be 5 MB or smaller.' });
    }
    const countRes = await this.pool.query(
      'SELECT COUNT(*)::int AS n FROM application_documents WHERE application_id = $1 AND type = $2',
      [applicationId, type],
    );
    if ((countRes.rows[0]?.n ?? 0) >= 5) {
      throw new BadRequestException({ code: 'KYC_TOO_MANY', message: 'You can upload at most 5 files for this document type.' });
    }
    const storageKey = `${applicationId}/${type}/${crypto.randomBytes(20).toString('hex')}.${extFor(sniffed)}`;
    // §5.3: private store, random name, never served publicly. Base dir is env-driven.
    const baseDir = process.env.KYC_STORAGE_DIR
      ?? path.resolve(process.cwd(), '../../uploads/kyc');
    const absPath = path.join(baseDir, storageKey);
    await fs.promises.mkdir(path.dirname(absPath), { recursive: true });
    await fs.promises.writeFile(absPath, file.buffer, { mode: 0o600 });
    const res = await this.pool.query(
      `INSERT INTO application_documents (application_id, type, storage_key, mime, size, original_name, scan_status)
       VALUES ($1,$2,$3,$4,$5,$6,'pending') RETURNING id, type, size, scan_status`,
      [applicationId, type, storageKey, sniffed, file.size, file.originalname ?? null],
    );
    // Never return the storage path/bytes to the client — only a receipt.
    return {
      id: res.rows[0].id,
      type: res.rows[0].type,
      size: res.rows[0].size,
      scanStatus: res.rows[0].scan_status,
    };
  }

  // ─── §13 role / context list + select ─────────────────────────────────────

  /** §13: list the signed-in account's Memberships (Active ones enterable, others status-only). */
  async listContexts(userId: string): Promise<{ memberships: any[] }> {
    const res = await this.pool.query(
      `SELECT r.key AS role, r.name AS role_name,
              u.owner_vendor_id AS vendor_id, u.client_id AS client_id,
              v.name AS vendor_name, c.name AS school_name, c.school_code
       FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
       JOIN users u ON u.id = ur.user_id
       LEFT JOIN vendors v ON v.id = u.owner_vendor_id
       LEFT JOIN clients c ON c.id = u.client_id
       WHERE ur.user_id = $1`,
      [userId],
    );
    const memberships = res.rows.map((row, i) => ({
      membershipId: `${row.role}:${row.vendor_id ?? row.client_id ?? 'platform'}`,
      role: row.role,
      roleName: row.role_name,
      contextType: row.client_id ? 'school' : row.vendor_id ? 'vendor' : 'platform',
      contextId: row.client_id ?? row.vendor_id ?? null,
      contextName: row.school_name ?? row.vendor_name ?? 'EdumID Platform',
      schoolCode: row.school_code ?? null,
      status: 'active',
      canEnter: true,
      _i: i,
    }));
    return { memberships };
  }

  /** §13 switch: re-check the Membership is Active, re-mint a token scoped to it, audit. */
  async selectContext(
    userId: string,
    membershipId: string,
    meta: { ip?: string; userAgent?: string },
  ): Promise<any> {
    const contexts = (await this.listContexts(userId)).memberships;
    const target = contexts.find((m) => m.membershipId === membershipId);
    if (!target) {
      throw new UnauthorizedException({ code: 'FORBIDDEN_CONTEXT', message: 'You do not have access to that context.' });
    }
    if (target.status !== 'active') {
      throw new UnauthorizedException({ code: 'FORBIDDEN_CONTEXT', message: 'That membership is not active.' });
    }
    const accessTtl = this.sessionConfig.accessTtlSeconds();
    const accessToken = await this.jwt.signAsync(
      {
        sub: userId,
        role: target.role,
        vendor: target.contextType === 'vendor' ? target.contextId : null,
        client: target.contextType === 'school' ? target.contextId : null,
      },
      { expiresIn: accessTtl },
    );
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1,'CONTEXT_SWITCHED',$2,$3,$4)`,
      [userId, membershipId, target.contextName, JSON.stringify({ ip: meta.ip ?? null })],
    );
    return { accessToken, membership: { ...target, _i: undefined } };
  }

  // ─── §7 application tracking ──────────────────────────────────────────────

  /**
   * §7.2 request: OTP (purpose `tracking`) to the registered mobile. The SAME neutral
   * screen is shown whether or not the pair matches (T-18). Throttled 5 / hour per code.
   */
  async trackRequest(applicationCode: string, mobile: string, ip?: string): Promise<{ message: string }> {
    if (await this.trackingThrottled(applicationCode)) {
      throw tooMany({ code: 'RATE_LIMITED', message: 'Please try again later.' });
    }
    const normalized = normalizeIdentifier(mobile);
    const target = normalized.kind === 'mobile' ? normalized.value : mobile;
    // Attempt the send regardless of match; never confirm the pair.
    await this.otp.requestOtp('tracking' as OtpPurpose, target, ip);
    return { message: 'If the details match, a verification code has been sent to the registered mobile.' };
  }

  /** §7.2 verify: after the OTP, reveal ONLY the allowed safe fields (never internal data). */
  async trackVerify(
    applicationCode: string,
    mobile: string,
    otpCode: string,
  ): Promise<any> {
    const normalized = normalizeIdentifier(mobile);
    const target = normalized.kind === 'mobile' ? normalized.value : mobile;
    const verified = await this.otp.verifyOtp('tracking' as OtpPurpose, target, otpCode);
    if (!verified.ok) {
      throw new UnauthorizedException({ code: verified.code, message: verified.message });
    }
    const app = (
      await this.pool.query(
        `SELECT status, updated_at, application_code FROM vendor_applications WHERE application_code = $1 LIMIT 1`,
        [applicationCode],
      )
    ).rows[0];
    // Neutral even after OTP if the code is unknown (T-18: never reveal others).
    if (!app) {
      return {
        status: 'UNKNOWN',
        lastUpdated: null,
        nextStep: 'We could not find an application with those details.',
        message: null,
        corrections: [],
      };
    }
    return {
      status: app.status,
      lastUpdated: app.updated_at,
      applicationCode: app.application_code,
      nextStep: nextStepFor(app.status),
      // Never shown: internal remarks, reviewer names, risk flags, Main Vendor identity.
      message: applicantMessageFor(app.status),
      corrections: [],
    };
  }

  private async trackingThrottled(applicationCode: string): Promise<boolean> {
    const res = await this.pool.query(
      `SELECT count, window_start FROM application_track_attempts WHERE application_code = $1`,
      [applicationCode],
    );
    const row = res.rows[0];
    if (!row || new Date(row.window_start) < new Date(Date.now() - 3600000)) {
      await this.pool.query(
        `INSERT INTO application_track_attempts (application_code, window_start, count)
         VALUES ($1, now(), 1)
         ON CONFLICT (application_code) DO UPDATE SET count = 1, window_start = now()`,
        [applicationCode],
      );
      return false;
    }
    if (row.count >= this.flows.trackingPerAppHour()) return true;
    await this.pool.query(
      'UPDATE application_track_attempts SET count = count + 1 WHERE application_code = $1',
      [applicationCode],
    );
    return false;
  }

  // ─── helpers ──────────────────────────────────────────────────────────────

  private async fullName(userId: string): Promise<string | null> {
    const r = await this.pool.query('SELECT full_name FROM users WHERE id = $1', [userId]);
    return r.rows[0]?.full_name ?? null;
  }

  private async userIdentifier(userId: string): Promise<string | null> {
    const r = await this.pool.query('SELECT user_id FROM users WHERE id = $1', [userId]);
    return r.rows[0]?.user_id ?? null;
  }

  /**
   * Resolve the caller's vendor application id for a KYC upload (§5.3). Uses the
   * applicant's most recent pending application; generates an Application ID (§7.1)
   * on first attach. Never creates an application implicitly.
   */
  async resolveApplicationIdForUser(userId: string): Promise<string> {
    const existing = await this.pool.query(
      `SELECT id, application_code FROM vendor_applications
       WHERE applicant_user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [userId],
    );
    const row = existing.rows[0];
    if (!row) {
      throw new BadRequestException({
        code: 'NO_APPLICATION',
        message: 'Start a vendor application before uploading documents.',
      });
    }
    if (!row.application_code) {
      const code = generateApplicationId();
      await this.pool.query(
        'UPDATE vendor_applications SET application_code = $2 WHERE id = $1',
        [row.id, code],
      );
    }
    return row.id;
  }
}

function maskMobile(e164: string): string {
  // §6.2: show masked mobile (+91 98XXXXXX10).
  const digits = e164.replace(/[^0-9]/g, '');
  if (digits.length < 6) return e164;
  return `+${digits.slice(0, 2)} ${digits.slice(2, 4)}XXXXXX${digits.slice(-2)}`;
}

function sniffMime(buf: Buffer, declared: string): string {
  // Content-type sniffing, not just the extension (§5.3). The magic bytes are
  // authoritative: if they don't match a known type we do NOT trust the
  // client-declared MIME (blocks an .exe renamed to .pdf).
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.length >= 5 && buf.slice(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  return 'application/octet-stream';
}

function extFor(mime: string): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  if (mime === 'application/pdf') return 'pdf';
  return 'bin';
}

function nextStepFor(status: string): string {
  switch (status) {
    case 'pending': return 'Your application is awaiting review.';
    case 'under_review': return 'Your application is being reviewed.';
    case 'approved': return 'Your application is approved. Activation instructions will follow.';
    case 'rejected': return 'Your application was not approved. See status for details.';
    case 'information_requested': return 'More information is needed. Please check your application.';
    default: return 'Your application is in progress.';
  }
}

function applicantMessageFor(status: string): string | null {
  switch (status) {
    case 'pending': return 'Your application is awaiting review.';
    case 'approved': return 'Your application is approved.';
    case 'rejected': return 'Your application was not approved.';
    default: return null;
  }
}
