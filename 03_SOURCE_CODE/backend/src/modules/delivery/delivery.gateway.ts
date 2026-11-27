/**
 * #6 — Delivery gateway contract (C46/C26).
 *
 * One gateway per delivery channel. API-backed channels (SHIPROCKET, future
 * VRL/COURIER integrations) implement real HTTP calls; manual channels
 * (BUS/SUB_VENDOR/VENDOR/VENDOR_STAFF) use ManualDeliveryGateway, which stores
 * tracking in the app and never leaves the platform. The service resolves the
 * gateway per shipment.channel_code, so adding a new carrier = implementing
 * this interface and registering it — no change to the dispatch flow.
 */
export interface ShipmentRequest {
  orderRef: string;                        // print_order id
  channel: string;                         // delivery channel code
  recipient: {
    name: string;
    phone: string;
    address?: string;
    pincode?: string;
    city?: string;
    state?: string;
  };
  qty: number;
  parcel?: { weight_g?: number; length_cm?: number; width_cm?: number; height_cm?: number };
}

export interface ShipmentCreateResult {
  externalId?: string;      // e.g. Shiprocket order id
  trackingNo?: string;
  awbNo?: string;
  courierStatus?: string;
}

export interface TrackingResult {
  status: string;           // normalized: created|dispatched|in_transit|out_for_delivery|delivered|failed
  courierStatus: string;    // raw status string from the carrier
  updatedAt?: string;
}

export interface DeliveryGateway {
  readonly channel: string;
  createShipment(req: ShipmentRequest): Promise<ShipmentCreateResult>;
  trackShipment(externalId?: string, trackingNo?: string): Promise<TrackingResult>;
}

/** Manual channel: no external API; tracking is recorded by dispatch staff. */
export class ManualDeliveryGateway implements DeliveryGateway {
  constructor(readonly channel: string) {}
  async createShipment(): Promise<ShipmentCreateResult> {
    return {}; // dispatch staff record tracking manually in the app
  }
  async trackShipment(): Promise<TrackingResult> {
    throw new Error(`channel ${this.channel} has no API tracking (manual)`);
  }
}

/** Resolve the gateway for a channel code. Unregistered → manual (never throws). */
export function gatewayForChannel(
  channel: string,
  shiprocket: DeliveryGateway,
): DeliveryGateway {
  if (channel === 'SHIPROCKET') return shiprocket;
  return new ManualDeliveryGateway(channel);
}
