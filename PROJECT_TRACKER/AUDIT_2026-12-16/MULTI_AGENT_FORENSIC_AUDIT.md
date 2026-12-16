# MULTI-AGENT FORENSIC AUDIT — EdumID
**Date:** 2026-12-16 (IST) · **Priority:** CRITICAL · **Mode:** Read-only investigation (Phases A–D complete)
**Auditor:** Hermes Agent · **Repo:** D:/EDUMID (origin: github.com/ShivamGupta080/Edumid.git)
**Principle:** No agent silently erases/overwrites/downgrades another agent's approved implementation.

---

## 1. Scope & evidence base
Every claim below is backed by a live command result captured 2026-12-16 (SHAs, timestamps, counts). No evidence was invented; where evidence is unavailable the limitation is stated (see §5).

## 2. Phase A — Git forensic inventory

| Item | Value | Evidence |
|---|---|---|
| Total commits (all refs) | 1,059 | `git rev-list --all --count` |
| Local branches | 23 | `git for-each-ref refs/heads/` |
| Worktrees | 8 | `git worktree list` |
| Stashes | 1 | `git stash list` |
| origin/main tip | `fc3abdd` (2026-12-15 12:39 IST) | `git rev-parse origin/main` |
| Merges into main | 4 | `git log --merges` (`22c4b9a`, `686bcc7`, `5fa1055`, …) |
| Real feature reverts | 1 | `c5135a6` (see §2.1) |
| Detached-HEAD worktrees | 3 | `_edumid_wt_fresh`(d08a44a), `_edumid_wt_rbac`(64b9be3), `edumid-fw-deploy`(130106c) |

### 2.1 Confirmed revert chain (reference-dashboard integration)
| Commit | Time (IST) | Message |
|---|---|---|
| `b1274e0` | 2026-11-22 21:40 | Integrate reference-style dashboard into Principal app `/principal` screen (FEATURE) |
| `6d95753` | 2026-11-22 21:48 | Restore Principal dashboard options lost in reference-style integration (PARTIAL RESTORE) |
| `c5135a6` | 2026-11-22 21:53 | Restore Principal prototype to old version (revert reference-dashboard integration) (FULL REVERT) |

`c5135a6` (author: Shivam gupta) — 6 files, **+34/−145**: rolled back `principal_app_prototype.html` and deleted `principal_dashboard_reference_*.png` + `principal_dashboard_full_*.png`. **Current `principal_app_prototype.html` (HEAD) contains NO reference-dashboard integration** (only generic "reference"/"Preferences" strings) → the feature is currently ABSENT (revert held).

### 2.2 Branch divergence vs origin/main (two-dot counts)
| Branch | Ahead | Behind | Interpretation |
|---|---|---|---|
| main | 1 | 0 | `68c16fe` (SP fix) un-pushed |
| feat/vcard-public-design | 0 | 71 | vcard work NOT in origin/main |
| feat/notice-compose-full-target | 76 | 49 | un-merged feature work |
| feat/driver-live-history | 6 | 99 | un-merged |
| feat/principal-class-scope | 0 | 95 | un-merged |

## 3. Phase B — Deployment audit summary (detail in DEPLOYMENT_HISTORY_AUDIT.md)
- 3 Railway services online: backend `edumid` (deploy `e9a14295`, SUCCESS 2026-12-16 00:57), `edumid-flutter-web` (deploy `80a8566e`, SUCCESS 2026-12-16 10:16), `edumid-web` console (deploy `a50f3338`).
- All deploys are **`railway up` local uploads** (per repo convention) → **no git SHA is recorded per deployment** (limitation, §5).
- **Prod DB migrations reach `0065_bulk_import`** (id=68, applied 2026-12-15 13:27) — see §4.

## 4. Phase C — CRITICAL finding: migration chain divergence
| Location | Migrations present |
|---|---|
| **Prod DB (pgmigrations, read-only probe)** | …`0059_vendor_staff_bundle` … `0060_vp_proof_approve_regrant`, `0061_notices_targeting`, `0062_notice_attachments`, `0063_notice_push_voice`, `0064_access_manage_permission`, `0065_bulk_import` |
| **origin/main committed tree** | ends at `0059_vp_proof_approve_regrant.sql` — **NO 0060–0065 files** |
| **Any git ref (all branches/worktrees)** | **NONE** — `git log --all` finds no commit adding `0060_*`…`0065_*`; no worktree has the files |

**Consequence:** migrations `0060–0065` exist ONLY in the prod database (applied), never in version control. `origin/main` cannot reproduce the prod schema. A fresh deploy from `origin/main` would MISS these six migrations → runtime 500s (the known "code w/o migrations" failure mode) and a silent DB downgrade.

### 4.1 `fc3abdd` commit-vs-tree mismatch
`fc3abdd` message: *"feat(vp): delegated access governance — migration 0064 access.manage + VP/Coordinator delegation gate"* — but **no `0064_*` file exists in `origin/main` tree**. The migration referenced by the commit message was never committed (prod has it applied as `0064_access_manage_permission`, id=67, applied 2026-12-15 01:42).

### 4.2 Duplicate migration numbers in origin/main
- `0058_notices_targeting.sql` **and** `0058_rbac_master_audit_grants.sql`
- `0059_vendor_staff_bundle.sql` **and** `0059_vp_proof_approve_regrant.sql`
A number-keyed migration runner would skip/conflict one of each pair on a fresh apply.

## 5. Phase D — Multi-agent collision evidence (detail in GIT_COLLISION_REPORT.md)
- **Active branch switching in the shared main checkout `D:/EDUMID`:** observed branch change 3× within ~10 min — `feat/vcard-public-design` (session snapshot) → `feat/notice-compose-full-target` (`git branch -avv`) → `feat/web-fabric-card-designer` (`git branch --show-current`, HEAD `1e61c64` 2026-12-16 10:39). Another agent/process is operating the shared checkout concurrently.
- **Uncommitted in-flight security work at risk:** `teacher.controller.ts` (D-74 permission gates) + `photos.service.ts`/`templates.service.ts`/`photos.service.spec.ts` (`assertVendorSide` guards) + comment-only `school-data.service.ts` — 5 backend source files **modified, uncommitted** in `D:/EDUMID` (9 `M` total incl. 4 docs/lock).
- 132 untracked files (~20 diagnostic `_probe_*.js`/`_audit_*.js` in backend/) — `git clean -fd` would destroy both the probes and any uncommitted report dropped in-tree.
- 3 detached-HEAD worktrees: work there is not branch-anchored.

## 6. Confidence & limitations
- Confidence HIGH where a live command produced the exact value; MEDIUM where inferred.
- **Limitation (important):** `railway up` deploys do not record a git SHA, so the exact commit behind each deployment is NOT provable from Railway alone (only from build provenance). No Hostinger VPS/PM2/systemd active deploy was found; Railway is the authoritative deploy path (Dockerfile per service; `DEPLOYMENT_REQUEST_2026-12-12.md` + `Phase0/13_Deployment_Strategy.md` exist).

---

# §7 REFRESH — 2026-12-16 15:25 IST (state after run-185 / D-98)

The audit above was captured at 10:44 IST. The repo moved **four times** since then in the same shared checkout. Every number below is a fresh command result from this pass; the original sections are kept unedited so the drift is visible.

| Item | 10:44 IST | 15:25 IST (now) | Command |
|---|---|---|---|
| HEAD | `1e61c64` (fabric component) | **`ed668ed`** `docs(tracker): run-185 bookkeeping — D-98 DONE_VERIFIED (da28c0c)…` 2026-12-16 15:19:58 | `git log -1` |
| Branch | `feat/web-fabric-card-designer` | same | `git branch --show-current` |
| origin/main tip | `fc3abdd` (12-15 12:39) | **unchanged** `fc3abdd` | `git rev-parse origin/main` |
| Ahead / behind main | — | **93 / 49** | `git rev-list --count origin/main..HEAD` |
| Commits (all refs) | 1,059 | **1,081** | `git rev-list --all --count` |
| Local branches | 23 | **24** | `git for-each-ref refs/heads` |
| Worktrees | 8 | **8** (2 new since: `_edumid_wt_auth`, `edumid-be-deploy`; 1 `wt_pr21`) | `git worktree list` |
| Stashes | 1 | 1 (`wip-tracker-docs-before-rbac-branch`) | `git stash list` |
| Untracked files in `D:/EDUMID` | 132 | **128** | `git status --short` |
| Tracked dirty files | 9 (`M` ×5 source + 4 docs/lock) | **2** (`reprint.service.ts`, `M8_PERFORMANCE_BENCHMARK.md`) | `git status --short` |

## 7.1 What changed — the in-flight work was COMMITTED, not lost
The single biggest risk in the 10:44 report (§5, register item #5: "D-74 + vendor guards uncommitted") **no longer exists**. The security sweep landed as commits:

| Defect | Commit | Subject |
|---|---|---|
| D-95 | `8da9fdb` | refuse school-side callers on the vendor-only photos/templates surface |
| D-96 | `43cac39` | refuse school-side callers on the vendor console's card/template surface |
| D-97 | `c56913a` | gate the delegation ledger and revoke door to the grantor roles |
| D-74 | `ace253f` | permission-gate the teacher console's school-wide reads |
| D-98 | `da28c0c` | gate the orders print pipeline to vendor-side callers, quote door to the Principal set |
| — | `63cce46` | `chore(design)`: remove the teacher web console prototype (owner-approved in chat today) |

Verification for `ace253f` (this pass): `tsc --noEmit` **0** · full unit **61 suites / 694 tests PASSED** · `test/teacher.e2e-spec.ts` **28/28** · `test/school-delegations-access.e2e-spec.ts` **3/3**.

## 7.2 The work is now VISIBLE but UNMERGED and UNDEPLOYED
`feat/web-fabric-card-designer` was pushed to `origin` for the first time this pass (it had **no remote ref** before — 93 commits existed only on this machine). **PR #4** is open: `github.com/ShivamGupta080/Edumid/pull/4`, base `main`, **93 commits / 147 files**, GitHub reports **`mergeable: CONFLICTING`** (the branch is 49 behind `main`).

Consequence: the six security fixes above are **on GitHub but not in `main` and not on production**. Until PR #4 merges and a deploy follows, the shipped prod build keeps the old, un-gated behaviour.

## 7.3 NEW CRITICAL finding — this branch's tree DELETES three migrations that `main` has
```
git diff --name-status origin/main HEAD -- 04_DATABASE/migrations/
D  04_DATABASE/migrations/0058_notices_targeting.sql
D  04_DATABASE/migrations/0058_rbac_master_audit_grants.sql
D  04_DATABASE/migrations/0059_vendor_staff_bundle.sql
```
These three files exist in `origin/main` (added by `cd0eefa`, `5acf570`, `7756e82`) but are **absent from this branch's tree**. They were never on the branch — `git merge-base` is `da11164` (run 160, 2026-12-14), which predates all three, so this is branch age, not a malicious deletion. **But** the checked-out working tree IS the deploy source for `railway up`, so a deploy made from this branch today would ship a migration directory missing three files that prod already has applied. A normal merge of `main` restores them (additive on main's side); a direct deploy does not.

## 7.4 Migration reality at HEAD (corrects §4.2's duplicate list)
- HEAD's migration directory ends at `0059_vp_proof_approve_regrant.sql` — **61 `.sql` files**, and `0060`…`0065` are still in **no git ref at all** (`git log --all --diff-filter=A -- '04_DATABASE/migrations/006[0-9]*'` = empty). §4 and §4.1 stand.
- Duplicate **prefixes at HEAD** are `0032`, `0033`, `0036` (×2 each) — **not** `0058`/`0059`. §4.2's `0058`×2 / `0059`×2 duplication is real but lives in **`origin/main` only**, because this branch does not carry those files (§7.3). Both statements are true of different trees; read them together.

## 7.5 Active lane observed DURING this pass
`reprint.service.ts` went dirty mid-session and `da28c0c`/`ed668ed` landed while this refresh was being written → a parallel cron lane (run 185, D-99 reprint) is editing `D:/EDUMID` right now. This refresh touched only documentation and committed with explicit pathspecs.
