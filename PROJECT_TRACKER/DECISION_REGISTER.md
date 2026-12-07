# EDUMID — BLOCKER / DECISION REGISTER (Master Directive)

Format: ID | question | real-world scenario/risk | options | SAFE DEFAULT APPLIED | status

All items below are OWNER DECISIONS. A timed-out clarify is NOT a rejection — the safe, PRS-compliant default is applied (no destructive action, no invented UI, no unauthorized migration, no recurring cron) and the question stays OPEN until the owner answers.

## F-01/F-04 — Are the extra routes + storefront/design-library APPROVED or INVENTED?
- **Question:** `/approvals`, `/clients`, `/school/*`, `/signup/*`, `ecommerce_storefront.html`, `reusable_design_library.html` exist in code/prototypes but match no approved role console in `02_DESIGN/Web_Console`. Approved or invented?
- **ANSWERED (owner, 2026-12-07):** **APPROVED** — the routes/screens are in-scope. Action taken: added 5 items to the frozen denominator (vendor approvals, client management, school web console, ecommerce storefront, reusable design library) per directive §7.2 (recorded owner-approved reason); queued fidelity restoration (F-05). NOT removed.
- **Status:** RESOLVED.

## F-03 — Web landing for school_admin / Vice Principal / School Coordinator (C22 mobile-first)
- **ANSWERED (owner, 2026-12-07):** **Keep mobile-first (C22)** — no separate web console build for these roles. Web access is via the `/school/*` data console (in-scope, row 30). The 3 web-surface rows (13–15) reclassified **OUT OF SCOPE** (recorded owner-approved reason); denominator 40 → 37.
- **Status:** RESOLVED.

## D-01 — Disposal of out-of-chain divergent migration `2026-12-01-school-notices-complaints.sql`
- **ANSWERED (owner, 2026-12-07):** **DELETE.** The untracked divergent file (reduced schema; no raised_by/category_id/sla) was removed from `03_SOURCE_CODE/backend/migrations/`. Rollback backup: `/tmp/rollback-2026-12-01-school-notices-complaints.sql` (sha256 `ba76dbee23c1719a38641a13c0d08386e0ecc950a025bb636fd83dc7e7a7d9d4`). The real chain (`migrations_chain/0016_complaints.sql`, `0028_notices_read_at.sql`) is untouched.
- **Status:** RESOLVED.

## D-03 — Staff gate-scan persistence (C16)
- **ANSWERED (owner, 2026-12-07):** **BUILD the `gate_scans` table.** Done: migration `04_DATABASE/migrations/0039_gate_scans.sql` (additive-idempotent; id UUID, student_id/client_id/actor_id FKs, direction CHECK in/out, gate, admission_no, scanned_at, created_at; 2 indexes) applied to :5433; `staff.service.ts` gateScan now INSERTs into `gate_scans` and returns `persisted: true`; e2e test strengthened + green; live backend rebuilt/restarted and verified (login 200, gate-scan 201 `persisted:true`, DB row persisted, unknown → 404).
- **Status:** RESOLVED.

## CRON — §11.5 recurring 30-min auto-resume
- **Question:** Set up a recurring job (every 30 min) that re-reads queue/checkpoint/ledger and continues the audit-and-repair in a fresh session?
- **Real-world impact:** WITHOUT it, progress stops when this chat session ends; nothing advances until the owner starts again. WITH it, work continues while the laptop is on (each run consumes quota).
- **Options:** (a) 30-min cron. (b) Longer interval (e.g. 2h). (c) No cron — manual resume + checkpoint each time.
- **SAFE DEFAULT APPLIED:** (c) — no recurring job created (it's an intrusive persistent change; quota cost is the owner's to accept). Manual resume with checkpoint.
- **Status:** OPEN — AWAITING_OWNER.

## D-04 — /internal-admin aggregate endpoint (recorded, minor)
- **ANSWERED (owner, 2026-12-07):** **BUILD** the admin-scope aggregate endpoint. Internal-admin = `super_admin` (platform scope). Plan: platform-scoped `GET /admin/aggregates` (`@RequireScope('platform')`) returning real DB counts (clients/students/vendors/orders + ticket/verification/sla if the tables exist); web Dashboard consumes it. In progress — TDD, no invented data (directive §1.7).
- **Status:** RESOLVED (build authorized); implementation in progress.

NOTE: To answer any of these, reply with the decision ID + your choice (e.g. "D-01: (a) delete" or "CRON: 2h"). The agent will then apply it, update the matrix/denominator if the choice changes scope, and record the decision ID + date in the change log.