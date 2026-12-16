# MULTI-AGENT PROTECTION PROTOCOL — EdumID (PROPOSAL)
**Date:** 2026-12-16 · Owner approval required before enforcement.

## A. Branch/worktree isolation
- One agent/task = one `git worktree` = one branch. `D:/EDUMID` becomes a **read-only integration base** (no feature edits, no branch switching).
- Naming: `main` (integration) · `agent/<task-id>` per lane (e.g. `agent/backend-task-002`, `agent/mobile-task-003`).
- **Never** two agents in the same working directory simultaneously.

## B. Change ownership (per task)
Task ID · assigned agent · branch · owned files/modules · shared files · dependencies · **base commit SHA** · expected outcome. Recorded in `PROJECT_TRACKER/EDUMID_TASK_QUEUE.md`.

## C. Integration protection (before any merge)
Verify base commit · conflict check · full diff review · relevant tests · API compatibility · **DB migration compatibility (no duplicate numbers, no missing migrations)** · confirm no approved feature removed.

## D. Production deployment protection
- **One authorized deployment authority.**
- Deployment lock (mutex file / Railway env flag) — one deploy at a time.
- Deployment commit verification: `railway up` must record the source SHA (metadata/log) so deployment→commit is provable.
- Pre-deploy backup (DB snapshot; prior `build/web` kept). Post-deploy smoke tests (health 200 + critical endpoint probes). Deployment history log. Rollback procedure (redeploy prior known-good SHA).
- **A deploy must not replace a newer approved commit with an older one without explicit owner approval.**

## E. Protected operations (owner authorization required)
Production deployment · force push · reset of shared branches · branch deletion · history rewrite · destructive DB migrations · replacing approved prototypes · removing existing functionality · reverting another agent's approved work.

## F. Evidence & traceability
Every change references its task ID and base SHA. Deployment history records SHA + initiator. No silent overwrites.

---

# REFRESH — 2026-12-16 15:25 IST — what today proved

These are not theoretical: each line is a failure this protocol would have prevented, observed today in `D:/EDUMID`.

1. **"Commit before you switch" is the load-bearing rule.** Two lanes wrote to the same checkout within minutes; HEAD moved `d1069bf → b18d8e6 → 63cce46 → ed668ed` in one afternoon. Nothing was lost **only because** each writer committed with an explicit pathspec before the next one touched the tree. Make that mandatory: *no branch switch, checkout, reset or clean while `git status` shows another lane's files.*
2. **Push every lane's branch at the end of the lane.** `feat/web-fabric-card-designer` carried 93 commits — five of them P1 security fixes — with **no remote ref**. A disk failure would have erased work that no other copy held. Local-only branches are the cheapest way to lose approved work.
3. **One PR per lane, opened when the lane lands.** The security sweep was invisible to GitHub until PR #4. "It's committed" is not "it's safe".
4. **A long-lived branch is drift, not isolation.** This branch forked at `da11164` and never merged `main`; its tree silently lacks three migrations `main` has. Rule: rebase or merge `main` **before** any deploy from a feature branch, and prefer deploying only from `main`.
5. **Deploy provenance must be recorded by the deployer, not inferred.** `railway up` records no SHA, so today "is prod running the fix?" can only be answered by probing behaviour. `PROJECT_TRACKER/DEPLOYMENT_HISTORY.md` is the ledger; write the SHA before running `railway up`, not after.
6. **Read-only audits must also use a worktree.** This audit ran in the shared checkout and had to dodge two concurrent commits. An audit lane is still a lane: `git worktree add` costs nothing and removes the whole class of "my report was swept into someone's commit".

## Enforcement checklist (copy into every task)
```
[ ] task id + base SHA recorded before first edit
[ ] own worktree, not D:/EDUMID
[ ] commit with explicit pathspecs (never `git add -A`)
[ ] push the branch when the lane ends; open the PR
[ ] merge main in before any deploy from the branch
[ ] write the source SHA into DEPLOYMENT_HISTORY.md before `railway up`
```
