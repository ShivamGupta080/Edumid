# EDUMID — BLOCKER / DECISION REGISTER (Master Directive)

Format: ID | question | real-world scenario/risk | options | SAFE DEFAULT APPLIED | status

All items below are OWNER DECISIONS. A timed-out clarify is NOT a rejection — the safe, PRS-compliant default is applied (no destructive action, no invented UI, no unauthorized migration, no recurring cron) and the question stays OPEN until the owner answers.

## F-01/F-04 — Are the extra routes + storefront/design-library APPROVED or INVENTED?
- **Question:** `/approvals`, `/clients`, `/school/*`, `/signup/*`, `ecommerce_storefront.html`, `reusable_design_library.html` exist in code/prototypes but match no approved role console in `02_DESIGN/Web_Console`. Approved or invented?
- **Real-world risk:** a vendor/customer sees a screen no one approved (could mis-sell features) if invented; if approved they're just unfaithful and need fidelity restoration to count in the denominator.
- **Options:** (a) Approved → restore to fidelity, add to denominator. (b) Invented → remove/hide (destructive — needs explicit approval). (c) Not sure → check against prototype catalog.
- **SAFE DEFAULT APPLIED:** (c)-equivalent — the items stay OUT of the frozen denominator (already excluded with basis); NOT removed (removal = destructive, needs approval). I will run a prototype-catalog check to classify them.
- **Status:** OPEN — AWAITING_OWNER.

## F-03 — Web landing for school_admin / Vice Principal / School Coordinator (C22 mobile-first)
- **Question:** These roles are MOBILE-FIRST per C22; the approved prototypes are mobile apps. No approved web console exists. The web `/dashboard` is a generic shared landing.
- **Real-world risk:** Principal logs into web, lands on a generic dashboard that matches no approved design; building one from mobile concepts = inventing UI (AGENTS.md forbidden; fails prototype-fidelity audit).
- **Options:** (a) Keep mobile-first — web `/dashboard` stays a minimal role-aware landing (recommended, no invented UI). (b) Commission web console prototypes first. (c) Build from mobile concepts (NOT recommended).
- **SAFE DEFAULT APPLIED:** (a) — no web build for these roles; matrix marks them BLOCKED (F-03) and excluded from verified numerator until a web prototype is approved.
- **Status:** OPEN — AWAITING_OWNER.

## D-01 — Disposal of out-of-chain divergent migration `2026-12-01-school-notices-complaints.sql`
- **Question:** The untracked file redefines `complaints`/`notices` with a REDUCED schema (missing raised_by/category_id/SLA cols the service INSERTs). Fresh-DB hazard; no decision ID.
- **Real-world risk:** a new environment (staging/demo/new client) that applies it gets an incomplete `complaints` → complaints feature 500s at runtime; the demo breaks on complaints.
- **Options:** (a) Delete the redundant file (recommended — 0016/0028 already correct). (b) Re-derive as additive `0039_…` (ALTER ... ADD COLUMN IF NOT EXISTS). (c) Keep as-is, never apply to fresh DB, record a decision ID.
- **SAFE DEFAULT APPLIED:** (c) — file PRESERVED (owner's untracked work; deleting = destructive without approval); recorded as OPEN defect; no fresh-DB application. To actually delete or re-derive needs the owner's explicit yes.
- **Status:** OPEN — AWAITING_OWNER.

## D-03 — Staff gate-scan persistence (C16)
- **Question:** `staff.service.ts:100` gate-scan returns `persisted:'audit_only'` — validated + audit event, but NO `gate_scans`/`attendance` table, so scans are not queryable.
- **Real-world risk:** a parent asks "was my child in school today?" — no data; attendance/late-arrival/bus/visitor logs impossible. The C16 journey cannot complete.
- **Options:** (a) Authorize the migration — build `gate_scans`/`attendance` additive-idempotent (C16), persist scans. (b) Keep audit-only (current). (c) Defer as a known gap.
- **SAFE DEFAULT APPLIED:** (b) — current honest behavior kept; migration NOT built (schema change = owner-gated). Recorded as D-03 BLOCKED.
- **Status:** OPEN — AWAITING_OWNER.

## CRON — §11.5 recurring 30-min auto-resume
- **Question:** Set up a recurring job (every 30 min) that re-reads queue/checkpoint/ledger and continues the audit-and-repair in a fresh session?
- **Real-world impact:** WITHOUT it, progress stops when this chat session ends; nothing advances until the owner starts again. WITH it, work continues while the laptop is on (each run consumes quota).
- **Options:** (a) 30-min cron. (b) Longer interval (e.g. 2h). (c) No cron — manual resume + checkpoint each time.
- **SAFE DEFAULT APPLIED:** (c) — no recurring job created (it's an intrusive persistent change; quota cost is the owner's to accept). Manual resume with checkpoint.
- **Status:** OPEN — AWAITING_OWNER.

## D-04 — /internal-admin aggregate endpoint (recorded, minor)
- **Question:** `/internal-admin` aggregate views have no backing admin-scope endpoint (web shows honest empty). Build one?
- **SAFE DEFAULT APPLIED:** No new endpoint built without owner scope confirmation. Recorded D-04 BLOCKED.
- **Status:** OPEN — AWAITING_OWNER.

NOTE: To answer any of these, reply with the decision ID + your choice (e.g. "D-01: (a) delete" or "CRON: 2h"). The agent will then apply it, update the matrix/denominator if the choice changes scope, and record the decision ID + date in the change log.