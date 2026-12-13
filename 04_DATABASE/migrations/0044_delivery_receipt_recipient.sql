-- 0044: delivery_receipts — capture the named school recipient (G1, spec §7/§13.C).
-- Additive + idempotent. Rollback:
--   ALTER TABLE delivery_receipts DROP COLUMN IF EXISTS recipient_name;
--   ALTER TABLE delivery_receipts DROP COLUMN IF EXISTS recipient_role;
ALTER TABLE delivery_receipts ADD COLUMN IF NOT EXISTS recipient_name text;
ALTER TABLE delivery_receipts ADD COLUMN IF NOT EXISTS recipient_role text;
