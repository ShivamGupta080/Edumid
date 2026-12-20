import { Pool } from 'pg';

/**
 * PRS §13.4 login matrix: Main Vendor / Sub Vendor / vendor admin / vendor
 * staff authenticate with **password + vendor code**, so an e2e seed that logs
 * such an account in MUST send the code (the backend now refuses a vendor-role
 * login without it).
 *
 * Resolves the account's OWN vendor code from the DB — the fixtures already
 * created the vendor + user rows, so this keeps each seed helper unchanged
 * apart from the login body. Returns `undefined` for a non-vendor account: the
 * field is then dropped by JSON.stringify and the backend ignores it (a code is
 * never a credential for a school/platform account).
 */
export async function vendorCodeFor(pool: Pool, emailOrIdentifier: string): Promise<string | undefined> {
  const r = await pool.query(
    `SELECT v.vendor_code
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       JOIN vendors v ON v.id = u.owner_vendor_id AND v.deleted_at IS NULL
      WHERE (u.email = $1 OR u.phone = $1)
        AND r.key = ANY($2::text[])
      LIMIT 1`,
    [emailOrIdentifier, ['main_vendor', 'sub_vendor', 'vendor_admin', 'vendor_staff']],
  );
  return r.rows[0]?.vendor_code ?? undefined;
}
