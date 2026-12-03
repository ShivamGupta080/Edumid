# EdumID — Four-Day Progress Log (durable checkpoint)

> Append after every meaningful unit. Reload on context/session interruption and continue from the last checkpoint.

## Checkpoint — 2026-12-02 ~21:20 IST (Cycle 01 · P-111→114 done)

- **Cycle:** 01 · **Phase:** Principal, M1 · **State:** IMPLEMENTING (4 tasks done, all VERIFIED).
- **Done:** durable system + §23 prototype-first mandate + traceability matrix (49 screens + 18 roles inventoried); **P-111** complaints reopen + escalated 400 fix; **P-112** teacher class assignment `PATCH /school/teachers/:id/classes`; **P-113** honest blocked-state assign-role (C73) + assign-subject (no model); **P-114** notices per-item read/unread + `PATCH /school/notices/:id/read`.
- **Commits:** `c9c066e` (P-111) · `40132cb` (P-112) · `abbc3c8` (P-113) · `f683a90` (P-114) · `0ccac6a` (prior). **Backend tests:** 11/11 jest (3 specs). **tsc clean, flutter analyze 0 errors** on every change.
- **Next:** P-115 formset Save/Required/Show (honest disposition — likely blocked, no form-definition write path) → P-121 students.
- **Blockers:** B4 (Postgres) — unit tests pass without DB; DB-dependent verification still blocked. OD-8/C73 (assign-role) + subject-model (assign-subject) deferred with reason.
- **Git:** HEAD `f683a90`; owner work untouched (only my files staged/committed).

## Non-finality
Checkpoint is durable state; work continues. No task is marked complete without its recorded evidence + tests.

## Checkpoint — 2026-12-03 ~00:30 IST (Cycle 02 · B4 RESOLVED)

- **B4 (Postgres) — RESOLVED.** Root cause: `pg_ctl start` spawns the postmaster with an env/working-dir that breaks the **child backend's DLL resolution** (postmaster reaches "ready"; the FIRST connection's child dies `0xC0000142` and the cluster shuts down). NOT a data issue, NOT VC-runtime version mismatch (postmaster loads 14.38 fine), NOT Defender, NOT config. **Fix: start via direct `postgres.exe`** (`postgres.exe -D <pgdata> -p 5433`), never `pg_ctl`.
- **Verified end-to-end:** `data` cluster on :5433 (fully migrated — users=4397, students=755, `payment_events` present); login `principal@demo.edumid` → accessToken; `GET /school/overview` → real school data; `GET /school/students` → real student rows; cluster survives repeated connections (no `0xC0000142`).
- **Durable recipe:** `C:/Users/shiva/AppData/Local/pg/start-pg.bat` + `start-pg.sh` (direct postgres.exe); `edumid-backend-e2e` skill §Start-the-DB updated with the B4 fix. Cleanup: test cluster `C:/edumid_pgtest` (diagnostic) stopped; `pgdata` cluster stopped; `data` cluster is the active one.
- **Backend :3000** (PID 7888) now serves real DB-backed data (was 500 on DB routes before B4).
- **Next:** P-115 formset Save/Required/Show → P-121 students. With B4 resolved, DB-backed verification (e2e, API-200 proofs) is now possible.

## Process correction — owner directive (2026-12-03 ~06:00 IST)

- **Owner directive (this session):** enforce Superpowers process skills for ALL remaining development; TDD for new implementation; systematic-debugging before nontrivial fixes; code review before marking substantial implementation VERIFIED; verification-before-completion for acceptance; domain EdumID skills alongside; record invocations/task-ids/timestamps/test-results/review-findings; never claim a skill invoked without actual invocation; never VERIFY on compilation alone; audit previously-completed work retrospectively (no retroactive TDD claims).
- **Skill-usage audit (state.db, EDUMID sessions, 455 skill calls / 29 distinct):** during the build window (Dec 1–3) the process skills DROPPED — TDD last invoked 2026-11-30 (planning phase only), systematic-debugging 2026-11-25 (planning), writing-plans 2026-11-30; only verification-before-completion used (Dec 2 ×2). Domain skills carried the build (edumid-flutter-role-app, edumid-m3-prototype, edumid-governance, edumid-backend-e2e, edumid-progress-audit). Confirms the owner's finding verbatim.
- **Correction ACTIVATED:** this session invoked (recorded in state.db) superpowers:test-driven-development, systematic-debugging, requesting-code-review, verification-before-completion + edumid-progress-audit, edumid-governance, edumid-flutter-role-app. All remaining development uses them.
- **State (re-verified live; a parallel track advanced the repo mid-session):** HEAD moved `662c120` → `37f6fe7` ("P-501 Owner VERIFIED") while inspecting — the parallel track marked P-501 VERIFIED. Current active task = **P-601 Vendor (Cycle 38–40)**, the next implementation task. P-501 retrospective audit (rule 10): flutter analyze **0 errors / 0 issues in `owner/` files** (3 warnings are sibling parent/student lints, not P-501); code-review subagent `deleg_1b8f5c0d` dispatched on `9217dbc..662c120` (rule 4).
- **P-601 TDD status:** NO RED-GREEN evidence yet (task not started; `lib/vendor/` holds only `vendor_theme.dart`; vendor roles route to the field-staff RosterScreen). TDD will be applied to P-601's new behavior (jest spec first for any new backend endpoint; Dart unit tests for new pure logic); the UI-port verification follows the repo's established analyze + endpoint-probe convention.

## P-501 retrospective audit + fix (2026-12-03 ~06:20 IST) — requesting-code-review

- **Retrospective code review (rules 4/10)** of P-501's `9217dbc..662c120` (delegated reviewer `deleg_1b8f5c0d`): **0 Critical, 4 Important, 3 Minor; assessment `changes_required`.** The parallel track had marked P-501 VERIFIED on "analyze 0 errors" alone — this audit shows that was premature (rule 9: VERIFIED ≠ compilation-only).
- **Important fixed this session (TDD, rule 2):**
  1. **Home dashboard fabricated metrics** from hardcoded `OData` sample while endpoints were LIVE → new pure `lib/owner/owner_home_metrics.dart` (`OwnerHomeMetrics.from`) derives every count from live rows; Home `_load()` now aggregates the live reads (schoolProofs/Complaints/ReprintRequests/clientShipments/clientOrders/schoolStaff/transportDrivers/catalog/schoolNotices + schoolOverview + attendanceSummary) each in its own try/catch. Non-derivable metrics (withoutPhoto, dataIncomplete, weekly attendance trend, per-order stage %) render an honest `—`/note instead of a fabricated number.
  2. **Silent `?? OData.*` fallback masking empty live data removed** — an empty backend now renders 0, never a sample count (asserted by test).
  3. **Dead `onTap: () {}` on teacher/staff rows** → `onTap: null` + `_ListRow` no longer shows a chevron when not navigable (no fake drill-in affordance).
- **TDD evidence (RED→GREEN):** `test/owner_home_metrics_test.dart` (5 tests) written FIRST; RED = feature-missing + a real null-cast bug the test caught in the empty-attendance path; implemented; GREEN. Full mobile suite **9/9 pass** (5 mine + 4 student_record).
- **Verification (rule 5):** flutter analyze **0 errors**; **0 warnings in owner files** (3 warnings are pre-existing sibling parent/student lints, unchanged). All endpoint signatures confirmed real.
- **Not claimed:** on-device runtime rendering (no emulator this session) — fixes verified at code+logic level via unit test + analyze.
- **Minor (noted for later, per skill):** placeholder `_SnapTile` no-op tap (~:192); dead sample socialPosts/pupdates data in owner_data.dart:371-377; blocked-reason dialogs reuse raw exception strings.
- **Commit:** owner_screens.dart + owner_home_metrics.dart + owner_home_metrics_test.dart + this log. P-601 Vendor TDD is next.

## P-601 retrospective audit + fix (2026-12-03 ~07:10 IST) — requesting-code-review

- **Retrospective code review (rules 4/10)** of P-601's `3ce27b7..9878f4e` (delegated reviewer `deleg_45de5603`): **1 Critical, 2 Important, 3 Minor; assessment `changes_required`.** The parallel track had marked P-601 VERIFIED (`d31a50b`) without the process discipline — audit shows it was premature in parts (rule 9).
- **Independent verification (mine):** all 6 `api.dart` vendor methods real + routed to the claimed endpoints with `@RequireScope('vendor')` (`GET /clients` clients.controller.ts:13, `GET/PATCH /clients/:id/students[/:studentId]` students.controller.ts:14/27, `GET .../students/roster-counts` :41, `GET /notifications` notifications.controller.ts:49, `POST /notifications/:id/read` :55); `flutter analyze lib/vendor` **0 errors / 0 warnings** (63 info-only style lints); collect `_submit()` is a real PATCH persist (awaits `vendorUpdateStudent`, honest success/failure snackbars).
- **Critical fixed:** Social/Recognition screen presented **fabricated metrics** (`12,400 Est. reach`, `0 Shares`, `$batches`) as live with **no DemoBanner** — the exact P-501 pattern. Added a `DemoBanner` + replaced the KPIs with honest `—` (no endpoint derives shares/reach/batches); `vendor_app.dart` appbar subtitle `'0 shares · 12,400 reach'` → `'Sample data — no share endpoint'`.
- **Important #1 fixed (real capability hidden):** Sync honest-block claimed `POST /sync/students` was client-scoped — but it is `@RequireScope('vendor')` and purpose-built for this role (sync.controller.ts:21-23). Wired the Sync-centre button to the real `SyncService(api, LocalDb.instance).syncNow(clientId)` (pushes via `api.syncStudents`), reporting the honest result ("Nothing offline to sync — collections PATCH the server directly"); home 'Sync Data' quick action now navigates to the students screen (where the real sync centre lives).
- **Important #2 fixed (claimed feature non-functional):** Class + status filter chips set `_classIdx`/`_statusIdx` but never read them — only the search query filtered. Extracted pure `filterRoster()` (`lib/vendor/vendor_roster_filter.dart`) and wired class (`class_id`, exact) + status (`status`, case-insensitive contains) into the rows filter.
- **Minor #1 fixed:** dead `onPressed: () {}` on Flip camera + Flash (mock capture) → `onPressed: null`. **Minor #2 fixed:** collect Class dropdown used hardcoded Class 6–12 → now live `roster-counts` class names (static fallback only while unloaded). **Minor #3 deferred:** `api.dart:563` doc comment claims PATCH body includes `admission_no` but `UpdateStudentDto` omits it — `api.dart` is the parallel track's in-flight file, left untouched (noted for later).
- **TDD evidence (rule 2, RED→GREEN):** `test/vendor_roster_filter_test.dart` (10 tests) written FIRST for `filterRoster()` → RED (`Method not found: 'filterRoster'`) → implemented → GREEN. Full mobile suite **19/19 pass** (10 new + 9 prior).
- **Verification (rule 5):** `flutter analyze lib/vendor` **0 errors / 0 warnings**; 19/19 tests; endpoint signatures grep-verified against backend controllers.
- **Not claimed:** on-device runtime rendering (no emulator) — verified at code+logic level (unit test + analyze + endpoint grep). Parallel track's in-flight files (`role_router.dart`, `api.dart`) untouched; my diff is isolated to `lib/vendor/` + the new test + this log.
- **Commit:** vendor_app.dart + vendor_screens.dart + vendor_roster_filter.dart (new) + vendor_roster_filter_test.dart (new) + this log. P-701 Field (Operator) is the next audit — the parallel track marked it VERIFIED (`6a88e9a`) without the process discipline.
