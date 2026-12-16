# GIT COLLISION REPORT — EdumID
**Date:** 2026-12-16

## Confirmed collision evidence
1. **Shared main checkout `D:/EDUMID` operated concurrently by multiple agents.**
   - Observed branch change 3× within ~10 min during this audit: `feat/vcard-public-design` (session snapshot) → `feat/notice-compose-full-target` (`git branch -avv`) → `feat/web-fabric-card-designer` (`git branch --show-current`, HEAD `1e61c64`, 2026-12-16 10:39). Not caused by any command in this audit (all read-only). **Another agent/process is switching branches in the shared checkout right now.**
2. **Uncommitted in-flight security work lives in that shared checkout** — 5 backend source files modified, uncommitted:
   - `teacher.controller.ts` — D-74: adds `@RequirePermission` to school-wide teacher reads (blocks student/parent tokens from reaching the roster, proof/reprint queues, ticket list, pending-correction list).
   - `photos.service.ts`, `templates.service.ts`, `photos.service.spec.ts` — add `assertVendorSide(user)` guards (vendor-side authorization).
   - `school-data.service.ts` — comment-only (C1 super_admin clarification).
   - Plus 4 doc/lock files: `M8_PERFORMANCE_BENCHMARK.md`, `BULK_UPLOAD_AUDIT.md`, `CHECKPOINT.md`, `EDUMID_AGENT.lock`.
   - **Risk:** a `git checkout .` / `git reset --hard` / `git clean -fd` / branch switch in `D:/EDUMID` silently discards this security hardening (D-74 + vendor guards are approved-class fixes; they must not be lost).
3. **132 untracked files** in the checkout (~20 `_probe_*.js` / `_audit_*.js` diagnostic scripts in `backend/` + `.railwayignore` + design JSONs). `git clean -fd` would destroy them AND any uncommitted report file.
4. **3 detached-HEAD worktrees** (`_edumid_wt_fresh` d08a44a, `_edumid_wt_rbac` 64b9be3, `edumid-fw-deploy` 130106c) — not branch-anchored; uncommitted work there is fragile.
5. **Duplicate migration numbers** in `origin/main` (`0058`×2, `0059`×2) — a number-keyed runner skips/conflicts one of each pair; a fresh apply from `origin/main` is unreliable.
6. **Branch divergence:** 5 feature branches (vcard, notice-compose, driver-live-history, principal-class-scope, etc.) carry 49–99 commits NOT in `origin/main` — "committed but never merged" (some never deployed to main).

## What is NOT a collision (good isolation)
- 8 `git worktree` checkouts exist → the multi-agent setup is partially isolated (each lane has its own checkout). The **failure is that `D:/EDUMID` is still used as a shared working checkout** (branch flip-flop + uncommitted WIP) instead of one-agent-per-worktree.

## Root cause
Agents/tasks share `D:/EDUMID` (the primary checkout) for both feature work and branch switching, and do not commit in-flight work before switching. Combined with `railway up` deploys that record no SHA, a deploy can push an un-merged or older tree, and a checkout can orphan uncommitted work.

## Recommendation (see PROTOCOL)
- One task = one worktree = one branch. `D:/EDUMID` reserved as read-only integration base.
- Commit or stash before any branch switch in a shared checkout.
- `railway up` must record the source SHA in the deploy metadata/log.

---

# REFRESH — 2026-12-16 15:25 IST

## What actually happened after the 10:44 capture (evidence, same shared checkout)
1. **The in-flight security work from item 2 is now COMMITTED** — `8da9fdb` (D-95), `43cac39` (D-96), `c56913a` (D-97), `ace253f` (D-74), `da28c0c` (D-98). Item 2's risk is closed; nothing was lost.
2. **HEAD moved four times in one afternoon**, all in `D:/EDUMID`:
   `d1069bf` (run-184 bookkeeping) → `b18d8e6` (run-185 bookkeeping) → `63cce46` (teacher-console deletion, this session) → `ed668ed` (run-185 D-98 bookkeeping, 15:19:58).
3. **A commit landed while this refresh was being written** — `da28c0c` + `ed668ed` arrived mid-pass and `reprint.service.ts` turned dirty under the audit. Two agents edited the same checkout within minutes, again.
4. **The branch had no remote ref until today.** 93 commits — including five P1 security fixes — existed only on this one disk. Pushing it (PR #4) was the single highest-value protective act available; a `reset --hard` before that would have destroyed them irrecoverably (no reflog survives a machine loss).
5. **Tracked dirty files dropped 9 → 2**; untracked 132 → 128. The probes remain (do not `git clean -fd`).

## New root-cause item
6. **A long-lived feature branch is a loss vector of its own.** This branch's tree lacks three migrations that `main` has (`0058_notices_targeting`, `0058_rbac_master_audit_grants`, `0059_vendor_staff_bundle`) purely because it forked at `da11164` (2026-12-14) and was never rebased/merged. No agent deleted them; the drift is structural. Deploying this checkout directly would ship that incomplete tree. Fix: merge/rebase before any deploy, or deploy only from `main`.

## Verified non-collision
- The 8 worktrees are real isolation and held up: the lanes that used them (`_edumid_wt_auth`, `wt_driver`, `wt_pr21`, `edumid-be-deploy`) did not fight over the primary checkout.
