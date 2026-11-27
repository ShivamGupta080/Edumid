-- 0011_photo_review_delivery.sql — C29 photo review/correction audit, C6/C40 photo erasure storage index,
-- C46/C26 dispatch & delivery (multi-level acknowledgement). Delivery channels per approved list:
-- VRL, Courier, Shiprocket API (API scope), By Bus, By Sub Vendor, By Vendor, By Vendor Staff.
BEGIN;

-- ─────────────────────────────────────────────────────────────────────────────
-- #5  C29: "Attempts, corrections and approvals are recorded."
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS photo_review_events (
  id         BIGSERIAL PRIMARY KEY,
  photo_id   UUID NOT NULL REFERENCES photo_assets(id) ON DELETE CASCADE,
  event      TEXT NOT NULL,          -- attempt|correction|approve|reject|replace
  actor_id   UUID REFERENCES users(id),
  decision   TEXT,                   -- approved|rejected|pending
  meta       JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_photo_review_events_photo ON photo_review_events(photo_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- #4  C40: storage index / cache references so a soft-deleted student's photos
--     can be erased completely (original, processed, thumbnail, temp/cached).
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE photo_assets ADD COLUMN IF NOT EXISTS thumbnail_url TEXT;
ALTER TABLE photo_assets ADD COLUMN IF NOT EXISTS temp_paths JSONB NOT NULL DEFAULT '[]'::jsonb;

-- The apply-point gate: only approved photos are matchable to students (C20/C29).
CREATE INDEX IF NOT EXISTS idx_photo_assets_client_match
  ON photo_assets(client_id, match_key) WHERE review_status = 'approved';

-- ─────────────────────────────────────────────────────────────────────────────
-- #6  C46/C26/C10 — delivery channels (extensible; SHIPROCKET is API-backed).
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS delivery_channels (
  id         BIGSERIAL PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,   -- VRL|COURIER|SHIPROCKET|BUS|SUB_VENDOR|VENDOR|VENDOR_STAFF
  name       TEXT NOT NULL,
  api_backed BOOLEAN NOT NULL DEFAULT FALSE,   -- SHIPROCKET=true (API scope kept)
  active     BOOLEAN NOT NULL DEFAULT TRUE
);
INSERT INTO delivery_channels (code, name, api_backed) VALUES
  ('VRL',          'VRL Logistics',      FALSE),
  ('COURIER',      'Courier',            FALSE),
  ('SHIPROCKET',   'Shiprocket API',     TRUE),
  ('BUS',          'By Bus Delivery',    FALSE),
  ('SUB_VENDOR',   'By Sub Vendor',      FALSE),
  ('VENDOR',       'By Vendor',          FALSE),
  ('VENDOR_STAFF', 'By Vendor Staff',    FALSE)
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS shipments (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  print_order_id     UUID NOT NULL REFERENCES print_orders(id),
  channel_code       TEXT NOT NULL REFERENCES delivery_channels(code),
  carrier_name       TEXT,                       -- e.g. VRL / BlueDart / Shiprocket label
  tracking_no        TEXT,
  awb_no             TEXT,
  shiprocket_order_id TEXT,                      -- API scope (Shiprocket order id)
  dispatch_date      TIMESTAMPTZ,
  dispatched_qty     INTEGER NOT NULL DEFAULT 0,
  pending_qty        INTEGER NOT NULL DEFAULT 0,
  received_qty       INTEGER NOT NULL DEFAULT 0,
  distributed_qty    INTEGER NOT NULL DEFAULT 0,
  status             TEXT NOT NULL DEFAULT 'created',
  -- created|dispatched|in_transit|out_for_delivery|delivered|partially_delivered|closed|failed
  receiver_type      TEXT,                       -- school|principal|teacher|sub_vendor
  parcel_details     JSONB,
  courier_status     TEXT,                       -- last raw carrier API status
  shipped_at         TIMESTAMPTZ,
  delivered_at       TIMESTAMPTZ,
  created_by         UUID REFERENCES users(id),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shipments_order ON shipments(print_order_id);
CREATE INDEX IF NOT EXISTS idx_shipments_status ON shipments(status);

-- Append-only tracking / acknowledgement events (C26 multi-level).
CREATE TABLE IF NOT EXISTS shipment_events (
  id          BIGSERIAL PRIMARY KEY,
  shipment_id UUID NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  event       TEXT NOT NULL,
  -- dispatched|in_transit|out_for_delivery|delivered|partial_receipt|full_receipt|
  -- distributed|reported_issue|tracking_updated
  actor_id    UUID REFERENCES users(id),
  qty         INTEGER,
  note        TEXT,
  meta        JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shipment_events_shipment ON shipment_events(shipment_id);

-- C26: receipt acknowledgements per level (vendor confirm, principal full/partial,
-- teacher student-wise distribution, missing/damaged/misprinted reports).
CREATE TABLE IF NOT EXISTS delivery_receipts (
  id          BIGSERIAL PRIMARY KEY,
  shipment_id UUID NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  level       TEXT NOT NULL,          -- vendor|principal|teacher|sub_vendor
  action      TEXT NOT NULL,          -- confirm_full|confirm_partial|distribute|report_issue
  qty_received INTEGER,
  qty_distributed INTEGER,
  issue_type  TEXT,                   -- missing|damaged|misprinted
  note        TEXT,
  actor_id    UUID REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_delivery_receipts_shipment ON delivery_receipts(shipment_id);

COMMIT;
