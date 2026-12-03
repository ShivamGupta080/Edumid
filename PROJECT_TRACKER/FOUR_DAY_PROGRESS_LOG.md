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
