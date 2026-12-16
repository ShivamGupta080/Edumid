# LOST IMPLEMENTATION REGISTER — EdumID
**Date:** 2026-12-16 · Status: AUDIT (recovery not executed; owner approval required)

| # | Feature | Original commit | Agent | Deployment evidence | Removal/missing since | Current status | Recovery possibility |
|---|---|---|---|---|---|---|---|
| 1 | Principal reference-style dashboard integration (`/principal` prototype) | `b1274e0` | Shivam gupta | Prototype only (not deployed to Flutter) | `c5135a6` (22 Nov, +34/−145 full revert) | **REVERTED** (absent from current prototype) | Recoverable via cherry-pick `b1274e0` — but revert looks INTENTIONAL; confirm with owner |
| 2 | Migrations `0060_vp_proof_approve_regrant` … `0065_bulk_import` (6 files) | **never committed** | (deploy path, unknown) | **Applied to PROD DB** (pgmigrations id 63–68) | never in git — `git log --all` = ∅ | **IMPLEMENTED_AND_LIVE but MISSING_FROM_REPO** (CRITICAL) | **Not recoverable from repo.** Only from prod DB reverse-engineering |
| 3 | Bulk-import feature (code: `bulk-import/*`) | `0ba102c`, `c32262d` | (branch) | prod DB has `0065_bulk_import` | not in `origin/main` (0 markers) | **IMPLEMENTED_NOT_MERGED_TO_MAIN**; migration prod-only | Code yes (branch `feat/web-fabric-card-designer`/`feat/notice-compose-full-target`); migration NO |
| 4 | VP/Coordinator delegated access governance | `fc3abdd` (claims mig 0064) | Shivam gupta | prod DB has `0064_access_manage_permission` (12-15 01:42) | no `0064_*` file in tree | **CONFIGURATION_ISSUE** (commit msg ≠ tree) | Migration from prod DB; code verify needed |
| 5 | D-74 teacher permission gates + vendor-side guards | (uncommitted) | sibling lane (in-flight) | not deployed yet | working tree only | **AT_RISK_OF_OVERWRITE** (uncommitted in `D:/EDUMID`) | Commit immediately to protect; else re-derivable |
| 6 | Migration chain integrity (0058×2, 0059×2) | — | — | fresh-apply risk | duplicate numbers in tree | **CONFIGURATION_ISSUE** | Renumber files |
| 7 | feat/vcard-public-design feature set | on `origin/feat/vcard-public-design` | (lane) | **LIVE** via flutter-web deploy `80a8566e` | not in `origin/main` (0 ahead / 71 behind) | **IMPLEMENTED_NOT_DEPLOYED-to-main** | Merge branch to main |
| 8 | Shared `D:/EDUMID` checkout stability | — | multiple | — | branch flip-flop observed | **MULTI_AGENT_COLLISION (active)** | Adopt worktree isolation per agent (see PROTOCOL) |
| 9 | Detached-HEAD worktrees (`_edumid_wt_fresh` d08a44a, `_edumid_wt_rbac` 64b9be3, `edumid-fw-deploy` 130106c) | — | — | — | detached (no branch anchor) | **AT_RISK** | Create branches; commit |
| 10 | Tracker docs stash (`wip-tracker-docs-before-rbac-branch`) | `stash@{0}` | (lane) | — | stashed | **RECOVERABLE** (not lost) | `git stash pop` |

**Classification legend:** IMPLEMENTED_AND_LIVE · IMPLEMENTED_NOT_DEPLOYED · REVERTED · OVERWRITTEN · PARTIALLY_RESTORED · FRONTEND_BACKEND_MISMATCH · CONFIGURATION_ISSUE · UNKNOWN · (added) MISSING_FROM_REPO / AT_RISK_OF_OVERWRITE / MULTI_AGENT_COLLISION.

## Verified NOT at risk — Form Settings / custom fields / Add Student / Add Teacher / Add Staff
Owner-asked follow-up (2026-12-16): these features are **committed and merged into `main` AND `origin/main`** (ancestor-verified) — they are NOT lost, NOT at risk, and are in the deployed source:

| Feature | Commit(s) | main | origin/main |
|---|---|---|---|
| Interactive Form Settings + settings-driven Add Student/Teacher/Staff forms | `bd8567c` | Y | Y |
| Form Settings field toggles (ID card: Blood/Father/Mother/Mobile/DOB/Addr/House/Class) | `82d79c5` | Y | Y |
| Backend `POST /forms` upsert (commerce.controller +9 / service +35) | `a8c2ce7` | Y | Y |
| Form-settings custom fields match prototype + mandatory photo picker | `d425038` | Y | Y |
| Prototype Form Settings screen (formset) + M3 Custom Fields | `ed1b503`,`edf3be6`,`a1f02bb` | Y | Y |
| AddClass (Add Student) section A–H + semester 1–17, merged | `5504e93`,`108cbcf`,`686bcc7`,`5fa1055` | Y | Y |

Files in `origin/main`: `principal_formsettings.dart`, `principal_forms.dart`, `principal_addclass.dart`, `principal_members.dart`, `principal_quick.dart`, `principal_quick_flows.dart`, `principal_roster.dart`; "Add Student/Teacher/Staff" labels present in `principal_app.dart`, `principal_home.dart`, `sp_app.dart`, `owner_screens.dart`, `school_app.dart`. Live-wiring verified (RUN 77 `0e3c22c`).

**Exception (genuinely not in main):** `0ba102c` shared Bulk-Upload wizard (student/teacher/staff, M3 Phase 1) — main=N, origin/main=N; only on `feat/web-fabric-card-designer` (HEAD) + prod-only `0065_bulk_import` migration.

## Highest risk
- **#2/#3 (migrations 0060–0065 prod-only, bulk-import not in origin/main):** origin/main does not represent prod. Next `railway up` of origin/main would silently drop six migrations and the bulk-import backend → production 500s and a **silent DB downgrade**.

---

# REFRESH — 2026-12-16 15:25 IST (after run-185 / D-98)

## Rows that CLOSED since the 10:44 capture
| # | Was | Now | Evidence |
|---|---|---|---|
| 5 | D-74 teacher gates + vendor guards **uncommitted** in `D:/EDUMID` (AT_RISK_OF_OVERWRITE) | **RECOVERED → COMMITTED.** D-95 `8da9fdb`, D-96 `43cac39`, D-97 `c56913a`, D-74 `ace253f`, D-98 `da28c0c` | `git log --oneline` on `feat/web-fabric-card-designer` |
| 5b | — | teacher web console prototype **deleted on owner instruction** `63cce46` (−219 lines; `grep` = 0 references before deleting) | this session, owner chat |

## New rows
| # | Feature | Commit | Status | Recovery possibility |
|---|---|---|---|---|
| 11 | **Migrations `0058_notices_targeting`, `0058_rbac_master_audit_grants`, `0059_vendor_staff_bundle` are ABSENT from this branch's tree** (present in `origin/main`) | `cd0eefa`, `5acf570`, `7756e82` (all main-only, after merge-base `da11164`) | **MISSING_FROM_BRANCH_TREE** (deploy-from-this-branch risk) | **Trivial:** `git checkout origin/main -- <3 paths>` on a recovery branch, or just merge `main` (additive) |
| 12 | D-95/D-96/D-97/D-74/D-98 security fixes | see above | **IMPLEMENTED_AND_PUSHED, NOT_MERGED_TO_MAIN, NOT_DEPLOYED** | Merge PR #4, then deploy — no archaeology needed |
| 13 | Fabric card designer (`1e61c64`,`a011750`,`12c745f`,`4d0ffcd`) | on branch | **IMPLEMENTED_NOT_DEPLOYED** | Merge PR #4; design spec still marked "Draft — awaiting approval" |
| 14 | Branch `feat/web-fabric-card-designer` had **no remote ref** until today | — | **RESOLVED** — pushed, PR #4 open (`mergeable: CONFLICTING`) | Resolve conflicts vs `main` (49 behind) |

## Still open (unchanged by this refresh)
- #2/#3/#4 — migrations `0060`–`0065` exist **only in the prod database**; still in no git ref (`git log --all --diff-filter=A -- '04_DATABASE/migrations/006[0-9]*'` = empty).
- #1 reference-dashboard revert (`c5135a6`) — owner decision still pending.
- #6 duplicate numbers — **corrected scope**: at HEAD the duplicate prefixes are `0032`, `0033`, `0036`; the `0058`×2 / `0059`×2 pair exists in **`origin/main`** and is not carried by this branch.
- #9 detached-HEAD worktrees — still 3 (`_edumid_wt_fresh`, `_edumid_wt_rbac`, `edumid-fw-deploy`).
- #10 stash — still present.
