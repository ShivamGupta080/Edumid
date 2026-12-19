-- 0062_notice_attachments.sql
-- PR21 enhancement: a school notice can carry attachments (image / PDF / voice note).
-- Stored as a JSONB array so any combination works without extra columns:
--   attachments JSONB NOT NULL DEFAULT '[]'
--   each entry: { type: 'image'|'pdf'|'voice', assetId: uuid|null, name: str,
--                size: int|null, durationSec: int|null }
-- assetId references the uploads/ store (uuid file) when the file was uploaded via
-- POST /school/notices/asset; inline entries (client-hosted) are stored as
-- {name, size} without an assetId.
ALTER TABLE notices
  ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]';
