# OWNER DECISIONS REQUIRED — EdumID
**Date:** 2026-12-16 · CRITICAL. These need explicit owner authorization before any merge/deploy/recovery.

| # | Decision | Why | Blocking |
|---|---|---|---|
| 1 | **Commit the in-flight D-74 + vendor-guard security work** (5 backend files, uncommitted in `D:/EDUMID`) | Prevents silent loss on next checkout/reset/clean | YES (loss risk now) |
| 2 | **Recover migrations 0060–0065 from prod DB into `origin/main`** | origin/main cannot reproduce prod; next `railway up` from origin/main silently downgrades the DB (6 migrations lost) | YES (highest risk) |
| 3 | **Reconcile duplicate migration numbers 0058×2 / 0059×2** | Fresh-apply is unreliable | YES |
| 4 | **Decide reference-dashboard integration (b1274e0 → c5135a6 revert)** — restore or keep reverted | The 22-Nov revert may be intended; confirm | No (informational) |
| 5 | **Merge vcard feature set into origin/main** | vcard is live via flutter-web but not in origin/main | No |
| 6 | **Branch the 3 detached-HEAD worktrees** (d08a44a/64b9be3/130106c) | Un-anchored work at risk | YES (loss risk) |
| 7 | **Adopt per-agent worktree isolation; stop switching branches in `D:/EDUMID`** | Live branch flip-flop observed (collision) | YES (prevent recurrence) |
| 8 | **Record source SHA on every `railway up` deploy** | Deployment→commit unprovable today | No |

## Immediate protective actions I can take with your go-ahead (no deploy, no migration, no merge)
1. `git add` + `git commit` the 5 backend security files + 4 doc/lock files (item #1).
2. `git branch` the 3 detached worktrees (item #6).
3. Write `PROJECT_TRACKER/DEPLOYMENT_HISTORY.md` ledger (item #8 groundwork).

## Explicitly NOT doing without approval (per the audit's safety rules)
`git reset --hard` · `git clean -fd` · `git push --force` · `git checkout .` · `git restore .` · branch deletion · history rewrite · **any `railway up`** · **any DB migration** · **any merge**.

---

# REFRESH — 2026-12-16 15:25 IST

## Closed since the 10:44 capture
| # | Was | Now |
|---|---|---|
| 1 | Commit the in-flight D-74 + vendor-guard work | ✅ **DONE** — `ace253f`, `8da9fdb`, `43cac39`, `c56913a`, `da28c0c`, plus `test/teacher.e2e-spec.ts` |
| — | teacher console prototype deletion | ✅ **DONE on your instruction** — `63cce46` (verified 0 references first) |
| — | branch had no remote ref (93 commits on one disk only) | ✅ **DONE** — pushed, **PR #4** open |
| 8 | Record SHA on every deploy | ⏳ groundwork done — `PROJECT_TRACKER/DEPLOYMENT_HISTORY.md` created |

## Still blocking, in priority order
| # | Decision | Why it blocks |
|---|---|---|
| A | **Resolve PR #4 conflicts** (merge `main` into `feat/web-fabric-card-designer`; 93 ahead / 49 behind, GitHub says CONFLICTING) | Five P1 authorization fixes (D-74/D-95/D-96/D-97/D-98) sit on GitHub, unmerged. The merge also restores the 3 migrations this branch's tree lacks |
| B | **Recover `0060`–`0065` into the repo** (from the prod DB) | `main` still cannot reproduce prod; a clean-DB deploy 500s. Highest structural risk and unchanged |
| C | **Authorize the deploy** after A + B | Prod currently predates all five security fixes — five hours of newer work unshipped |
| D | Duplicate migration numbers (`0058`×2, `0059`×2 in `main`; `0032`/`0033`/`0036`×2 at HEAD) | Fresh apply is unreliable until renumbered |
| E | Reference-dashboard revert `c5135a6` — restore or keep reverted? | Informational; no code change either way |
| F | vcard → `main`; branch the 3 detached worktrees; pop the stash; per-lane worktree rule | Housekeeping / loss prevention |

## Your copy-paste answer block
```
A (PR #4 conflicts):        resolve / leave open / I will do it        -> ____
B (0060-0065 recovery):     authorize / defer                          -> ____
C (deploy after A+B):       authorize / defer                          -> ____
D (migration renumber):     authorize / defer                          -> ____
E (reference dashboard):    keep reverted / restore                    -> ____
F (housekeeping F):         authorize / defer                          -> ____
```
