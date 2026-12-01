import { Injectable, Logger } from '@nestjs/common';
import { DeliveryGateway, ShipmentCreateResult, ShipmentRequest, TrackingResult } from './delivery.gateway';

/**
 * Shiprocket API gateway (C46 API scope — user asked to KEEP SCOPE for API).
 *
 * Real integration lives behind SHIPROCKET_ENABLED=true. When disabled the
 * gateway is a no-op stub that returns an empty result and the shipment is
 * recorded as a manual dispatch (carrier/tracking captured by dispatch staff),
 * so the SHIPROCKET channel works end-to-end even without credentials.
 *
 * When enabled it calls Shiprocket's v1 endpoints (create order, track
 * shipment) with the configured credentials. Endpoints are documented by
 * Shiprocket; credentials come from env, never from the client.
 */
@Injectable()
export class ShiprocketGateway implements DeliveryGateway {
  readonly channel = 'SHIPROCKET';
  private readonly logger = new Logger(ShiprocketGateway.name);
  private readonly baseUrl = process.env.SHIPROCKET_BASE_URL || 'https://apiv2.shiprocket.in/v1/external';
  private readonly enabled = process.env.SHIPROCKET_ENABLED === 'true';
  private token: string | null = null;

  async createShipment(req: ShipmentRequest): Promise<ShipmentCreateResult> {
    if (!this.enabled) return {}; // scope kept: manual fallback until configured
    try {
      const token = await this.auth();
      const res = await fetch(`${this.baseUrl}/orders/create/adhoc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          order_id: req.orderRef,
          order_date: new Date().toISOString().slice(0, 10),
          pickup_location: 'EdumID Print Center',
          billing_customer_name: req.recipient.name,
          billing_customer_phone: req.recipient.phone,
          billing_address: req.recipient.address ?? '',
          billing_pincode: req.recipient.pincode ?? '',
          billing_city: req.recipient.city ?? '',
          billing_state: req.recipient.state ?? '',
          payment_method: 'Prepaid',
          order_items: [{ name: 'Student ID Card', qty: req.qty, selling_price: 0 }],
          weight: req.parcel?.weight_g ?? 100,
          length: req.parcel?.length_cm ?? 10,
          width: req.parcel?.width_cm ?? 10,
          height: req.parcel?.height_cm ?? 2,
        }),
      });
      const body = (await res.json()) as any;
      if (!res.ok) throw new Error(`Shiprocket create failed: ${res.status} ${JSON.stringify(body)}`);
      return {
        externalId: body?.order_id ? String(body.order_id) : undefined,
        trackingNo: body?.shipment_id ? String(body.shipment_id) : undefined,
        // /orders/create/adhoc returns awb_code — populate the AWB for the
        // shipment row (previously dropped, so AWB was always manual-only).
        awbNo: body?.awb_code ? String(body.awb_code) : undefined,
        courierStatus: body?.status ?? 'created',
      };
    } catch (e) {
      this.logger.warn(`Shiprocket createShipment failed (manual fallback): ${(e as Error).message}`);
      return {};
    }
  }

  async trackShipment(externalId?: string, trackingNo?: string): Promise<TrackingResult> {
    if (!this.enabled) throw new Error('Shiprocket tracking disabled (scope kept, not configured)');
    const token = await this.auth();
    const id = externalId ?? trackingNo;
    if (!id) throw new Error('shipment id required for tracking');
    const res = await fetch(`${this.baseUrl}/shipments/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = (await res.json()) as any;
    if (!res.ok) throw new Error(`Shiprocket track failed: ${res.status}`);
    const st = body?.data?.shipment_status?.toLowerCase?.() ?? '';
    const normalized = st.includes('delivered') ? 'delivered'
      : st.includes('out_for_delivery') || st.includes('out for delivery') ? 'out_for_delivery'
      : st.includes('transit') ? 'in_transit'
      : 'dispatched';
    return { status: normalized, courierStatus: st, updatedAt: new Date().toISOString() };
  }

  private async auth(): Promise<string> {
    if (this.token) return this.token;
    const email = process.env.SHIPROCKET_EMAIL;
    const password = process.env.SHIPROCKET_PASSWORD;
    if (!email || !password) throw new Error('SHIPROCKET_EMAIL/PASSWORD not configured');
    const res = await fetch(`${this.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const body = (await res.json()) as any;
    if (!res.ok) throw new Error(`Shiprocket auth failed: ${res.status}`);
    this.token = body?.data?.token ?? null;
    if (!this.token) throw new Error('Shiprocket auth returned no token');
    return this.token;
  }
}
