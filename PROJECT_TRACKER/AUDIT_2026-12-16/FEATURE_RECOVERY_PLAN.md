# FEATURE RECOVERY PLAN — EdumID (PROPOSAL — no merge/deploy without owner approval)
**Date:** 2026-12-16

Recovery is scoped per item from LOST_IMPLEMENTATION_REGISTER. **Do not blindly revert the repo to an older commit.** Preserve subsequent valid changes.

| # | Item | Recovery action (proposal) | Risk | Owner approval |
|---|---|---|---|---|
| 1 | reference-dashboard integration | Cherry-pick `b1274e0` onto a recovery branch; OR **leave reverted** if the 22-Nov revert was the intended owner decision | Medium (may restore a design the owner chose to revert) | **YES — decide: restore or keep reverted** |
| 2 | migrations 0060–0065 | Reverse-engineer the 6 migration DDL from the **prod DB** (pg_dump schema diff) and commit as canonical `0060…0065_*.sql` in `origin/main`; verify `railway run` fresh-apply reproduces prod | High (DDL inference; must not double-apply) | **YES** |
| 3 | bulk-import feature | Merge `feat/web-fabric-card-designer`/`feat/notice-compose-full-target` bulk-import commits (`0ba102c`,`c32262d`) into `origin/main` + pair with recovered `0065_bulk_import` | Medium | **YES** |
| 4 | VP delegation (fc3abdd) | Commit the `0064_access_manage_permission` DDL recovered from prod; verify the gate code actually ships with it | Medium | **YES** |
| 5 | D-74 + vendor guards (uncommitted) | **Commit NOW** to protect the in-flight security hardening (before any checkout/reset/clean) | Low | **YES — immediate** |
| 6 | Duplicate migration numbers | Renumber `0058_*`/`0059_*` to unique sequence; reconcile against prod pgmigrations (ids 61–63) | Medium | **YES** |
| 7 | vcard → main | Merge `origin/feat/vcard-public-design` into `origin/main` (or rebase) | Low | **YES** |
| 8 | Shared-checkout instability | Adopt per-task worktree; stop switching branches in `D:/EDUMID` | Low | **YES** |
| 9 | Detached worktrees | Create branches at `d08a44a`/`64b9be3`/`130106c`; commit/clean | Low | **YES** |
| 10 | Stash | `git stash pop` on the tracker lane | Low | **YES** |

## Sequencing (proposal)
1. **Protect first:** commit item #5 (D-74/vendor guards) and item #9 (branch the detached worktrees) — zero-risk, prevents further loss.
2. **Recover migrations (items #2/#4/#6):** build canonical `0060–0065` from prod DB; commit; verify fresh-apply on a scratch DB reproduces prod schema.
3. **Merge feature work (items #3/#7):** to `origin/main` after migrations land.
4. **Owner decision (item #1):** confirm the reference-dashboard revert was intended; if not, cherry-pick.
5. **Only after 1–4:** redeploy backend with the recovered chain; run e2e smoke tests; update DEPLOYMENT_HISTORY.

## Verification gates (every recovery step)
`flutter analyze` 0 issues · backend `npm test` + e2e (45/45 baseline) · fresh `railway run` apply on scratch PG reproduces prod schema · no tenant/proof/approval gate weakened.

---

# REFRESH — 2026-12-16 15:25 IST

## Item 5 is DONE (and it was the only true loss risk)
`Commit NOW` was executed: `ace253f` (D-74 + `test/teacher.e2e-spec.ts`), `8da9fdb` (D-95), `43cac39` (D-96), `c56913a` (D-97), `da28c0c` (D-98). Nothing needed archaeology — the work was in the working tree and is now in git history on a pushed branch. **No cherry-pick, no re-derivation, no revert.**

## New item 11 — mechanical, low risk, ready to run
Recover the three migrations this branch's tree lacks:
```
git checkout origin/main -- \
  04_DATABASE/migrations/0058_notices_targeting.sql \
  04_DATABASE/migrations/0058_rbac_master_audit_grants.sql \
  04_DATABASE/migrations/0059_vendor_staff_bundle.sql
```
Equivalent and safer: merge `main` into the branch (additive on main's side, restores all three without a manual path checkout). **Owner approval required** before either, because it changes the branch tree.

## Revised sequencing (supersedes the list above)
1. ✅ **Done:** protect the in-flight work (item 5) — committed and pushed.
2. **Next, no approval needed:** none. Every remaining step is owner-gated.
3. **Owner gate A:** resolve PR #4 conflicts (merge `main` into the branch) → this also fixes item 11 for free.
4. **Owner gate B:** recover `0060`–`0065` from the prod DB into `origin/main` (items 2/4/6). Until this exists, `main` cannot reproduce prod no matter how many branches merge.
5. **Owner gate C:** deploy from a tree that contains both, then run the smoke gates above.
6. **Owner gate D:** items 1, 7, 9, 10 (design revert, vcard merge, detached worktrees, stash) — all still open and none of them blocking A–C.

## What is NOT recoverable from this repository (unchanged)
`0060_vp_proof_approve_regrant`, `0061_notices_targeting`, `0062_notice_attachments`, `0063_notice_push_voice`, `0064_access_manage_permission`, `0065_bulk_import` — the DDL exists only as applied state inside the prod database. Recovery means diffing prod's schema against a scratch DB built from the repo chain, writing the six files, and verifying a fresh apply reproduces prod. That is authoring work, not a git operation, and it must be reviewed before it becomes the canonical chain.
