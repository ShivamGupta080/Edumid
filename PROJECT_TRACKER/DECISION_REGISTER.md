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

## CRON — §11.5 recurring auto-resume
- **ANSWERED (owner, 2026-12-07):** **2h interval cron.** Job `2163c72c3da9` "EdumID continuation run (2h)" created (schedule every 120m, workdir D:\EDUMID, core skills, §11.6 self-contained prompt, deliver origin, next run 2026-12-07T19:10:20 IST). Runs in a fresh session; respects the lock (exits if heartbeat < 45 min), never runs destructive/migration/production/branch ops.
- **Status:** RESOLVED.

## D-04 — /internal-admin aggregate endpoint (recorded, minor)
- **ANSWERED (owner, 2026-12-07):** **BUILD** the admin-scope aggregate endpoint. Internal-admin = `super_admin` (platform scope). Plan: platform-scoped `GET /admin/aggregates` (`@RequireScope('platform')`) returning real DB counts (clients/students/vendors/orders + ticket/verification/sla if the tables exist); web Dashboard consumes it. In progress — TDD, no invented data (directive §1.7).
- **Status:** RESOLVED (build authorized); implementation in progress.

NOTE: To answer any of these, reply with the decision ID + your choice (e.g. "D-01: (a) delete" or "CRON: 2h"). The agent will then apply it, update the matrix/denominator if the choice changes scope, and record the decision ID + date in the change log.
---
## PROVISIONAL — 2026-12-08 18:50 IST (timed-out clarify, owner away 1m)
- **Safe test DB** (§17.3): NO decision from owner. SAFE DEFAULT applied per owner Step-1 instruction ("if no safe test database exists, do no database-writing work, ask me once, continue client-only"): NO live-DB writes; backend + unit tests ONLY (mocked DB); all live-DB E2E deferred until owner answers. **STAYS OPEN.**
- **§16.4.1 Accountant mobile**: NO decision. SAFE DEFAULT = NO (keep honest-blocked; C15 web-only per PRS — not authorized to build). **STAYS OPEN.**
- **§16.4.3 Vendor social/share**: NO decision. SAFE DEFAULT = NO (later phase; keep honest-blocked). **STAYS OPEN.**
- NOTE: a timed-out clarify is NOT a rejection — safe PRS-compliant default applied, question remains OPEN for owner.

## PENDING — 2026-12-08 (ChatGPT "Permission Matrix" — owner decision REQUIRED, no RBAC change)
- **SOURCE:** ChatGPT share link "Permission Matrix Write" (user 2026-12-08). AI-GENERATED suggestion — per directive §17.5 + project guardrail "Never treat an AI-generated suggestion as an approved EdumID decision", this is **NOT** an owner decision.
- **CONTENT:** Master Role & Permission Matrix (FULL/OWN/OPS/REQ/APR/VIEW) + directive "roles must be operational, not view-only" + deliverables (EDUMID_MASTER_ROLE_PERMISSION_MATRIX.md, ROLE_PERMISSION_GAP_AUDIT.md, etc.).
- **SAFE DEFAULT (timed-out clarify, owner away):** NO RBAC/permission change. Recorded as PENDING reference. ChatGPT's own rec = permission-gap AUDIT first (actual code vs PRS vs matrix). **STAYS OPEN.**
- **Known conflicts to flag for owner:** matrix "no view-only roles" vs PRS C15 (Accountant = web-only), no Driver GPS (Phase 1), §16.3 build order; matrix FULL-vs-current-@RequireScope gaps need audit before any change.

## PENDING — 2026-12-08 (Phase B RBAC migration apply — owner approval + safe DB required)
- **Phase B backend repair code COMPLETE + VERIFIED** (314/314 tests, 29 suites, nest build clean, TDD, mocked DB, no live write, no commit — left uncommitted in working tree for owner decision).
- **What it does:** security over-grants tightened (school student create/edit gated to school-authority + teacher class-scope; school roster/read routes got permission keys; PM dispatch requires production_manager); new vendor client/project create/edit endpoints (own-vendor scope); client-scoped student soft-delete; self-service own-student photo upload (review_status=pending, never auto-applied).
- **Migration DRAFT:** `03_SOURCE_CODE/backend/migrations_chain_draft/0038_phase_b_rbac_repair.sql` — ADDITIVE (ON CONFLICT DO NOTHING, no row removed/weakened), inserts new keys (student.create/staff.view/student.photo.upload/client.create/edit/project.create/edit/production.job.*/photo.*), grants school-authority/vendor/self-service roles, seeds operator/field_executive/photographer.
- **BLOCKER:** new @RequirePermission keys have NO grants until migration applied → committing Phase B code WITHOUT migration = school/vendor 403 regression. Migration apply = DB write + §17.4 owner approval + §17.3 safe-DB (none confirmed).
- **SAFE DEFAULT (timed-out clarify, owner away):** NO migration apply, NO Phase B commit. Code stays uncommitted (committed tree unaffected, no regression shipped). **STAYS OPEN** — owner must approve migration + confirm target DB (local :5433 additive permission rows recommended; prod Railway NOT recommended).
- **Mobile wiring (Phase E) for the new endpoints ALSO blocked** until migration applied (new-key routes 403). Existing-endpoint mobile wiring (principal dashboard C28 fix, etc.) is NOT blocked and can proceed.

## OPEN — 2026-12-09 (School Staff scope: OWN/assigned vs school-wide reads)
- **Matrix line 50**: School Staff scope = OWN | Assigned records/tasks | Assigned tasks | — unless assigned | — | Receipt, delivery, assigned school operations. NOT school-wide.
- **Prototype + staff app (d180b77)**: wires school-wide notices/students/classes/profile screens to GET /school/*. Backend permission keys (student.view/staff.view/notice.read) granted to school-authority roles, NOT staff → staff 403s on those reads at runtime (correct enforcement, app shows honest error+Retry).
- **Open question for owner**: (a) keep school-wide screens honest-blocked (scope=OWN per matrix — recommended), (b) grant staff school-wide read keys (deviates from matrix OWN scope — NOT recommended, weakens role boundary), or (c) wire staff to OWN-scoped assigned-task endpoints (receipt/delivery/production stage — the actual staff duties). NO change made to grants; app stays C28-honest either way.

## OPEN — 2026-12-09 (Teacher home hero test-pinned TData sample fallback)
- **teacher_screens.dart:4-75 + teacher_home_fidelity_test.dart:18**: teacher home dashboard uses TData SAMPLE counts (assignedClasses/inScope/missPhoto/dayPct) when the overview endpoint returns empty — a C28 honesty tension, but the fidelity test EXPLICITLY PINS the fallback ('empty -> honest TData fallback').
- **Open question for owner**: (a) keep the pinned TData placeholder (demo/graceful empty — current), or (b) change to honest '—' on empty + update the pinned fidelity test (C28-correct). The teacher OPS screens (corrections/reprints/verify/notifications/profile/timetable) are C28-clean; only the home hero is in tension.

## S-STAFF — 2026-12-11 (run 61): staff school-wide read keys — recorded but NEVER built, CONFLICTS with committed C73 narrow design
- **Owner decision on record (2026-12-09, decision #3):** "Staff ko school-wide read keys grant karo (deviates — NOT recommended)" → owner chose to grant the `staff` role school-wide read keys, deviating from matrix L50 (OWN/assigned scope). My recommendation at the time was honest-blocked; owner overrode.
- **Verified NEVER implemented (run 61, read-only):** role `staff` (defined 0001) holds ONLY `production.stage_run` + `dispatch.record_courier` (granted in 0010). `student.view` / `staff.view` / `report.view_scoped` exist in the catalog but are NOT granted to `staff` (confirmed absent from every migration). The register's cited vehicle **mig `0040` is a MISATTRIBUTION** — 0040 is the Super-Principal `proof.delegate` grant (P1-1), it never contained staff read keys. So **no migration vehicle exists** for this decision.
- **CONFLICT with committed code (must be surfaced, not silently resolved — §1.8):** the shipped staff console documents the opposite intent. `03_SOURCE_CODE/web/src/lib/api.ts` `staffApi` docblock: *"The staff role is deliberately NARROW (C73 — each persona sees only its own screens)"* — school-wide reads (`/students`, `/invoices`, …) were probed at **403/404** and **intentionally left unwired**. PRS **C73** = "School-side roles keep their own access rules."
- **BUT the staff MOBILE app DOES call school-wide reads:** `lib/staff/staff_screens.dart` lines 531/534/537/965/1168/1518 call `schoolStudents()` / `schoolClasses()` / `schoolNotices()` → these require `student.view` etc. and **403 for `staff` today** (honest error, not a fake).
- **Why NOT auto-built:** this is a pure RBAC-boundary widening (grant school-wide reads to a role the committed design + C73 keep narrow). Directive §1.8 forbids weakening RBAC to unblock; governance rule forbids silently applying an owner decision that contradicts an approved clause. Both branches are legitimate — only the owner can pick.
- **Owner question (copy-paste, reply with the number):**
  - `S-STAFF`: staff school-wide reads — (1) **GRANT** school-wide READ keys to `staff` (`student.view` + `staff.view` + `report.view_scoped`, own-campus client-scoped, additive migration — confirms your 9-Dec decision; staff mobile screens then go live) — NOTE this widens staff beyond the committed C73-narrow console; (2) **KEEP C73 NARROW** — do not grant; instead rescope the staff MOBILE screens off school-wide reads to honest-empty/OWN-scope (matches shipped web console); (3) **DEFER** — leave staff mobile screens honest-403 and decide later.
  - MY ANSWER: ____

## OWNER DECISIONS — 2026-12-09 (quoted from clarify responses; recorded §17.5)
1. **§16.4.3 Vendor social/share** — "In-scope — share/list/print-job GETs abhi wire karo" → wire vendor share/list/print-job-journey GETs + mobile screens.
2. **§16.4.1 + C15 Accountant mobile** — "In-scope — accountant mobile screens banao" → build accountant mobile screens + backend GETs.
3. **Staff scope L50** — "Staff ko school-wide read keys grant karo (deviates — NOT recommended)" → OWNER DEVIATES from matrix L50 OWN/assigned scope; grant staff school-wide read keys (additive migration 0040). Documented as owner decision (my recommendation was honest-blocked).
4. **Teacher home hero** — "Pinned TData placeholder rakho (demo/graceful empty)" → KEEP pinned TData fallback (C28 tension stays, owner chose placeholder). NO code change.
5. **Phase F e2e** — "Haan — read-only e2e approve karo (login + GET only)" → read-only probes against local :5433 approved (no writes ever, §17.3.3).
6. **§20.12(6) Cross-campus (Owner + SP)** — "sp and owner unke sabhi campus me kuch bhi kar sakte hai no issue" → OWNER DECISION: Owner (super_admin) + Super Principal have **FULL access (read + write + any action)** across **ALL their OWN campuses** — no per-screen cross-campus block/restriction. Super Principal stays bounded to **OWN institution** (never another institution — PROVISIONAL guard §20.12 holds; user said "unke sabhi campus"). Other roles remain denied cross-campus (403). Expands P1-6 from reads-only to full access for Owner+SP; written rule now exists (directive §20.12 line 645 "do not open cross-campus access without a written rule" satisfied).
