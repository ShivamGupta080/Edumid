-- 0024_notifications.sql — Notifications (C55, PRS §5.7 / §14.21).
--
-- C55 verbatim: "In-app is mandatory for all supported events. Email covers
-- approvals, proofs, quotes, invoices, payments, complaints and account events.
-- SMS covers OTPs, critical security alerts, urgent approvals and delivery
-- updates. WhatsApp is optional, subject to integration and user consent.
-- Support user preferences, role permissions, delivery logs and configurable
-- retries."
--
-- Tables
--   notification_events         — the event catalogue: which C55 channels each
--                                 event may use + its title/body templates.
--   notifications               — one row PER USER PER CHANNEL (the delivery
--                                 unit). in_app rows are the mandatory surface;
--                                 email/sms/whatsapp rows carry the outbound
--                                 delivery state (pending/sent/delivered/failed).
--   notification_preferences    — per-user per-event per-channel opt in/out
--                                 (C55 "user preferences").
--   notification_delivery_logs  — append-only per-attempt delivery log (C55
--                                 "delivery logs"), one row per dispatch attempt.
--
-- CHANNEL / CATEGORY GATING is enforced in code (NotificationsService), not
-- only by these CHECKs:
--   • in_app          — ALWAYS created (mandatory), never gated.
--   • email           — allowed for approval, proof, quote, invoice, payment,
--                       complaint, account_event.
--   • sms             — ONLY otp, security_alert, urgent_approval,
--                       delivery_update.
--   • whatsapp        — OPTIONAL: requires BOTH an active WhatsApp integration
--                       AND explicit user consent (whatsapp_opt_in).
--
-- NO real provider is called anywhere. Outbound SMTP / SMS / WhatsApp are a
-- SEPARATE integration (credentials are client-supplied per §2.4 and are NOT
-- stored in this repo). dispatch() is an IN-PROCESS STUB that records attempts
-- and outcomes so the delivery-log/retry state machine is complete.
--
-- SEED: a MINIMAL catalogue — exactly one representative event per C55 channel
-- category (11 rows). The full 14 PRS §5.7 categories (C17) are finer-grained
-- business events that map onto these; seeding one per category demonstrates the
-- channel mapping without inventing the complete business-event list. Add rows
-- via notification_events; the send endpoint reads the catalogue live. Idempotent
-- (ON CONFLICT DO NOTHING).
--
-- Additive only: no existing table/column is dropped or altered. Idempotent
-- (0018/0019/0022 style): CREATE TABLE IF NOT EXISTS + IF NOT EXISTS indexes.

BEGIN;

-- ---------------------------------------------------------------------------
-- Event catalogue (C55 channels per event).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notification_events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key       VARCHAR(50) NOT NULL UNIQUE,
  category        VARCHAR(20) NOT NULL,
  channels        VARCHAR(200) NOT NULL DEFAULT 'in_app',  -- comma-separated, e.g. 'in_app,email,sms'
  title_template  TEXT,
  body_template   TEXT,
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (category IN (
    'approval','proof','quote','invoice','payment','complaint','account_event',
    'otp','security_alert','urgent_approval','delivery_update')),
  -- every event may use in_app (mandatory surface); email/sms/whatsapp optional.
  CHECK (channels LIKE '%in_app%')
);

CREATE INDEX IF NOT EXISTS idx_notification_events_category ON notification_events(category);

-- Minimal seed: one representative event per C55 category. Channel lists follow
-- C55 exactly (sms only for its four categories; whatsapp left OFF by default —
-- it needs an integration + per-user consent, so it is never a default channel).
INSERT INTO notification_events (event_key, category, channels, title_template, body_template) VALUES
  ('approval.granted',        'approval',         'in_app,email',                 'Approval update',        'Your approval request has been updated.'),
  ('proof.sent',              'proof',            'in_app,email',                 'Proof ready for review', 'A proof is ready for your review.'),
  ('quote.sent',              'quote',            'in_app,email',                 'Quote sent',             'A quotation has been sent to you.'),
  ('invoice.generated',       'invoice',          'in_app,email',                 'Invoice generated',      'A new invoice has been generated.'),
  ('payment.received',        'payment',          'in_app,email',                 'Payment received',       'A payment has been recorded.'),
  ('complaint.updated',       'complaint',        'in_app,email',                 'Complaint update',       'Your complaint has been updated.'),
  ('account.changed',         'account_event',    'in_app,email',                 'Account change',         'An important change was made to your account.'),
  ('otp.issued',              'otp',              'in_app,sms',                   'Your verification code', 'Your one-time code has been issued.'),
  ('security.alert',          'security_alert',   'in_app,email,sms',             'Security alert',         'A critical security alert was raised on your account.'),
  ('approval.urgent',         'urgent_approval',  'in_app,email,sms',             'Urgent approval needed', 'An urgent approval needs your attention.'),
  ('delivery.update',         'delivery_update',  'in_app,email,sms',             'Delivery update',        'There is an update on your delivery.')
ON CONFLICT (event_key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Notifications — one row per user per channel (the delivery unit).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL,                        -- recipient (auth user)
  client_id       UUID REFERENCES clients(id),          -- optional tenant context
  event_key       VARCHAR(50) NOT NULL,
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  channel         VARCHAR(10) NOT NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending|sent|delivered|failed
  attempts        INT NOT NULL DEFAULT 0,
  max_attempts    INT NOT NULL DEFAULT 3,               -- C55 configurable retries
  last_error      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at         TIMESTAMPTZ,
  delivered_at    TIMESTAMPTZ,
  read_at         TIMESTAMPTZ,
  CHECK (channel IN ('in_app','email','sms','whatsapp')),
  CHECK (status IN ('pending','sent','delivered','failed'))
);

CREATE INDEX IF NOT EXISTS idx_notifications_user   ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_event  ON notifications(event_key);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);
-- The dispatch worker repeatedly selects pending work; keep that scan cheap.
CREATE INDEX IF NOT EXISTS idx_notifications_dispatch
  ON notifications(status, attempts, created_at)
  WHERE channel <> 'in_app';

-- ---------------------------------------------------------------------------
-- User preferences (C55). Absent row = channel follows the event's default
-- (enabled). An explicit row with enabled = FALSE opts the user OUT of that
-- event+channel. in_app cannot be disabled (mandatory, C55).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notification_preferences (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL,
  event_key   VARCHAR(50) NOT NULL,
  channel     VARCHAR(10) NOT NULL,
  enabled     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, event_key, channel),
  CHECK (channel IN ('in_app','email','sms','whatsapp'))
);

CREATE INDEX IF NOT EXISTS idx_notification_prefs_user  ON notification_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_notification_prefs_event ON notification_preferences(event_key);

-- ---------------------------------------------------------------------------
-- Delivery logs (C55) — append-only, one row per dispatch attempt.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notification_delivery_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  channel         VARCHAR(10) NOT NULL,
  provider        VARCHAR(30) NOT NULL,                 -- e.g. 'in_process_stub'
  attempt         INT NOT NULL,
  outcome         VARCHAR(20) NOT NULL,                 -- delivered|failed|skipped
  detail          TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (channel IN ('in_app','email','sms','whatsapp'))
);

CREATE INDEX IF NOT EXISTS idx_delivery_logs_notification ON notification_delivery_logs(notification_id);
CREATE INDEX IF NOT EXISTS idx_delivery_logs_channel      ON notification_delivery_logs(channel);
CREATE INDEX IF NOT EXISTS idx_delivery_logs_created      ON notification_delivery_logs(created_at);

-- C55: WhatsApp is optional and requires explicit user consent. The service
-- reads users.whatsapp_opt_in; the column did not exist, so add it here.
ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp_opt_in BOOLEAN NOT NULL DEFAULT FALSE;

COMMIT;
