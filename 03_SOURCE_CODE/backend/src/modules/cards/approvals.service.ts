import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * M2 — vendor signup approvals (closes the "pending forever" gap).
 * super_admin (platform scope) lists vendor_applications, then approves
 * (activates the applicant + assigns the requested role) or rejects.
 */
@Injectable()
export class ApprovalsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** List vendor applications with applicant email/name and status. */
  async list(_user: AuthedUser) {
    const res = await this.pool.query(
      `SELECT va.id, va.requested_role, va.final_role, va.status, va.reviewed_at, va.created_at,
              u.id AS applicant_id, u.email, u.full_name
       FROM vendor_applications va
       JOIN users u ON u.id = va.applicant_user_id
       ORDER BY va.created_at DESC
       LIMIT 200`,
    );
    return { data: res.rows };
  }

  /** Approve: status -> approved, applicant activated, requested role assigned. */
  async approve(user: AuthedUser, id: string) {
    const app = await this.getApplication(id);
    if (app.status === 'approved') {
      throw new BadRequestException({ code: 'ALREADY_APPROVED', message: 'Application already approved' });
    }
    if (app.status === 'rejected') {
      throw new BadRequestException({ code: 'ALREADY_REJECTED', message: 'Application already rejected' });
    }
    await this.pool.query(
      `UPDATE vendor_applications
       SET status = 'approved', final_role = requested_role, reviewed_by = $2,
           reviewed_at = now(), updated_at = now()
       WHERE id = $1`,
      [id, user.sub],
    );
    // Activate the applicant account so login is possible.
    await this.pool.query(`UPDATE users SET status = 'active', updated_at = now() WHERE id = $1`, [
      app.applicant_user_id,
    ]);
    // Assign the requested role if it is not already present.
    const role = await this.pool.query(`SELECT id FROM roles WHERE key = $1`, [app.requested_role]);
    if (role.rows.length) {
      await this.pool.query(
        `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [app.applicant_user_id, role.rows[0].id],
      );
    }
    return { data: { id, status: 'approved' } };
  }

  /** Reject: status -> rejected (applicant stays pending/inactive). */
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
       SET status = 'rejected', reviewed_by = $2, reviewed_at = now(), updated_at = now()
       WHERE id = $1`,
      [id, user.sub],
    );
    return { data: { id, status: 'rejected' } };
  }

  private async getApplication(id: string) {
    const res = await this.pool.query(
      `SELECT id, applicant_user_id, requested_role, status FROM vendor_applications WHERE id = $1`,
      [id],
    );
    if (!res.rows.length) throw new NotFoundException({ code: 'APPLICATION_NOT_FOUND' });
    return res.rows[0];
  }
}
