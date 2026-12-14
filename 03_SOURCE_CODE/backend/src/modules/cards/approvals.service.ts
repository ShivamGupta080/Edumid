import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/** Valid final roles a Super Admin may assign (C2: Main Vendor or Sub Vendor).
 *  This codebase uses roles.key 'vendor_admin' for the Sub Vendor role. */
const FINAL_ROLES = ['main_vendor', 'vendor_admin'] as const;

/**
 * M2 — vendor signup approvals, PRS C2/C41 two-stage chain:
 *   Stage 1 (vendor_review): the linked Main Vendor approves or rejects.
 *   Stage 2 (role_assignment): Super Admin assigns the final role; the account
 *     activates ONLY after approval AND role assignment. No protected access
 *     before activation (MR-3). Super Admin may override at any stage.
 * All transitions audited (append-only audit_events, MR-6).
 */
@Injectable()
export class ApprovalsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** List applications. Super Admin sees all; a Main Vendor sees only the
   *  applications linked to it (C11: own scope, view-only beyond). */
  async list(user: AuthedUser) {
    const isSuper = user.role === 'super_admin';
    const params: unknown[] = [];
    let where = '';
    if (!isSuper) {
      if (user.role !== 'main_vendor') {
        throw new ForbiddenException({ code: 'SCOPE', message: 'Not authorised to list applications' });
      }
      where = 'WHERE va.linked_main_vendor_id = $1';
      params.push(user.vendor);
    }
    const res = await this.pool.query(
      `SELECT va.id, va.requested_role, va.final_role, va.status, va.stage,
              va.linked_main_vendor_id, va.vendor_reviewed_by, va.vendor_reviewed_at,
              va.reviewed_by, va.reviewed_at, va.created_at,
              u.id AS applicant_id, u.email, u.full_name, v.name AS vendor_name
       FROM vendor_applications va
       JOIN users u ON u.id = va.applicant_user_id
       LEFT JOIN vendors v ON v.id = va.linked_main_vendor_id
       ${where}
       ORDER BY va.created_at DESC
       LIMIT 200`,
      params,
    );
    return { data: res.rows };
  }

  /** Stage 1 — linked Main Vendor approves the applicant. */
  async vendorApprove(user: AuthedUser, id: string) {
    const app = await this.getApplication(id);
    this.assertLinkedVendor(user, app);
    if (app.status !== 'pending' || app.stage !== 'vendor_review') {
      throw new BadRequestException({ code: 'INVALID_STATE', message: `Cannot approve from stage ${app.stage} (${app.status})` });
    }
    await this.pool.query(
      `UPDATE vendor_applications
       SET status = 'vendor_approved', stage = 'role_assignment',
           vendor_reviewed_by = $2, vendor_reviewed_at = now(), updated_at = now()
       WHERE id = $1`,
      [id, user.sub],
    );
    await this.audit(user.sub, 'vendor_application.approve', id, { vendor_id: app.linked_main_vendor_id });
    return { data: { id, status: 'vendor_approved', stage: 'role_assignment' } };
  }

  /** Stage 1 — linked Main Vendor rejects. Applicant stays pending/inactive. */
  async vendorReject(user: AuthedUser, id: string) {
    const app = await this.getApplication(id);
    this.assertLinkedVendor(user, app);
    if (app.status !== 'pending' || app.stage !== 'vendor_review') {
      throw new BadRequestException({ code: 'INVALID_STATE', message: `Cannot reject from stage ${app.stage} (${app.status})` });
    }
    await this.pool.query(
      `UPDATE vendor_applications
       SET status = 'rejected', stage = 'completed',
           vendor_reviewed_by = $2, vendor_reviewed_at = now(), updated_at = now()
       WHERE id = $1`,
      [id, user.sub],
    );
    await this.audit(user.sub, 'vendor_application.reject', id, { vendor_id: app.linked_main_vendor_id });
    return { data: { id, status: 'rejected', stage: 'completed' } };
  }

  /** Stage 2 — Super Admin assigns the final role and activates the account.
   *  Requires the Main Vendor to have approved first (override via overrideApprove). */
  async assignRole(user: AuthedUser, id: string, finalRole: string) {
    if (!FINAL_ROLES.includes(finalRole as (typeof FINAL_ROLES)[number])) {
      throw new BadRequestException({ code: 'BAD_ROLE', message: `final_role must be one of: ${FINAL_ROLES.join(', ')}` });
    }
    const app = await this.getApplication(id);
    if (app.status === 'approved') {
      throw new BadRequestException({ code: 'ALREADY_APPROVED', message: 'Application already approved' });
    }
    if (app.status === 'rejected') {
      throw new BadRequestException({ code: 'ALREADY_REJECTED', message: 'Application already rejected' });
    }
    if (app.status !== 'vendor_approved') {
      throw new BadRequestException({ code: 'VENDOR_NOT_APPROVED', message: 'Main Vendor must approve before the final role is assigned' });
    }
    await this.pool.query(
      `UPDATE vendor_applications
       SET status = 'approved', stage = 'completed', final_role = $3,
           assigned_by = $2, assigned_at = now(), reviewed_by = $2, reviewed_at = now(), updated_at = now()
       WHERE id = $1`,
      [id, user.sub, finalRole],
    );
    await this.activateAndAssign(app.applicant_user_id, finalRole);
    await this.audit(user.sub, 'vendor_application.assign_final_role', id, { final_role: finalRole, applicant: app.applicant_user_id });
    return { data: { id, status: 'approved', final_role: finalRole } };
  }

  /** Super Admin override — approve directly and assign the requested role.
   *  Skips the Main Vendor stage (C2: "Super Admin can override"). */
  async overrideApprove(user: AuthedUser, id: string) {
    const app = await this.getApplication(id);
    if (app.status === 'approved') {
      throw new BadRequestException({ code: 'ALREADY_APPROVED', message: 'Application already approved' });
    }
    if (app.status === 'rejected') {
      throw new BadRequestException({ code: 'ALREADY_REJECTED', message: 'Application already rejected' });
    }
    await this.pool.query(
      `UPDATE vendor_applications
       SET status = 'approved', stage = 'completed', final_role = requested_role,
           assigned_by = $2, assigned_at = now(), reviewed_by = $2, reviewed_at = now(), updated_at = now()
       WHERE id = $1`,
      [id, user.sub],
    );
    await this.activateAndAssign(app.applicant_user_id, app.requested_role);
    await this.audit(user.sub, 'vendor_application.approve', id, { override: true, final_role: app.requested_role });
    return { data: { id, status: 'approved', final_role: app.requested_role } };
  }

  /** Super Admin reject (also usable as a final override to reject). */
  async reject(user: AuthedUser, id: string) {
    const app = await this.getApplication(id);
    if (app.status === 'approved') {
      throw new BadRequestException({ code: 'ALREADY_APPROVED', message: 'Application already approved' });
    }
    if (app.status === 'rejected') {
      throw new BadRequestException({ code: 'ALREADY_REJECTED', message: 'Application already rejected' });
    }
    await this.pool.query(
      `UPDATE vendor_applications
       SET status = 'rejected', stage = 'completed', reviewed_by = $2, reviewed_at = now(), updated_at = now()
       WHERE id = $1`,
      [id, user.sub],
    );
    await this.audit(user.sub, 'vendor_application.reject', id, { override: true });
    return { data: { id, status: 'rejected' } };
  }

  /** Activate the applicant and grant the assigned role (idempotent). */
  private async activateAndAssign(userId: string, roleKey: string) {
    await this.pool.query(`UPDATE users SET status = 'active', updated_at = now() WHERE id = $1`, [userId]);
    const role = await this.pool.query(`SELECT id FROM roles WHERE key = $1`, [roleKey]);
    if (role.rows.length) {
      await this.pool.query(
        `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [userId, role.rows[0].id],
      );
    }
  }

  /** Server-side authority check (C2/C41): the caller must be the linked Main
   *  Vendor of this application. Never trusts a client-supplied vendor id. */
  private assertLinkedVendor(user: AuthedUser, app: { linked_main_vendor_id: string | null }) {
    if (user.role !== 'main_vendor') {
      throw new ForbiddenException({ code: 'NOT_MAIN_VENDOR', message: 'Only the linked Main Vendor can perform this action' });
    }
    if (!app.linked_main_vendor_id) {
      throw new BadRequestException({ code: 'NO_LINKED_VENDOR', message: 'Application has no linked Main Vendor' });
    }
    if (app.linked_main_vendor_id !== user.vendor) {
      throw new ForbiddenException({ code: 'NOT_LINKED_VENDOR', message: 'Not the linked Main Vendor for this application' });
    }
  }

  private async getApplication(id: string) {
    // D-52: malformed-`:id` guard (house pattern from clients/auth/notifications).
    // `vendor_applications.id` is a uuid column, so a garbage path `:id` would
    // reach pg as 22P02 → HTTP 500. All five controller routes funnel here, so
    // this single guard covers them all. The @RequirePermission guard runs
    // before the controller method, so 403 outranks this 404 (no id-oracle).
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code: 'APPLICATION_NOT_FOUND' });
    }
    const res = await this.pool.query(
      `SELECT id, applicant_user_id, requested_role, status, stage, linked_main_vendor_id
       FROM vendor_applications WHERE id = $1`,
      [id],
    );
    if (!res.rows.length) throw new NotFoundException({ code: 'APPLICATION_NOT_FOUND' });
    return res.rows[0];
  }

  /** Append-only audit event (MR-6 / §17). */
  private async audit(actorId: string, action: string, target: string, meta: Record<string, unknown>) {
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, meta) VALUES ($1, $2, $3, $4)`,
      [actorId, action, target, JSON.stringify(meta)],
    );
  }
}
