-- 0015_photo_jobs.sql — 24×7 AI job record (M4, C20/C29).
-- One row per photo-processing attempt across BOTH lanes (single + bulk).
-- "Kaun sa process hua / fail hua / nahi hua / before-after / restore" — all here.
CREATE TABLE IF NOT EXISTS photo_jobs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id       UUID NOT NULL REFERENCES photo_assets(id) ON DELETE CASCADE,
  batch_id       UUID,
  queue          TEXT NOT NULL DEFAULT 'single',      -- single | bulk
  status         TEXT NOT NULL DEFAULT 'queued',      -- queued|processing|success|failed|restored
  attempts       INTEGER NOT NULL DEFAULT 0,
  duration_ms    INTEGER,
  processed_url  TEXT,
  error          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_photo_jobs_photo ON photo_jobs(photo_id);
CREATE INDEX IF NOT EXISTS idx_photo_jobs_batch ON photo_jobs(batch_id);
CREATE INDEX IF NOT EXISTS idx_photo_jobs_status ON photo_jobs(status);
