import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';

/**
 * D-04 (owner-approved 2026-12-07): platform-scope admin aggregates for the
 * /internal-admin console Dashboard KPIs. REAL DB counts only — no invented or
 * hardcoded numbers (directive §1.7). Every query targets a table that exists
 * and a status value observed in the live schema.
 */
@Injectable()
export class AdminService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  async aggregates() {
    const r = await this.pool.query(`
      SELECT
        (SELECT count(*) FROM clients      WHERE status = 'active')::int          AS active_clients,
        (SELECT count(*) FROM students     WHERE deleted_at IS NULL)::int         AS total_students,
        (SELECT count(*) FROM vendors)::int                                       AS total_vendors,
        (SELECT count(*) FROM print_orders WHERE status <> 'closed')::int         AS orders_in_production,
        (SELECT count(*) FROM complaints   WHERE status <> 'closed')::int         AS open_tickets,
        (SELECT count(*) FROM vendor_applications WHERE status = 'pending')::int  AS pending_verifications,
        (SELECT count(*) FROM complaint_sla_state WHERE is_overdue)::int          AS sla_breaches,
        (SELECT coalesce(sum(amount), 0)::bigint FROM payments
           WHERE status = 'successful')::bigint                                   AS total_revenue
    `);
    const row = r.rows[0];
    return {
      activeClients: Number(row.active_clients),
      totalStudents: Number(row.total_students),
      totalVendors: Number(row.total_vendors),
      ordersInProduction: Number(row.orders_in_production),
      openTickets: Number(row.open_tickets),
      pendingVerifications: Number(row.pending_verifications),
      slaBreaches: Number(row.sla_breaches),
      totalRevenue: Number(row.total_revenue),
    };
  }
}
