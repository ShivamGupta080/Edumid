import { ForbiddenException, Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Client-scoped commerce reads for SCHOOL roles (Principal). The caller's OWN
 * school (verified token client claim) — orders/quotes/shipments/forms. The
 * underlying tables exist; these fill the M3 commerce screens' list endpoints
 * (Orders, Quotes/Requests, Delivery, Formset). Invoices/Reprints/Catalog/
 * Notifications are already served by their own modules.
 */
/**
 * D-78: `@RequireScope('client')` alone admitted EVERY client-scoped role to the
 * school's commercial surface. The allow-lists come from the CALLER MATRIX, not
 * from a neighbouring module's set: the Principal/Owner apps read all of it, and
 * `school_coordinator`'s track-only screens read orders + deliveries (never the
 * quotes/pricing and never the form definitions, which the Principal owns).
 */
const COMMERCE_PRINCIPAL_ROLES = new Set(['school_admin', 'super_principal', 'admin', 'super_admin']);
const COMMERCE_READ_ROLES = new Set(['school_admin', 'super_principal', 'admin', 'super_admin', 'school_coordinator']);

@Injectable()
export class CommerceService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /**
   * Role gate for every commerce operation. Placed BEFORE `resolveClient()` so an
   * unauthorised caller is denied by ROLE, never by an id/scope answer.
   */
  private assertCommerceRole(user: AuthedUser, allowed: Set<string>, action: string): void {
    if (user && allowed.has(user.role)) return;
    throw new ForbiddenException({
      code: 'NOT_AUTHORISED',
      message: `Only a school authority may ${action}`,
    });
  }

  private async resolveClient(user: AuthedUser): Promise<string | null> {
    if (!user?.client) return null;
    const r = await this.pool.query(
      `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`,
      [user.client],
    );
    return r.rows[0]?.id ?? null;
  }

  /** GET /client/orders — print_orders of the caller's own school. */
  async orders(user: AuthedUser) {
    this.assertCommerceRole(user, COMMERCE_READ_ROLES, 'read the school orders');
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT po.id, po.order_no, po.version, po.status, po.confirmed_at,
              po.released_at, po.created_at, p.name AS project_name,
              p.product_kind
         FROM print_orders po
         JOIN projects p ON p.id = po.project_id
        WHERE p.client_id = $1
        ORDER BY po.created_at DESC`,
      [clientId],
    );
    return {
      data: r.rows.map((o) => ({
        id: o.id,
        orderNo: o.order_no,
        version: o.version,
        status: o.status,
        projectName: o.project_name,
        productKind: o.product_kind,
        confirmedAt: o.confirmed_at,
        releasedAt: o.released_at,
        createdAt: o.created_at,
      })),
    };
  }

  /** GET /client/quotes — quotes of the caller's own school. */
  async quotes(user: AuthedUser) {
    // Pricing — only the Principal/Owner apps consume quotes (D-78 caller matrix).
    this.assertCommerceRole(user, COMMERCE_PRINCIPAL_ROLES, 'read the school quotes');
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT q.id, q.version, q.status, q.total_amount, q.currency,
              q.accepted_at, q.created_at, p.name AS project_name,
              p.product_kind
         FROM quotes q
         JOIN projects p ON p.id = q.project_id
        WHERE p.client_id = $1
        ORDER BY q.created_at DESC`,
      [clientId],
    );
    return {
      data: r.rows.map((q) => ({
        id: q.id,
        version: q.version,
        status: q.status,
        totalAmount: q.total_amount,
        currency: q.currency,
        projectName: q.project_name,
        productKind: q.product_kind,
        acceptedAt: q.accepted_at,
        createdAt: q.created_at,
      })),
    };
  }

  /** GET /client/shipments — deliveries of the caller's own school. */
  async shipments(user: AuthedUser) {
    this.assertCommerceRole(user, COMMERCE_READ_ROLES, 'read the school deliveries');
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT s.id, s.channel_code, s.carrier_name, s.tracking_no, s.status,
              s.dispatched_qty, s.received_qty, s.distributed_qty, s.student_id,
              s.dispatch_date, s.delivered_at,
              s.created_at, po.order_no, po.project_id, p.name AS project_name
         FROM shipments s
         JOIN print_orders po ON po.id = s.print_order_id
         JOIN projects p ON p.id = po.project_id
        WHERE p.client_id = $1
        ORDER BY s.created_at DESC`,
      [clientId],
    );
    return {
      data: r.rows.map((s) => ({
        id: s.id,
        orderNo: s.order_no,
        projectId: s.project_id,
        projectName: s.project_name,
        studentId: s.student_id ?? null,
        channelCode: s.channel_code,
        carrierName: s.carrier_name,
        trackingNo: s.tracking_no,
        status: s.status,
        dispatchedQty: s.dispatched_qty,
        receivedQty: s.received_qty,
        distributedQty: s.distributed_qty,
        dispatchDate: s.dispatch_date,
        deliveredAt: s.delivered_at,
        createdAt: s.created_at,
      })),
    };
  }

  /** GET /forms — form definitions of the caller's own school. */
  async forms(user: AuthedUser) {
    this.assertCommerceRole(user, COMMERCE_PRINCIPAL_ROLES, 'read the school form definitions');
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT id, settings, updated_at
         FROM form_settings
        WHERE client_id = $1
        ORDER BY updated_at DESC`,
      [clientId],
    );
    return {
      data: r.rows.map((f) => ({
        id: f.id,
        settings: f.settings,
        updatedAt: f.updated_at,
      })),
    };
  }

  /**
   * POST /forms — upsert the caller's OWN school form settings (PRS 14.3).
   * The Principal owns the ID-card form definitions; saving is a one-row
   * per-client upsert into form_settings (unique client_id).
   */
  async saveForms(user: AuthedUser, settings: unknown) {
    // D-78: a WRITE to school-wide form definitions — Principal-owned.
    this.assertCommerceRole(user, COMMERCE_PRINCIPAL_ROLES, 'change the school form definitions');
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
      throw new BadRequestException({ code: 'INVALID_SETTINGS' });
    }
    const r = await this.pool.query(
      `INSERT INTO form_settings (client_id, settings, updated_at)
       VALUES ($1, $2, now())
       ON CONFLICT (client_id) DO UPDATE
         SET settings = EXCLUDED.settings, updated_at = now()
       RETURNING id, settings, updated_at`,
      [clientId, JSON.stringify(settings)],
    );
    const f = r.rows[0];
    return {
      data: { id: f.id, settings: f.settings, updatedAt: f.updated_at },
    };
  }
}
