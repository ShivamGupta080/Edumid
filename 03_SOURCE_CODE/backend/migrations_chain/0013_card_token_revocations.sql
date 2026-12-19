-- EdumID M1 — Card-token revocation (printed digital V-card QR blacklist, PRS §15.4).
-- A lost/compromised printed card's QR link can be blacklisted so the public
-- verify/vcard endpoints reject it even though the HMAC signature is valid.
-- Additive only: new table, no existing object changed. `token_hash` is the
-- sha256 hex of the full token (the token itself is never stored).
CREATE TABLE IF NOT EXISTS card_token_revocations (
  token_hash text PRIMARY KEY,
  sid        text NOT NULL,                 -- person id the token resolves to
  cid        text NOT NULL,                 -- client (school) id the token is scoped to
  reason     text,
  revoked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_card_token_revocations_cid
  ON card_token_revocations (cid);
