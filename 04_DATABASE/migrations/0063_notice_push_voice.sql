-- PR21 rich compose: persist the Push-notification and Voice-call flags on a
-- notice. The "Call recording" affordance is the voice ATTACHMENT (0062), not a
-- separate column — it already rides in notices.attachments.
ALTER TABLE notices
  ADD COLUMN IF NOT EXISTS push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS voice_call_enabled BOOLEAN NOT NULL DEFAULT FALSE;
