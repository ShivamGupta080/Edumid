-- 0070_parent_link_saved.sql — PARENT-LINK SERVER-SIDE SAVE (2026-12-19)
-- Additive + idempotent. Nothing existing is dropped/altered destructively.
--
-- PR5 tracker share sheet shows an "Editable Parent Profile Link". Until now the
-- link was MINTED (POST /school/students/:id/parent-link → HMAC token) but never
-- STORED: the principal's "Save" was clipboard-only. This table is the server
-- record behind the new PATCH /school/students/:id/parent-link, so the edited
-- url / label / note / expiry survive a reload and are reflected by the PUBLIC
-- read GET /public/parent-profile/:token.
--
-- Design notes:
--  * ONE live record per student  → UNIQUE (student_id), upserted by the PATCH.
--  * `token_hash` stores the sha256 of the token ONLY (same rule as
--    card_token_revocations) — the raw token is never persisted.
--  * No FK on student_id: a soft-deleted roster row keeps its share history
--    (mirrors card_events, migration 0069).
--  * `label` / `note` are what the parent sees on the public page; `url` is the
--    (validated) link the principal saved, which may be re-minted at any time.
--  * Writes are audited in the existing append-only `audit_events`
--    (action = 'parent_link.saved') — no new audit table.
--
-- Idempotent style: CREATE TABLE/INDEX IF NOT EXISTS; safe to re-run.

CREATE TABLE IF NOT EXISTS parent_links (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  UUID NOT NULL,                    -- students.id (no FK: soft-delete keeps history)
  client_id   UUID NOT NULL,                    -- school (campus) — scope column for reads
  token_hash  VARCHAR(64),                      -- sha256 hex of the HMAC token (never the token)
  url         TEXT,                             -- validated public URL saved by the school
  label       VARCHAR(120),                     -- shown to the parent on the public page
  note        TEXT,                             -- optional message for the parent
  expires_at  TIMESTAMPTZ,                      -- expiry of the CURRENTLY stored token
  created_by  UUID,                             -- users.id (no FK: audit-style trail)
  updated_by  UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One live parent-link record per student (the upsert target of the PATCH).
CREATE UNIQUE INDEX IF NOT EXISTS uq_parent_links_student
  ON parent_links (student_id);

-- Public read resolves the saved label/note by the token's hash.
CREATE INDEX IF NOT EXISTS idx_parent_links_token_hash
  ON parent_links (token_hash);

-- Campus-scoped listing / audit joins.
CREATE INDEX IF NOT EXISTS idx_parent_links_client
  ON parent_links (client_id, updated_at DESC);
