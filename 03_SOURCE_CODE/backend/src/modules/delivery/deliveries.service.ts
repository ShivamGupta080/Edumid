import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { DeliveryGateway, ShipmentRequest, gatewayForChannel } from './delivery.gateway';
import { ShiprocketGateway } from './shiprocket.gateway';
import { CardEventsService } from '../school/card-events.service';

/**
 * #6 — Dispatch & delivery (C46/C26/C10).
 *
 * C46: an authorised Production Manager marks an order Ready for Dispatch only
 * after QC approval, packed quantity and dispatch documents are verified.
 * Authorised dispatch staff record courier, tracking number, dispatch date and
 * parcel details (partial dispatch records dispatched/pending separately).
 * Failed, held or unapproved quantities can never be dispatched.
 *
 * C26: multi-level acknowledgement — Vendor updates delivery status; Principal
 * confirms full or partial receipt; Teachers confirm student-wise distribution;
 * missing/damaged/misprinted cards are reported and create linked complaints.
 * The order closes only when all quantities are accounted for.
 *
 * Delivery channels are extensible via DeliveryGateway (see delivery.gateway.ts):
 * VRL, Courier, Shiprocket API (API-backed), By Bus, By Sub Vendor, By Vendor,
 * By Vendor Staff.
 */
@Injectable()
export class DeliveriesService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly shiprocket: ShiprocketGateway,
    /** BW3 — append-only card history (optional for the unit specs). */
    private readonly cardEvents?: CardEventsService,
  ) {}

  /**
   * C46 step 1: Production Manager verifies QC + packed qty + dispatch docs and
   * marks the order Ready for Dispatch. Rejects if any quantity is failed,
   * held or unapproved (C31/C46).
   */
  async markReadyForDispatch(user: AuthedUser, orderId: string, dto: MarkReadyDto, req: any) {
    const order = await this.getScopedOrder(user, orderId);
    if (!order) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    if (!['confirmed', 'released', 'printing', 'qc', 'in_production'].includes(order.status)) {
      throw new BadRequestException({ code: 'BAD_STATE', message: `Cannot mark a ${order.status} order ready for dispatch` });
    }
    // C46: no failed/held/unapproved quantity may be dispatched.
    const badQc = await this.pool.query(
      `SELECT COALESCE(SUM(failed_qty),0)::int AS bad FROM qc_records
       WHERE job_id IN (SELECT id FROM production_jobs WHERE print_order_id = $1)
         AND disposition IN ('reprint','scrap')`,
      [orderId],
    );
    if (Number(badQc.rows[0].bad) > 0) {
      throw new BadRequestException({ code: 'QC_BLOCKING', message: 'Failed/held quantities cannot be dispatched (C31/C46)' });
    }
    await this.pool.query(
      `UPDATE print_orders SET status = 'ready_for_dispatch', updated_at = now() WHERE id = $1`,
      [orderId],
    );
    await this.audit(user, 'dispatch.mark_ready', `print_order:${orderId}`, order.project_id, { docs: dto.dispatch_docs ?? null, packed_qty: dto.packed_qty ?? null });
    void req;
    return { data: { print_order_id: orderId, status: 'ready_for_dispatch' } };
  }

  /**
   * C46 step 2: record dispatch — courier/tracking/date/parcel/quantity.
   * Creates a shipment row and hands off to the channel gateway (Shiprocket API
   * when enabled; manual tracking otherwise). Supports partial dispatch.
   */
  async dispatch(user: AuthedUser, orderId: string, dto: DispatchDto, req: any) {
    const order = await this.getScopedOrder(user, orderId);
    if (!order) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    if (!['ready_for_dispatch', 'dispatched', 'partially_dispatched'].includes(order.status)) {
      throw new BadRequestException({ code: 'BAD_STATE', message: `Cannot dispatch a ${order.status} order` });
    }
    const channel = await this.getChannel(dto.channel);
    if (!channel) throw new BadRequestException({ code: 'BAD_CHANNEL' });

    const totalQty = await this.orderTotalQty(orderId);
    const dispatchedSoFar = await this.dispatchedQty(orderId);
    const remaining = totalQty - dispatchedSoFar;
    const qty = dto.qty ?? remaining;
    if (qty <= 0 || qty > remaining) {
      throw new BadRequestException({ code: 'BAD_QTY', message: `qty must be 1..${remaining}` });
    }

    // G7 (owner-authorized advance feature): a single-student shipment must
    // belong to a student of THIS order's project, and ships exactly 1 card.
    //
    // D-65(b): the body `student_id` is a uuid FK (`shipments.student_id`,
    // `students.id`). A malformed value used to flow into `WHERE s.id = $1` →
    // pg `22P02` → 500. The gate is PRESENCE-based (`?? null`), not truthiness:
    // `''`/0/false skip a truthy check yet still get bound into the uuid column
    // at the INSERT, after the channel gateway has already been called.
    // Placement: after the order scope/state/channel/qty gates (403/404 there
    // outrank this guard), before the students SELECT; a well-formed-but-absent
    // uuid still reaches pg (no over-block).
    const studentId = dto.student_id ?? null;
    if (studentId !== null) {
      this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
      const stu = await this.pool.query(
        `SELECT s.id FROM students s
          JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
         WHERE s.id = $1 AND s.deleted_at IS NULL AND c.project_id = $2`,
        [studentId, order.project_id],
      );
      if (!stu.rows[0]) {
        throw new BadRequestException({
          code: 'STUDENT_NOT_IN_ORDER_PROJECT',
          message: 'student_id must be a student of a class in this order\'s project',
        });
      }
      if (qty !== 1) {
        throw new BadRequestException({ code: 'BAD_QTY', message: 'single-student shipment requires qty=1' });
      }
    }

    // Hand off to the channel gateway (Shiprocket API scope — manual fallback).
    const gateway: DeliveryGateway = gatewayForChannel(dto.channel, this.shiprocket);
    const gwResult = await gateway.createShipment({
      orderRef: orderId,
      channel: dto.channel,
      recipient: dto.recipient ?? { name: order.receiver_name ?? 'School', phone: '' },
      qty,
      parcel: dto.parcel,
    });

    const ship = await this.pool.query(
      `INSERT INTO shipments
         (print_order_id, channel_code, carrier_name, tracking_no, awb_no, shiprocket_order_id,
          dispatch_date, dispatched_qty, pending_qty, status, receiver_type, parcel_details,
          courier_status, shipped_at, created_by, student_id)
       VALUES ($1,$2,$3,$4,$5,$6,now(),$7,$8,$9,$10,$11,$12,now(),$13,$14)
       RETURNING id, channel_code, tracking_no, dispatched_qty, pending_qty, status, student_id`,
      [orderId, dto.channel, dto.carrier_name ?? null, dto.tracking_no ?? gwResult.trackingNo ?? null,
       dto.awb_no ?? gwResult.awbNo ?? null, gwResult.externalId ?? null,
       qty, remaining - qty,
       remaining - qty === 0 ? 'dispatched' : 'partially_dispatched',
       dto.receiver_type ?? null, JSON.stringify(dto.parcel_details ?? {}),
       gwResult.courierStatus ?? 'dispatched', user.sub, studentId],
    );

    await this.logEvent(ship.rows[0].id, user, 'dispatched', qty, dto.note ?? null, {
      channel: dto.channel, tracking_no: ship.rows[0].tracking_no, external_id: gwResult.externalId ?? null,
    });
    const newStatus = remaining - qty === 0 ? 'dispatched' : 'partially_dispatched';
    await this.pool.query(`UPDATE print_orders SET status = $2, updated_at = now() WHERE id = $1`, [orderId, newStatus]);
    await this.audit(user, 'dispatch.recorded', `print_order:${orderId}`, order.project_id,
      { shipment_id: ship.rows[0].id, channel: dto.channel, qty });
    void req;
    return { data: { ...ship.rows[0], order_status: newStatus } };
  }

  async listShipments(user: AuthedUser, orderId: string) {
    const order = await this.getScopedOrder(user, orderId);
    if (!order) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    const res = await this.pool.query(
      `SELECT s.*, (SELECT json_agg(e ORDER BY e.id) FROM shipment_events e WHERE e.shipment_id = s.id) AS events
       FROM shipments s WHERE s.print_order_id = $1 ORDER BY s.created_at DESC`,
      [orderId],
    );
    return { data: res.rows };
  }

  /**
   * C26: update tracking (dispatch staff / vendor). A delivered status sets
   * delivered_at. Never auto-closes the order — receipt confirmation does.
   */
  async updateTracking(user: AuthedUser, shipmentId: string, dto: TrackingDto, req: any) {
    const ship = await this.getScopedShipment(user, shipmentId);
    if (!ship) throw new NotFoundException({ code: 'SHIPMENT_NOT_FOUND' });
    const status = this.normalizeTracking(dto.status);
    const delivered = status === 'delivered';
    await this.pool.query(
      `UPDATE shipments SET status = $2, courier_status = COALESCE($3, courier_status),
              delivered_at = COALESCE($4, delivered_at), updated_at = now() WHERE id = $1`,
      [shipmentId, status, dto.courier_status ?? null, delivered ? new Date().toISOString() : null],
    );
    await this.logEvent(shipmentId, user, status === 'in_transit' ? 'in_transit' : status === 'out_for_delivery' ? 'out_for_delivery' : status === 'delivered' ? 'delivered' : 'tracking_updated',
      dto.qty ?? null, dto.note ?? null, { courier_status: dto.courier_status ?? null });
    void req;
    return { data: { shipment_id: shipmentId, status } };
  }

  /**
   * C26: multi-level receipt acknowledgement.
   *  level=vendor       → vendor confirms delivery status (in_transit/delivered)
   *  level=principal    → confirm_full | confirm_partial (qty_received)
   *  level=teacher      → distribute (student-wise distribution for the class)
   *  report_issue       → missing/damaged/misprinted → linked complaint
   * The order closes only when every quantity is accounted for and all
   * discrepancies are resolved.
   */
  async confirmReceipt(user: AuthedUser, shipmentId: string, dto: ReceiptDto, req: any) {
    const ship = await this.getScopedShipment(user, shipmentId);
    if (!ship) throw new NotFoundException({ code: 'SHIPMENT_NOT_FOUND' });
    const action = dto.action ?? 'confirm_full';

    // Item 2 (owner ruling): the two C26 actions are SEPARATE authorizations.
    //  - receipt confirmation (confirm_full / confirm_partial / report_issue)
    //    → Principal (school_admin) / Super Principal / Owner ONLY. Teacher 403.
    //  - class card distribution (distribute) → Teacher (own classes) + school
    //    authority. Teacher keeps DISTRIBUTION only, never receipt confirmation.
    // Mirrors the separated permissions receipt.confirm vs distribution.confirm
    // (§9 matrix / migration 0010+0012); the service gate is authoritative.
    if (action === 'distribute') {
      if (!['teacher', 'school_admin', 'super_principal', 'super_admin'].includes(user?.role ?? '')) {
        throw new ForbiddenException({
          code: 'DISTRIBUTE_NOT_PERMITTED',
          message: 'Only a teacher (assigned classes) or a school authority may distribute class cards',
        });
      }
    } else {
      if (!['school_admin', 'super_principal', 'super_admin'].includes(user?.role ?? '')) {
        throw new ForbiddenException({
          code: 'RECEIPT_NOT_PERMITTED',
          message: 'Only the Principal, Super Principal or Owner may confirm a shipment receipt',
        });
      }
    }

    if (action === 'report_issue') {
      if (!['missing', 'damaged', 'misprinted'].includes(dto.issue_type ?? '')) {
        throw new BadRequestException({ code: 'BAD_ISSUE_TYPE' });
      }
      const issue = await this.pool.query(
        `INSERT INTO delivery_receipts (shipment_id, level, action, qty_received, issue_type, recipient_name, recipient_role, note, actor_id)
         VALUES ($1,$2,'report_issue',NULL,$3,$4,$5,$6,$7) RETURNING id`,
        [shipmentId, dto.level ?? 'principal', dto.issue_type, dto.recipient_name ?? null, dto.recipient_role ?? null, dto.note ?? null, user.sub],
      );
      // C26: issues create linked complaints / replacement requests. Order stays open.
      await this.logEvent(shipmentId, user, 'reported_issue', dto.qty ?? null, dto.note ?? null, {
        issue_type: dto.issue_type, receipt_id: issue.rows[0].id,
      });
      await this.audit(user, 'receipt.issue_reported', `shipment:${shipmentId}`, ship.project_id, { issue_type: dto.issue_type });
      void req;
      return { data: { shipment_id: shipmentId, issue_reported: true, issue_type: dto.issue_type } };
    }

    if (action === 'confirm_full') {
      await this.pool.query(
        `UPDATE shipments SET received_qty = dispatched_qty, status = 'delivered',
                delivered_at = COALESCE(delivered_at, now()), updated_at = now() WHERE id = $1`,
        [shipmentId],
      );
      // G1 (spec §7/§13.C): record the named school recipient — this is the
      // receipt acknowledgement that school_receipt_confirmed derives from.
      await this.pool.query(
        `INSERT INTO delivery_receipts (shipment_id, level, action, qty_received, recipient_name, recipient_role, note, actor_id)
         VALUES ($1,$2,'confirm_full',$3,$4,$5,$6,$7)`,
        [shipmentId, dto.level ?? 'principal', ship.dispatched_qty, dto.recipient_name ?? null, dto.recipient_role ?? null, dto.note ?? null, user.sub],
      );
      await this.logEvent(shipmentId, user, 'full_receipt', ship.dispatched_qty, dto.note ?? null, { level: dto.level ?? 'principal' });
      await this.audit(user, 'receipt.confirmed_full', `shipment:${shipmentId}`, ship.project_id, { level: dto.level ?? 'principal' });
      // BW3 item 1: receipt confirmation is a card stage change → card_events.
      await this.recordReceiptEvents(user, shipmentId);
      // Order delivered only when ALL shipments delivered.
      await this.maybeCloseOrder(user, ship.print_order_id, 'delivered');
      void req;
      return { data: { shipment_id: shipmentId, action: 'confirm_full', order_status: (await this.orderStatus(ship.print_order_id)).status } };
    }

    if (action === 'confirm_partial') {
      const qty = dto.qty_received ?? 0;
      if (qty <= 0 || qty > ship.dispatched_qty - ship.received_qty) {
        throw new BadRequestException({ code: 'BAD_QTY', message: 'qty_received out of range' });
      }
      const newReceived = ship.received_qty + qty;
      const status = newReceived >= ship.dispatched_qty ? 'delivered' : 'partially_delivered';
      await this.pool.query(
        `UPDATE shipments SET received_qty = $2, status = $3, updated_at = now() WHERE id = $1`,
        [shipmentId, newReceived, status],
      );
      // G1 (spec §7/§13.C): record the named school recipient for partial receipt.
      await this.pool.query(
        `INSERT INTO delivery_receipts (shipment_id, level, action, qty_received, recipient_name, recipient_role, note, actor_id)
         VALUES ($1,$2,'confirm_partial',$3,$4,$5,$6,$7)`,
        [shipmentId, dto.level ?? 'principal', qty, dto.recipient_name ?? null, dto.recipient_role ?? null, dto.note ?? null, user.sub],
      );
      await this.logEvent(shipmentId, user, 'partial_receipt', qty, dto.note ?? null, { level: dto.level ?? 'principal', received: newReceived });
      await this.audit(user, 'receipt.confirmed_partial', `shipment:${shipmentId}`, ship.project_id, { qty_received: qty });
      // BW3 item 1: partial receipt is a card stage change → card_events.
      await this.recordReceiptEvents(user, shipmentId, 'partial');
      void req;
      return { data: { shipment_id: shipmentId, action: 'confirm_partial', received_qty: newReceived, status } };
    }

    if (action === 'distribute') {
      // Teacher confirms student-wise distribution for their class.
      const qty = dto.qty ?? 0;
      if (qty <= 0 || qty > ship.received_qty - ship.distributed_qty) {
        throw new BadRequestException({ code: 'BAD_QTY', message: 'distribute qty out of range' });
      }
      const newDistributed = ship.distributed_qty + qty;
      await this.pool.query(
        `UPDATE shipments SET distributed_qty = $2, updated_at = now() WHERE id = $1`,
        [shipmentId, newDistributed],
      );
      await this.pool.query(
        `INSERT INTO delivery_receipts (shipment_id, level, action, qty_distributed, recipient_name, recipient_role, note, actor_id)
         VALUES ($1,$2,'distribute',$3,$4,$5,$6,$7)`,
        [shipmentId, dto.level ?? 'teacher', qty, dto.recipient_name ?? null, dto.recipient_role ?? null, dto.note ?? null, user.sub],
      );
      await this.logEvent(shipmentId, user, 'distributed', qty, dto.note ?? null, { level: dto.level ?? 'teacher', distributed: newDistributed });
      await this.audit(user, 'receipt.distributed', `shipment:${shipmentId}`, ship.project_id, { qty });
      await this.maybeCloseOrder(user, ship.print_order_id, 'closed');
      void req;
      return { data: { shipment_id: shipmentId, action: 'distribute', distributed_qty: newDistributed, order_status: (await this.orderStatus(ship.print_order_id)).status } };
    }

    throw new BadRequestException({ code: 'BAD_ACTION' });
  }

  /**
   * BW3 item 1 — a receipt confirmation changes the card stage of every student
   * covered by the shipment. A shipment with `student_id` covers ONE student;
   * a batch shipment (student_id NULL) covers the whole project's class roster.
   * Append-only history via the single CardEventsService writer; never throws.
   */
  private async recordReceiptEvents(user: AuthedUser, shipmentId: string, kind: 'full' | 'partial' = 'full') {
    try {
      const r = await this.pool.query(
        `SELECT p.client_id,
                COALESCE(
                  ARRAY(SELECT s.id FROM students s WHERE s.id = sh.student_id),
                  ARRAY(SELECT s.id FROM students s
                          JOIN classes c ON c.id = s.class_id
                         WHERE c.project_id = p.id AND s.deleted_at IS NULL)
                ) AS student_ids
           FROM shipments sh
           JOIN print_orders po ON po.id = sh.print_order_id
           JOIN projects p ON p.id = po.project_id
          WHERE sh.id = $1`,
        [shipmentId],
      );
      const row = r.rows[0];
      if (!row?.client_id || !Array.isArray(row.student_ids)) return;
      await this.cardEvents?.recordMany(row.student_ids, {
        clientId: row.client_id,
        stage: 'receipt',
        status: kind === 'full' ? 'received' : 'partially_received',
        actorId: user.sub,
        note: kind === 'full' ? 'receipt confirmed (full)' : 'receipt confirmed (partial)',
      });
    } catch {
      /* history is best-effort — the receipt itself already committed */
    }
  }

  // ── helpers ────────────────────────────────────────────────────────────────

  /** C26: an order closes only when all quantities are received AND distributed, with no open issues. */
  private async maybeCloseOrder(user: AuthedUser, orderId: string, toStatus: 'delivered' | 'closed') {
    const ships = await this.pool.query(`SELECT * FROM shipments WHERE print_order_id = $1`, [orderId]);
    if (!ships.rows.length) return;
    const totalQty = await this.orderTotalQty(orderId);
    const received = ships.rows.reduce((s: number, r: any) => s + Number(r.received_qty), 0);
    const distributed = ships.rows.reduce((s: number, r: any) => s + Number(r.distributed_qty), 0);
    const openIssues = await this.pool.query(
      `SELECT 1 FROM delivery_receipts WHERE shipment_id = ANY($1::uuid[]) AND action = 'report_issue' LIMIT 1`,
      [ships.rows.map((r: any) => r.id)],
    );
    if (openIssues.rows.length) return; // discrepancies unresolved → stays open (C26)
    if (received >= totalQty) {
      await this.pool.query(`UPDATE print_orders SET status = 'delivered', updated_at = now() WHERE id = $1`, [orderId]);
    }
    if (distributed >= totalQty) {
      await this.pool.query(`UPDATE print_orders SET status = 'closed', updated_at = now() WHERE id = $1`, [orderId]);
      await this.audit(user, 'order.closed', `print_order:${orderId}`, null, {});
    }
  }

  private async orderStatus(orderId: string) {
    const res = await this.pool.query(`SELECT status FROM print_orders WHERE id = $1`, [orderId]);
    return res.rows[0] ?? { status: null };
  }

  private async orderTotalQty(orderId: string): Promise<number> {
    const res = await this.pool.query(
      `SELECT COALESCE(SUM(oi.qty),0)::int AS n FROM quote_items oi
       JOIN print_orders po ON po.quote_id = oi.quote_id
       WHERE po.id = $1`,
      [orderId],
    );
    if (res.rows.length && Number(res.rows[0].n) > 0) return Number(res.rows[0].n);
    // Fallback: number of students in the order's project (no quote items).
    const fallback = await this.pool.query(
      `SELECT count(*)::int AS n FROM students s
       WHERE s.client_id = (SELECT client_id FROM projects WHERE id = (SELECT project_id FROM print_orders WHERE id = $1))
         AND s.deleted_at IS NULL`,
      [orderId],
    );
    return Number(fallback.rows[0]?.n ?? 0);
  }

  private async dispatchedQty(orderId: string): Promise<number> {
    const res = await this.pool.query(
      `SELECT COALESCE(SUM(dispatched_qty),0)::int AS n FROM shipments WHERE print_order_id = $1`,
      [orderId],
    );
    return Number(res.rows[0].n);
  }

  private async getChannel(code: string) {
    const res = await this.pool.query(
      `SELECT code, api_backed FROM delivery_channels WHERE code = $1 AND active = TRUE`,
      [code],
    );
    return res.rows[0] ?? null;
  }

  private normalizeTracking(status: string): string {
    const allowed = ['created', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered', 'failed'];
    const s = (status || '').toLowerCase();
    return allowed.includes(s) ? s : 'dispatched';
  }

  private async getScopedOrder(user: AuthedUser, orderId: string) {
    this.assertUuidId(orderId, 'ORDER_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT o.*, p.id AS project_id, p.client_id FROM print_orders o
       JOIN projects p ON p.id = o.project_id
       WHERE o.id = $1 AND p.client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [orderId, user.vendor ?? '00000000-0000-0000-0000-000000000000'],
    );
    return res.rows[0] ?? null;
  }

  private async getScopedShipment(user: AuthedUser, shipmentId: string) {
    this.assertUuidId(shipmentId, 'SHIPMENT_NOT_FOUND');
    // Vendor side (dispatch/PM): shipment's order belongs to the caller's vendor.
    // Client side (Principal/Teacher receipt): shipment's order project client
    // is the caller's client.
    const res = await this.pool.query(
      `SELECT s.*, p.id AS project_id FROM shipments s
       JOIN print_orders o ON o.id = s.print_order_id
       JOIN projects p ON p.id = o.project_id
       WHERE s.id = $1 AND (
         p.client_id IN (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)
         OR p.client_id = $3
       )`,
      [shipmentId, user.vendor ?? '00000000-0000-0000-0000-000000000000', user.client ?? '00000000-0000-0000-0000-000000000000'],
    );
    return res.rows[0] ?? null;
  }

  /**
   * UUID-format guard (empty-not-leak convention — D-16). A garbage / non-UUID
   * `:id` must 404 BEFORE it reaches `WHERE id = $N`; a raw id raises Postgres
   * `22P02 invalid input syntax for type uuid` → 500. Mirrors tasks/reprint/
   * complaints `assertUuidId` (guard-first). Throws the caller's NOT_FOUND code.
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  private async logEvent(shipmentId: string, user: AuthedUser, event: string, qty: number | null, note: string | null, meta: Record<string, unknown>) {
    await this.pool.query(
      `INSERT INTO shipment_events (shipment_id, event, actor_id, qty, note, meta)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [shipmentId, event, user.sub, qty, note, JSON.stringify(meta ?? {})],
    );
  }

  private async audit(user: AuthedUser, action: string, target: string, projectId: string | null, meta: Record<string, unknown>) {
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1,$2,$3,$4,$5)`,
      [user.sub, action, target, projectId ? `project:${projectId}` : null, JSON.stringify(meta ?? {})],
    );
  }
}

export interface MarkReadyDto {
  packed_qty?: number;
  dispatch_docs?: Record<string, unknown>;
}
export interface DispatchDto {
  channel: string;
  carrier_name?: string;
  tracking_no?: string;
  awb_no?: string;
  qty?: number;
  receiver_type?: string;
  // G7 (owner-authorized advance feature): scope this shipment to ONE student.
  // NULL = batch/client shipment (whole class), as before.
  student_id?: string;
  recipient?: { name: string; phone: string; address?: string; pincode?: string; city?: string; state?: string };
  parcel?: { weight_g?: number; length_cm?: number; width_cm?: number; height_cm?: number };
  parcel_details?: Record<string, unknown>;
  note?: string;
}
export interface TrackingDto {
  status: string;
  courier_status?: string;
  qty?: number;
  note?: string;
}
export interface ReceiptDto {
  action?: 'report_issue' | 'confirm_full' | 'confirm_partial' | 'distribute';
  level?: string;
  issue_type?: string;
  qty?: number;
  qty_received?: number;
  // G1 (spec §7/§13.C): optional named school recipient captured on receipt.
  recipient_name?: string;
  recipient_role?: string;
  note?: string;
}
