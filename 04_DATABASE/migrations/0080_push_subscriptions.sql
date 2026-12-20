-- 0080_push_subscriptions.sql
--
-- PUSH INFRASTRUCTURE (owner-approved "A+B", 2026-12-20) — a voice-call notice
-- must reach the user even when the phone is locked / the app is closed.
--   A) Web Push (self-hosted VAPID, no third-party service, no data leaves):
--      Chrome/Android lock-screen notification -> tap -> app -> call screen.
--   B) FCM (Android native): data-only message so the Flutter/native lane can
--      raise a full-screen-intent call UI from a background/killed app.
--
-- Until now `notices.push_enabled` / `notices.voice_call_enabled` were only DB
-- columns with no sender behind them. This table is the device registry the
-- sender fans out to (PushService).
--
-- One row per device endpoint:
--   * kind='web'     -> endpoint + p256dh + auth (the PushSubscription keys)
--   * kind='android' -> fcm_token  (native Flutter lane)
--   * kind='ios'     -> fcm_token  (APNs via FCM)
-- A re-subscribe of the SAME endpoint/token is an upsert (never a 2nd row), so
-- a browser refresh or app reinstall cannot multiply rows.
--
-- Idempotent: every statement is IF NOT EXISTS, so re-running is a no-op.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id    UUID,
  kind         TEXT NOT NULL CHECK (kind IN ('web', 'android', 'ios')),
  endpoint     TEXT,                                  -- web push endpoint URL
  p256dh       TEXT,                                  -- web push client public key
  auth         TEXT,                                  -- web push auth secret
  fcm_token    TEXT,                                  -- android / ios registration token
  device_label TEXT,                                  -- human hint: "Chrome · Windows"
  active       BOOLEAN NOT NULL DEFAULT TRUE,         -- 404/410/UNREGISTERED flips this
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
  ON push_subscriptions(user_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_client
  ON push_subscriptions(client_id) WHERE client_id IS NOT NULL;

-- UNIQUE(endpoint) NULLS DISTINCT / UNIQUE(fcm_token) NULLS DISTINCT:
-- a partial unique index gives exactly that on Postgres — many NULLs allowed,
-- but a non-null value can exist only once (the upsert conflict target).
CREATE UNIQUE INDEX IF NOT EXISTS uq_push_subscriptions_endpoint
  ON push_subscriptions(endpoint) WHERE endpoint IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_push_subscriptions_fcm_token
  ON push_subscriptions(fcm_token) WHERE fcm_token IS NOT NULL;
