# EDUMID — Defect Register (Master Directive audit)

Format: ID | severity | item | root cause | evidence | recommended fix (owner-gated where noted) | status

## D-01 — Out-of-chain, divergent migration (P2, fresh-DB hazard)
- **Item:** `03_SOURCE_CODE/backend/migrations/2026-12-01-school-notices-complaints.sql` (untracked, not in git, dated filename outside the `00NN` chain).
- **Finding:** Redundant + divergent re-definition of tables already owned by the committed chain:
  - `complaints` — canonical = `04_DATABASE/migrations/0016_complaints.sql` (has `raised_by`, `category_id`, `priority`, `assigned_to_vendor_id`, `assigned_to_user_id`, `assigned_at`, `response_by`, `resolution_by`, `responded_at`, …). Untracked file redefines `complaints` WITHOUT those columns.
  - `notices` — canonical = `0028_notices_read_at.sql` (+`read_at`). Untracked file omits `read_at`.
- **Root cause:** A parallel school-app workstream (notices/complaints for `school_admin`, per the file header + `school-data.service.ts`) authored its own CREATE TABLE using `IF NOT EXISTS` instead of extending the existing chain. `edumid-m1-backend` pitfall 18 describes exactly this shape.
- **Impact:** On the CURRENT dev/prod DB the file is a NO-OP (`IF NOT EXISTS`, tables exist) — no live breakage. On a FRESH DB, applying this file before/instead of `0016`/`0028` would create an incomplete `complaints` lacking `raised_by`/`category_id`/SLA columns that `complaints.service.ts:119` INSERTs and `ops.service.ts` reads → `column "…" does not exist` / `relation` runtime failures. Divergence also means two "sources of truth" for the same schema.
- **Governance:** No decision ID names this file. Nearest: D-020 (26 Nov, VP/Coordinator school-side roles — C37/C44 complaint triage) does not authorize this specific migration file. Per `edumid-governance` pitfall, a migration with no decision ID = OWNER_DECISION_REQUIRED.
- **Recommended fix (owner-gated — file is owner's uncommitted work, NOT edited by agent):** Do NOT apply this file to any fresh/prod DB. The school data features should rely on the committed `0016`/`0028` schema. Either delete the redundant file, or re-derive it as an additive `0039_…` that only adds genuinely-new columns via `ALTER TABLE … ADD COLUMN IF NOT EXISTS`. Decide whether the school notices/complaints feature needs a recorded decision ID.
- **Status:** OPEN — documented; awaiting owner decision. Agent preserved the file (guardrail #3). Verified by direct read of both migrations + service SQL; no DB connection used (static analysis).