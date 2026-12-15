import { Pool } from 'pg';
import * as argon2 from 'argon2';

/**
 * §D-021 student login provisioning (owner-approved, 13 Dec 2026).
 *
 * When a student is created (school form, vendor form, or bulk CSV/Excel import)
 * the create flow ALSO provisions a `users` login account so the student can
 * sign in. Shared across the school, data and imports modules.
 */

export interface ProvisionStudentLoginOpts {
  /** students.id — the login account reuses the roster row's id (id = students.id). */
  studentId: string;
  /** clients.id the student belongs to. */
  clientId: string;
  /** Student display name (users.full_name). */
  fullName: string;
  /** Student date of birth; DDMMYYYY derived → default password (D-021). */
  dob: string;
  /** Registered mobile (parent's phone) — also an accepted alternate password. */
  phone?: string | null;
  /** clients.owner_vendor_id (tenant/vendor scope). */
  ownerVendorId?: string | null;
  /** users.created_by — the creating admin/vendor user id. */
  createdBy?: string | null;
}

/**
 * Normalise a DOB to DDMMYYYY (the D-021 default password).
 * Accepts already-formatted `DDMMYYYY`, `DD-MM-YYYY`, `DD/MM/YYYY`, or an
 * ISO `YYYY-MM-DD` date string. Throws `INVALID_DOB` when unparseable.
 */
export function dobToPassword(dob: string): string {
  const d = (dob ?? '').trim();
  if (!d) throw new Error('INVALID_DOB');
  // Already DDMMYYYY / DD-MM-YYYY / DD/MM/YYYY (8 digits after stripping separators).
  const digits = d.replace(/[^0-9]/g, '');
  if (digits.length === 8) {
    const dd = digits.slice(0, 2);
    const mm = digits.slice(2, 4);
    const yyyy = digits.slice(4);
    if (+dd >= 1 && +dd <= 31 && +mm >= 1 && +mm <= 12 && +yyyy >= 1900 && +yyyy <= 2100) {
      return `${dd}${mm}${yyyy}`;
    }
  }
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) throw new Error('INVALID_DOB');
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear());
  return `${dd}${mm}${yyyy}`;
}

/**
 * Provision a login account for a student (idempotent): creates the `users`
 * row with id = students.id, links the `student` role, sets
 * password_hash = argon2(DDMMYYYY of DOB), marks the account active with a
 * first-login change flag in `profile`, and back-fills students.user_id.
 *
 * Phone UNIQUE conflicts (a parent's phone shared by several children) are
 * handled by retrying the insert with phone = NULL; the admission+school_code
 * lookup still identifies the right child.
 */
/** Normalise a registered mobile to E.164 (+91XXXXXXXXXX); null when not a valid 10-digit Indian mobile. */
function toE164(raw?: string | null): string | null {
  const digits = (raw ?? '').replace(/[^0-9]/g, '');
  if (digits.length !== 10 || !/^[6-9]/.test(digits)) return null;
  return `+91${digits}`;
}

export async function provisionStudentLogin(
  pool: Pool,
  opts: ProvisionStudentLoginOpts,
): Promise<string> {
  const existing = await pool.query(
    `SELECT user_id FROM students WHERE id = $1 AND deleted_at IS NULL`,
    [opts.studentId],
  );
  if (existing.rows[0]?.user_id) return existing.rows[0].user_id;

  const role = await pool.query(
    `SELECT id FROM roles WHERE key = 'student' LIMIT 1`,
  );
  if (!role.rows[0]) throw new Error('STUDENT_ROLE_MISSING');

  const passwordHash = await argon2.hash(dobToPassword(opts.dob));
  const profile = JSON.stringify({ mustChangePassword: true });

  // Pre-check the phone (E164) BEFORE the transaction: a 23505 inside the
  // transaction aborts the WHOLE tx in Postgres, so the old "retry with null"
  // path always failed with 25P02 (current transaction is aborted) and left
  // the student row orphaned with no login. Pre-checking keeps the common
  // collision case clean: drop the phone, keep the id+password login (D-021).
  const phoneE164 = toE164(opts.phone);
  let phoneToUse = phoneE164;
  if (phoneE164) {
    const used = await pool.query(`SELECT 1 FROM users WHERE phone = $1 LIMIT 1`, [phoneE164]);
    if (used.rowCount) phoneToUse = null;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const insertUser = async (phone: string | null) =>
      client.query(
        `INSERT INTO users (id, client_id, phone, password_hash, full_name, status,
                            phone_verified, owner_vendor_id, created_by, profile)
         VALUES ($1, $2, $3, $4, $5, 'active', TRUE, $6, $7, $8::jsonb)
         ON CONFLICT (id) DO NOTHING
         RETURNING id`,
        [
          opts.studentId,
          opts.clientId,
          phone,
          passwordHash,
          opts.fullName,
          opts.ownerVendorId ?? null,
          opts.createdBy ?? null,
          profile,
        ],
      );

    let inserted;
    try {
      inserted = await insertUser(phoneToUse);
    } catch (err: any) {
      // Rare race: another transaction took the phone after our pre-check.
      // ROLLBACK the aborted tx, then re-provision WITHOUT the phone.
      await client.query('ROLLBACK').catch(() => undefined);
      await client.query('BEGIN');
      inserted = await insertUser(null);
    }

    const userId = inserted.rows[0]?.id ?? opts.studentId;
    await client.query(
      `INSERT INTO user_roles (user_id, role_id)
       SELECT $1, $2
       WHERE NOT EXISTS (SELECT 1 FROM user_roles WHERE user_id = $1 AND role_id = $2)`,
      [userId, role.rows[0].id],
    );
    await client.query(
      `UPDATE students SET user_id = $1, updated_at = now() WHERE id = $2`,
      [userId, opts.studentId],
    );
    await client.query('COMMIT');
    return userId;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Auto-generate the next unique per-client admission number (`ADM-<n>`,
 * incrementing from the highest numeric suffix). Race-safe: the caller's insert
 * is guarded by `uq_students_admission_client (client_id, admission_no)`; a
 * concurrent clash just takes the next value.
 */
export async function nextAdmissionNo(pool: Pool, clientId: string): Promise<string> {
  const max = await pool.query(
    `SELECT MAX((substring(admission_no from 5))::int) AS m
     FROM students
     WHERE client_id = $1 AND deleted_at IS NULL AND admission_no ~ '^ADM-[0-9]+$'`,
    [clientId],
  );
  return `ADM-${(max.rows[0]?.m ?? 0) + 1}`;
}
