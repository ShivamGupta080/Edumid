-- 0007_payments_verified_webhook.sql — C87 webhook hardening (audit finding 6.3)
-- A payment is Successful ONLY on a server-verified gateway webhook (C87/BR-090),
-- never from the browser and never from body-supplied gateway_ref/amount.
-- This migration adds the verified-state columns and a dedupe/events table so
-- the webhook handler can be idempotent and can flag mismatches for review.
--
--   • payments.currency          — recorded currency, checked against the event
--   • payments.verified_at       — set only when the gateway confirmed (C87)
--   • payments.gateway_event_ref — the gateway event that credited this payment
--                                  (UNIQUE partial index = double-credit guard)
--   • payment_events             — every webhook event, deduped on event_id
--                                  (UNIQUE = idempotency key; processed once)

BEGIN;

ALTER TABLE payments ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'INR';
ALTER TABLE payments ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS gateway_event_ref TEXT;

-- Same payment credited twice (different events) → blocked by the partial unique
-- index on gateway_event_ref; the handler also refuses status already successful.
CREATE UNIQUE INDEX IF NOT EXISTS payments_gateway_event_ref_uidx
  ON payments(gateway_event_ref) WHERE gateway_event_ref IS NOT NULL;

-- Raw gateway event log (append-only, §19.13). event_id UNIQUE is the
-- idempotency key: a duplicate callback hits ON CONFLICT and is a no-op.
CREATE TABLE IF NOT EXISTS payment_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    TEXT NOT NULL UNIQUE,          -- Razorpay event id (idempotency key)
  event_type  TEXT NOT NULL,                 -- payment.captured|failed|...
  gateway     TEXT NOT NULL DEFAULT 'razorpay',
  payload     JSONB,
  status      TEXT NOT NULL DEFAULT 'received', -- received|processed|flagged|ignored|duplicate
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
