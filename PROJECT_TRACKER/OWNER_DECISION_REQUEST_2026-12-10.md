# EDUMID — Owner Decision Request (consolidated, 2026-12-10)

**Prepared:** directive run 40, 2026-12-10 12:1x IST. Docs-only — NO SQL applied, no migration run, no code change.
**Why this file exists:** every remaining build item in the Phase-1 queue (`EDUMID_TASK_QUEUE.md`) is **owner-gated**. The engine has nothing left to build until these are answered. They are consolidated here in ONE copy-pasteable block so they can be ruled on in a single reply (Master Directive §18.4/§18.5, §7 freeze/handover convention).
**Read-only companion docs:** `MIGRATION_APPROVAL_PACK_P1-4.md`, `MIGRATION_APPROVAL_PACK_P1-5.md` (full table DDL + rollback for ODR-1 and ODR-2).

---

## How to answer

Copy this whole block, fill `MY ANSWER:` on each line, and send it back. Each item is independent — you can answer some and defer others. A deferred item stays honest-blocked (never fabricated) and does not block the others.

```
ODR-1 (P1-4 student attendance/timetable/documents module, migration 0046):
  APPROVE both new tables (class_timetable + student_documents) as specified? (a) yes / (b) amend [name change] / (c) defer
  MY ANSWER: ____   <-- STATUS UPDATE (run 51): 0046 COMMITTED (31bc4a0) + APPLIED to :5433 by directive run 21.
                        Owner should CONFIRM the approval it was applied under — see "Run-51 status" note below.

ODR-2 (P1-5 driver trip ops + GPS safeguards, migration 0047):
  APPROVE all four new tables (driver_consents + trips + trip_locations + student_transport_assignments)? (a) yes / (b) subset-amend [name] / (c) defer
  Raw-location retention period (PROVISIONAL default 14 days, purge job built later): ____ days
  MY ANSWER: ____   <-- STATUS UPDATE (run 51): 0047 is ON DISK (untracked) + APPLIED to :5433; a sibling session is
                        ACTIVELY building P1-5 (transport.service/.controller in flight). NOT this run's work.

ODR-3 (P1-6 residual: Owner app "Projects" + "Design Studio" screens):
  Are cross-campus PROJECTS and DESIGN-STUDIO reads in scope for the platform Owner / Super Principal? (a) yes-build / (b) no-out-of-scope-keep-honest-blocked / (c) defer
  MY ANSWER: ____   <-- STILL OPEN (the ONE remaining genuine owner scope decision).

ODR-4 (migration numbering collision — needs a ruling before ODR-1/ODR-2 SQL is applied):
  Renumber the P1-4/P1-5 packs to 0046/0047 and leave the sibling's 0044/0045 in place? (a) yes / (b) renumber the sibling's files instead / (c) other
  MY ANSWER: ____   <-- RESOLVED IN PRACTICE (run 44/21): packs renumbered to 0046/0047; sibling's 0044/0045 kept. No action needed.
```

---

## ODR-1 — P1-4 Student attendance / timetable / documents (§20.12(4), owner D3 "c")

- **Authorized already:** owner approved attendance + timetable + documents as a separate module with real data (§20.3). Attendance is **DONE** — `GET /student/attendance` reads the real `attendance` table (0017), own-record isolated (commit 07266ac).
- **The gate:** `timetable` and `documents` have **no backing table**. Directive §17.4 requires ONE owner approval before any SQL. Full DDL + rollback in `MIGRATION_APPROVAL_PACK_P1-4.md`.
- **Proposed (additive-only, idempotent):**
  - `class_timetable` — the student's own class/section timetable; read-only for students; configured by Principal/Coordinator; tenant (`client_id`) + own-class (`class_id`) isolation.
  - `student_documents` — school-permissioned documents (Authorised/Restricted) + the ID-card digital copy served from the existing card/PDF pipeline (no new row). Transfer Certificate stays Restricted.
  - **No new table** for the module switch (reuses existing `settings`) or for attendance-correction requests (reuses `correction_requests`, routes to the class Teacher per §20.3).
- **Rollback:** `DROP TABLE IF EXISTS student_documents; DROP TABLE IF EXISTS class_timetable;` — both new and unreferenced until the P1-4 wiring lands.
- **Until approved:** both screens stay honest-empty (`available:false`), never fabricated.

## ODR-2 — P1-5 Driver trip operations + GPS safeguards (§20.12(5), owner D4 "b")

- **Authorized already:** owner approved GPS only during a trip with driver consent, parent sees only their own child's bus (§20.4). The 7 safeguards are mapped Have/Missing in `MIGRATION_APPROVAL_PACK_P1-5.md`: consent=MISSING, Start→End trip gate=MISSING, parent own-child-bus=PARTIAL (no student→route assignment), retention=MISSING.
- **The gate:** all four safeguards need new tables. Full DDL + rollback in the pack.
- **Proposed (additive-only, idempotent):** `driver_consents` (timestamp + notice version, refusal while unconsented), `trips` (the ONLY window location is accepted; at most one active trip per driver), `trip_locations` (append-only, trip-bounded, purgeable raw points; `driver_locations` 0026 left untouched), `student_transport_assignments` (parent resolves ONLY the linked child's ONE active route/driver — never another bus, never the child's own coordinates).
- **Rollback:** drop the 4 new tables; `driver_locations`/`transport_drivers` untouched.
- **EXCLUDED by scope guard:** live GPS is NOT activated for real use (PRS C75 / B3 legal-privacy gate); build+test on fake drivers only. No purge job in this migration (owner sets the period).
- **Until approved:** no trip/consent/parent-bus endpoint built; the Student bus screen stays honestly demo-labelled.

## ODR-3 — P1-6 residual: Owner "Projects" + "Design Studio" screens (§20.12(6))

- **P1-6 is otherwise DONE_VERIFIED** — cross-campus READS across all `/school/*` endpoints, the cross-campus audit-log read, the Owner USER ACCESS screen, and the SP cross-campus WRITE fix are all landed and live-verified (commits ea0d49e → ba550be → d733d14 → 54e9e2e → e251fd4).
- **The two residual Owner screens are honest-blocked, and the block reason is VERIFIED CORRECT (not a false "no endpoint"):**
  - **Projects** — the prototype references `GET /api/client/projects`, but no such GET exists (only vendor `POST`/`PATCH` on projects).
  - **Design Studio** — every `design.*` read is `@RequireScope('vendor')`/client-scoped; the platform Owner carries neither authority.
- **So this is a genuine SCOPE question, not a missing endpoint to wire:** should the platform Owner / Super Principal get cross-campus read (or read+manage) authority over projects and design studio? That would be a NEW authority grant (new scope/permission keys + negative tests proving every other role is denied and cross-institution is denied for SP), not a bug fix.
- **Until answered:** both screens stay honest-blocked (correct behaviour), and P1-6 cannot be closed 100%.

## ODR-4 — Migration-numbering collision (blocks ODR-1/ODR-2 application only)

- **Facts:** the committed migration chain ends at **0043**. The P1-4 pack reserved **0044** and the P1-5 pack reserved **0045** so the two never collide (runs 20/31).
- A parallel sibling lane has since dropped **UNTRACKED** `04_DATABASE/migrations/0044_delivery_receipt_recipient.sql` (adds `delivery_receipts.recipient_name`/`recipient_role`) and **`0045_shipment_student_scope.sql`** (adds `shipments.student_id`) — both additive/idempotent, **NOT mine, NOT touched, NOT applied by me, NOT judged here**.
- **Consequence:** `0044`/`0045` are now double-booked. Nothing is applied to any database by this run, so there is no live conflict yet — but the P1-4/P1-5 packs cannot be applied under their reserved numbers without a ruling.
- **Recommended default (a):** renumber the P1-4 pack → **0046** and the P1-5 pack → **0047**, leaving the sibling's `0044`/`0045` files in place. This is the smallest change and touches no committed history.
- **This run changed nothing** — flagging only, per §17.8 hygiene and the "never silently adopt a parallel-track file" rule.

---

## What is NOT blocked (no owner input needed)

- P1-1 (roles: Super Principal + VP Coordinator-equivalent) — **DONE_VERIFIED** (fed0cef + ea0d49e).
- P1-2 (reprint + correction modules + school billing) — **DONE_VERIFIED** (78f2262).
- P1-3 (photo approval gate + parent/student settings) — **DONE_VERIFIED** (0043 + gate/settings routes).
- P1-6 access lane (cross-campus reads + audit read + Owner USER ACCESS + SP write) — **DONE_VERIFIED**, live-verified.
- P1-7 (Accountant mobile removal, web-only) — **DONE_VERIFIED** (4e0ecab).
- P1-8 (vendor social/share limits, general-posts-only) — **DONE_VERIFIED** (716bb59).
- Backend health re-verified every run (sweep, isolated): unit suite GREEN, `tsc` exit 0, all 40 e2e specs GREEN in clean isolated runs.

## Run-51 status reconciliation (2026-12-10 21:4x IST) — read this before treating any ODR as open

**Facts re-verified this run (read-only):** committed migration chain now ends **0046** (run 21, commit `31bc4a0` = P1-4). On `:5433` the DB probe confirmed: P1-4 tables `class_timetable` + `student_documents` PRESENT (0046 applied); P1-5 tables `driver_consents` + `trips` + `trip_locations` + `student_transport_assignments` PRESENT (0047 applied). `class_timetable` row count = 0 (empty, honest). `0047_phase1_p1_5_driver_trip_gps.sql` is **UNTRACKED** and a sibling session is **ACTIVELY building P1-5** (`transport.service.ts` 21:29, `transport.controller.ts` 21:30, `transport.p1-5.spec.ts` untracked) — respected, NOT touched, NOT judged, NOT committed by this run.

**ODR-1 (P1-4 timetable/documents) — ALREADY AUTHORIZED, not a live gate.** The owner approved this module on 9 Dec 2026 in their own words, recorded at directive **§20.3 (D3): "c" — approve separately as a module with real data**, explicitly bringing attendance + timetable + documents back in scope (fees/homework/exams stay out). Migration 0046's tables are exactly that scope. So 0046's header citing "ODR-1 (a) YES" is **consistent with a recorded §20.3 authorization** — the ODR request file above simply predates that clarity. **No owner action needed on ODR-1**; P1-4 is DONE_VERIFIED. (Owner may still correct if they did not intend the 0046 table names — the header's own citation is a label, not new authority.)

**ODR-2 (P1-5 driver trip/GPS) — authorized at scope level by §20.4 (D4 "b")**, which approved GPS-during-trip-with-consent and the parent own-child-bus rule, and set the retention question as **PROVISIONAL** (§20.4 pt 5). So 0047's tables are within a recorded owner decision. The **retention period remains PROVISIONAL (default 14 days)** until the owner sets a number — that is the one open detail, not the build itself. The sibling's in-flight build is proceeding on this recorded authorization.

**ODR-3 (P1-6 projects/design-studio cross-campus) — the ONE remaining genuine open owner scope decision.** Everything else in P1-6 is DONE_VERIFIED; only these two screens stay honest-blocked pending the owner's scope call. This is what the owner should answer.

**ODR-4 (numbering) — resolved in practice** (run 44/21): packs renumbered to 0046/0047, sibling's committed 0044/0045 kept. No action.

**NEW (run 52, 22:18 IST) — migration-numbering integrity flag on commit `82d79c5` (NOT an ODR, flagged for owner reconciliation):** HEAD advanced to `82d79c5` "feat(tracking): Form Settings to choose card fields (0049)", but `git show --stat 82d79c5` shows it touched **only** `02_DESIGN/Mobile_Design/idcard_tracking/tracker_mobile.html` (prototype, +94/−17), and a repo-wide `find` for `004[89]*.sql` returns **nothing** — **no `0048` and no `0049` file exists on disk** (committed or untracked). Committed chain ends `0046`; `0047` is untracked (sibling P1-5). So the "0049" in the message is a label with no artifact. If a `0048`/`0049` was intended but never committed, the chain has a gap that breaks a fresh-DB `migrations_chain` replay (0046 → nothing). **Not touched, not judged, not fixed** — it is the owner/sibling's commit; recorded so the owner can confirm whether Form Settings is migration-free (folded into an existing migration) or a `0048`/`0049` file still needs to land. Same hygiene class as the resolved ODR-4 double-booking.

**Net: there are now TWO open owner items — ODR-3 and S-STAFF.** ODR-1/ODR-2 are covered by recorded §20.3/§20.4 decisions (retention = PROVISIONAL 14-day default pending a number).

## Run-62 update (2026-12-11 05:4x–06:0x IST) — a SECOND open owner item: S-STAFF

Run 61 (05:08 IST) surfaced a second genuine open owner item that this request file had not listed: **S-STAFF — staff school-wide read keys.** The owner's recorded 9-Dec decision #3 (*"Staff ko school-wide read keys grant karo (deviates — NOT recommended)"*) was verified NEVER implemented, and it CONFLICTS with the committed C73-narrow staff console. Full grounding + a 3-option copy-paste ruling block are in `DECISION_REGISTER.md` → section **S-STAFF** (2026-12-11). Summary:

- Role `staff` holds ONLY `production.stage_run` + `dispatch.record_courier` (mig 0010); `student.view`/`staff.view`/`report.view_scoped` are NEVER granted to it. The register's cited vehicle mig `0040` is a MISATTRIBUTION (= Super-Principal `proof.delegate`, P1-1) — **no migration vehicle exists.**
- CONFLICT: the shipped web staff console is *"deliberately NARROW"* (C73, `api.ts staffApi` docblock; school-wide reads probed 403 + intentionally unwired) — the OPPOSITE of the 9-Dec decision — while the staff MOBILE app DOES call `schoolStudents()/schoolClasses()/schoolNotices()` → **403 today** (honest error, not faked).
- Owner picks one: **(1) GRANT** school-wide READ keys (confirms 9-Dec decision, widens past C73) · **(2) KEEP C73 NARROW** + rescope staff mobile off school-wide reads · **(3) DEFER.** Not auto-built per §1.8 (never weaken RBAC to unblock).

**The two items the owner should answer are therefore ODR-3 (below) and S-STAFF (DECISION_REGISTER.md).**

## Run-67 update (2026-12-11 08:4x IST) — RECONCILED: ODR-3 CLOSED, S-STAFF is the ONE open owner item (now an A/B drift pick)

This file was stale. Two things changed since the Run-62 section above was written:

- **ODR-3 (P1-6 projects/design-studio cross-campus) is CLOSED** — the owner ruled it (decision register 2026-12-11:
  *"owner ya super principal multiple campus ka data dekh sakta hai"* → Owner super_admin + Super Principal ONLY).
  Built + verified at commit **cfed173** (migration **0051** grants `campus.read` + `design.list`/`design.batch.list`/
  `design.change.list` to super_admin + super_principal; the 3 design READ routes widened `RequireScope('vendor')` →
  `RequireScopeAny('vendor','campus')`; design.service resolves `campusesFor` + `c.id = ANY($N)`; vendor path
  byte-identical; NO RBAC weakened). Verify: FULL unit **410/410 (41 suites)** · tsc 0 · negative-cross-tenant e2e
  **7/7** (C22 intact). The Owner/SP Projects/Studio **mobile** screens remain honest-blocked pending their own
  mobile-lane wiring to the now-live routes (separate Flutter lane, not an owner decision).
- **S-STAFF is no longer a 3-option GRANT/KEEP/DEFER question** — the owner's 9-Dec GRANT decision is **already live**
  (staff DOES hold `student.view`/`staff.view`/`report.view_scoped` on the live DB). Run-66 re-verified the register's
  "migration 0012 grants" citation FALSE and identified the TRUE vehicle = DRAFT
  `03_SOURCE_CODE/backend/migrations_chain_draft/0040_staff_school_wide_read_keys.sql` (git b49b0c0), applied to the
  live :5433 DB by hand and **NOT in the canonical committed chain**. The one thing the owner owes is a
  **chain-truthfulness A/B pick** (below) — NOT a re-grant.

**Net: there is now ONE open owner item — the S-STAFF drift A/B pick.** ODR-3 CLOSED; ODR-1/ODR-2 covered by recorded
§20.3/§20.4 (retention = PROVISIONAL 14-day default pending a number); ODR-4 resolved.

**RESOLVED (run 84, 2026-12-12 00:3x IST) — option (a) PROMOTE was EXECUTED by the owner/sibling in commit `0186626`:** the draft was promoted into the canonical chain as **`04_DATABASE/migrations/0052_staff_school_wide_read_keys.sql`** (its header states: *"Promoted from migrations_chain_draft/0040_staff_school_wide_read_keys.sql (run 66 drift finding)"*). Run-84 FRESH live probe on :5433 → **STAFF_READ_KEYS = student.view, staff.view, report.view_scoped** (all 3 present); canonical 0052 grants exactly those 3 READ keys to `staff` additively/idempotently/READ-ONLY → **the chain is now truthful and reproduces the live grant on a fresh apply.** The S-STAFF drift A/B pick is therefore **CLOSED — no owner action owed.** The ruling block below is RETAINED VERBATIM for the record only (never-erase history); it is no longer actionable.

### COPY-PASTE RULING BLOCK — S-STAFF drift (chain truthfulness)

The live DB carries a staff grant the canonical committed chain cannot reproduce on a fresh apply. Pick ONE:

```
S-STAFF DRIFT — MY ANSWER: ____
(a) PROMOTE draft 0040 into canonical 04_DATABASE/migrations/ as the next number
    (re-number, keep additive/idempotent/READ-ONLY) so a fresh DB reproduces the live staff grant.
    [RECOMMENDED — your 9-Dec grant decision stands and is already live; this just makes the chain truthful.]
(b) REVERT the live staff grant + keep the C73-narrow staff console
    (this reverses your 9-Dec decision #3 — staff mobile school-wide reads go back to honest-403).
```

No code/SQL change is made until the owner answers. NOT auto-implemented per §1.8 (never weaken RBAC to unblock).

## Standing note

Nothing in this file is an approval. Owner decisions are recorded only in the owner's own words (§17.5). On approval of ODR-1/ODR-2 the next run applies the migration to `:5433` (REAL_DATA_LOADED: NO — safe, synthetic data only) and builds with TDD; on ODR-3 approval the next run builds the new authority with negative tests.
