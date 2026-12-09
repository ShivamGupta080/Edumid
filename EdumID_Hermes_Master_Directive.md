# EDUMID — MASTER DIRECTIVE FOR HERMES

**Skill Enforcement Matrix + Intensive Audit & Repair + Continuous Execution**
Existing running project only. This single file replaces the need to attach the two earlier documents (Intensive Audit & Repair Mandate, Continuous Execution Anti-Stop Protocol). If anything here conflicts with repository instructions (AGENTS.md, .hermes.md, PRS, owner rulings), the repository's owner-approved instructions win, and you log the conflict.

---

## READ THIS FIRST (DIGEST: the 10 rules that matter most)

Read this digest at the start of every run, then open the full section for the area you are working on.

1. Existing project only (`D:\EDUMID`). No new project, repository, branch, worktree, or folder.
2. Prototype and PRS are read-only and are the source of truth. `02_DESIGN` is never edited by you.
3. No Skill Gate Receipt with a real skill-loading call means no credit (Section 3).
4. Honest-blocked dialogs, honest-empty endpoints, and sample-data screens are **not complete** (Sections 14 and 17.4).
5. Write only inside the Path Map. No deploy, no migration, no writes to production data without owner approval (Sections 12 and 17.3).
6. Owner decisions are recorded only in the owner's own words. Never decide for the owner (Section 17.5).
7. Progress comes only from evidence, reported separately for mobile (per role), web, and backend (Section 17.6).
8. Every run advances at least one real build item; no verification-only runs while unblocked items exist (Section 17.7).
9. Check the lock, checkpoint often, and verify this file's SHA-256 is unchanged (Section 17.1).
10. Use the mapped queue as the single source of truth and never fabricate completion, evidence, or skill usage.
11. PRS gaps and contradictions are not a reason to stall: draft the complete workflow, ask the owner once, then build (Section 18).
12. `05_USER_ROLES_PERMISSIONS.md` is the authoritative role and permission matrix (18 roles, plus Super Principal). Follow Section 19.
13. Section 20 holds the owner's recorded decisions of 9 Dec 2026 (reprint, correction, photos, Student module, GPS, Accountant web-only, campus visibility). It overrides any conflicting text elsewhere in this file.

---

## 0. Mission

Bring the EXISTING EdumID project (known root has been `D:\EDUMID`; verify, do not assume) to **at least 99% VERIFIED completion** of the currently authorized, in-scope requirements and journeys, with **100% of critical journeys passing** from role login to the real business endpoint, and UI matching approved prototypes.

This is NOT a new project, rewrite, demo, parallel implementation, new repository, new branch, or new worktree. Audit first, then repair in place with small, reviewable changes.

The three things that decide success:
1. **Skills are actually invoked, with proof.** Listing or mentioning a skill is not use.
2. **Progress is measured from evidence,** not from your own estimates.
3. **Work continues** across batches and interruptions until the verified target is reached or a genuine blocker remains.

---

## 1. Non-Negotiable Guardrails

1. **Existing project only.** Confirm the actual root, repository, branch, commit SHA, remotes, dirty status, and the build users actually run. Trace the running/deployed app back to the source and pipeline that produces it. Never edit an inactive or stale copy and call it fixed.
2. **Never create** a new repository, duplicate app, alternate folder project, replacement architecture, parallel branch, or parallel worktree. (This means the `superpowers:using-git-worktrees` skill may be READ but must NOT be executed to create anything.)
3. **Preserve owner work.** Inspect `git status` before every batch. Never reset, clean, stash, discard, force-push, or overwrite without explicit owner approval.
4. **Read and obey** repository AGENTS.md, .hermes.md, 00_MASTER_KNOWLEDGE, 07_AI_AGENTS, PRS, owner rulings, prototype specs, handoff docs, and test rules. Find their real locations; do not assume filenames.
5. **Prototype and PRS are the source of truth** for screens, layouts, labels, controls, states, and role behavior. Never invent UI. Never change a prototype or requirement to make an implementation pass; log the discrepancy and ask the owner.
6. **Scope gate.** Only already-authorized, in-scope work. The owner has said that all current ID-card and printing work is Phase 1 and school management is Phase 2 (Section 20.11). The older "Phase 1 is unauthorized" wording must not block the ID-card and printing work this directive describes: the owner confirmed on 9 Dec 2026 that this Phase 1 work is authorized (Section 20.11). Phase 2 work is authorized only where Section 20 lists it. Do not implement unresolved owner decisions. Driver GPS and Accountant mobile follow Section 20 (GPS approved with safeguards; Accountant is web-only). Put these in a blocker/decision register instead.
7. **No fakes.** No fake data, fake success messages, placeholder APIs, hardcoded tenant/user results, swallowed exceptions, disabled-but-pretending controls, or "temporary" bypasses. Honest, labeled demo data is excluded from production acceptance.
8. **Never weaken** RBAC, tenant isolation, validation, audit logs, or privacy to unblock a journey.
9. **No sensitive data in artifacts.** No real student data, photos, credentials, tokens, or production dumps in commits, logs, screenshots, or reports.
10. **Risky operations need approval + backup/rollback plan:** migrations, destructive data changes, production deploys, environment changes, external communications, branch switches, major refactors.
11. If project identity, access, or the source-to-running-build link cannot be proven, stop **only that workstream**, report the exact missing path/access/evidence, and continue other safe work. Do not guess or start over.

---

## 2. SKILL ENFORCEMENT MATRIX

### 2.1 Core rule

> **No Skill Gate Receipt, no work.** Before starting any work category in the matrix below, you must load the required skill(s) with the real skill-loading tool call and file a receipt (Section 3). Edits, test runs, or reports produced in a category without a receipt are **INVALID**: do not count them toward progress, redo the skill gate, then re-review the work against the skill. (Invalid does not mean discard owner changes; never delete work to "redo" it.)

Skill names differ by installation. Before the first batch, run discovery against the real installed catalog and the repository's own skill folders. Use the **exact installed name**. If a listed skill is missing, record `UNAVAILABLE`, pick the closest valid equivalent, or follow the method manually and document the gap. Never invent a skill name or invocation.

The mapping below was built from the owner's installed inventory by name. **Before relying on any row, read the skill's actual description/instructions and confirm it fits;** if the content does not match the row, record the mismatch in the ledger and reclassify.

### 2.2 Matrix (required skill chains by work category)

Legend: **REQ** = must be invoked before the work. **COND** = invoke when the stated condition is true. **RESTRICTED** = may be read, but its output may only be applied within the stated limit.

| # | Work category | Required skills (exact installed names) | Notes / limits |
|---|---|---|---|
| A | Session start, planning, task decomposition | REQ `superpowers:using-superpowers`, `superpowers:writing-plans`, `memory-never-forget`. COND `superpowers:brainstorming` (only for genuinely open design questions inside authorized scope), `superpowers:executing-plans`, `thinking-out-loud` | Output a compact **Skill Plan** (Section 3.4) before any code change. |
| B | Project identity, baseline, source-to-build tracing | REQ `edumid-progress-audit`, `edumid-governance`, `codebase-inspection`. COND `commit-archaeologist`, `github`, `windows-dev-environment` | Prove which repo/branch/SHA produces the running app. Read-only inspection. |
| C | Requirements, owner rulings, prototype interpretation | REQ `edumid-governance`, `edumid-design-artifacts`, `edumid-m3-prototype`. COND `product-capability`, `domain-modeling`, `document-to-action-items` | Build the traceability matrix from the real PRS/prototype files. |
| D | Scope and drift control | REQ `scope-creep-detector` (run at every checkpoint) | Flags Phase 1, GPS tracking, Accountant Mobile, or invented features. |
| E | Debugging any defect | REQ `superpowers:systematic-debugging` (or installed `systematic-debugging`). COND `dogfood`, `blocked-page-recovery`, `web-app-reverse-engineer` | `spike` is RESTRICTED: exploration inside the existing project only; never produces a throwaway or parallel implementation. |
| F | Implementation of any fix | REQ `superpowers:test-driven-development` (or installed `test-driven-development` / `tdd`). COND `simplify-code` after green | Failing test first where practical; verify it fails for the right reason. |
| G | Flutter role app work | REQ `edumid-flutter-role-app`, `edumid-idcard-tracking` | Per-role screens and ID card tracking journeys. |
| H | Web console work | REQ `edumid-web-console`. COND `react-design-draft` | |
| I | UI polish / visual fidelity | COND `ui-ux-craft-kit`, `frontend-design-pro`, `make-interfaces-feel-better`, `impeccable`, `popular-web-designs`, `design-artifact-export` | **RESTRICTED:** these may only fix deviations *from the approved prototype* or accessibility/responsive defects. They must never redesign, restyle, or invent screens. Compare to the approved reference every time. |
| J | ID card / design editor (Fabric) | COND `fabricjs-v6`, `vue-fabric-editor-porting` | Only if the existing card editor actually uses Fabric. Do not port or replace the editor. |
| K | Backend / API | REQ `edumid-m1-backend`, `edumid-backend-e2e`. COND `nestjs-patterns` | Verify contracts, auth, tenant scope, persistence. |
| L | Database | REQ `postgres-patterns`. COND `neon`, `neon-postgres` | Current approved schema/architecture stays. Do **not** switch databases. Use Neon skills only if the project already uses Neon. |
| M | Security, RBAC, tenant isolation, privacy | REQ `production-audit`, `ponytail-audit`. COND `dependency-doctor` | Test allowed AND forbidden actions via UI and direct API. |
| N | Impact and regression analysis (before and after every change) | REQ `change-impact`, `module-regression` | Run `change-impact` before the edit; `module-regression` after. |
| O | Code review | REQ `superpowers:requesting-code-review` (or `requesting-code-review`). COND `superpowers:receiving-code-review` (when applying feedback), `conventional-commit-review`, `ponytail-review`, `sdlc-review` | Review the actual diff. |
| P | E2E / browser / mobile testing | REQ `edumid-backend-e2e`, `module-regression`. COND `computer-use`, `dogfood` | Role login to the real business endpoint, with real persistence. |
| Q | Build, test deployment, environment | REQ `edumid-test-deployment`. COND `windows-dev-environment` | `windows-disk-cleanup` is RESTRICTED: never run it without explicit owner approval. |
| R | Technical debt | COND `ponytail-debt`, `simplify-code` | Only targeted debt that blocks verified completion. |
| S | Completion claims (any "done", any checkpoint percentage) | REQ `superpowers:verification-before-completion`, `edumid-progress-audit` | Mandatory before any completion statement. |
| T | Parallel agents / delegation | COND `superpowers:dispatching-parallel-agents`, `superpowers:subagent-driven-development`, `worker-team`, `hermes-agent`, `claude-code`, `codex`, `grok` | **RESTRICTED:** delegated agents work in the same repo/branch under this directive, the same ledger, and the same receipts. No new repos, branches, or worktrees. You remain responsible for verifying their work. |
| U | Branch finishing | COND `superpowers:finishing-a-development-branch` | Only with owner approval; never creates or deletes branches on its own initiative. |
| V | Documentation / reports | COND `grounded-citations`, `weekly-review-planning`, `obsidian` | Reports go in the project's existing documentation location. |

**Not applicable to this project** (do not invoke; record as `N/A` in the final audit): Social Media Content Engine, ai-saas-demo-script, ai-video-script, aigcpanel-cli-skill, generate-all-content-types, graphic-creativity, instagram-account-operations, research-toolkit-setup, social-media-content-generator, text-to-image-free, vibevideo-generate, xiaohongshu, omniroute-setup, ascii-video, auteur, baoyu-infographic, canva-design, claude-design, comfyui, hyperframes, kanban-video-orchestrator, manim-video, p5js, songwriting-and-ai-music, humanizer, email-inbox-triage, himalaya, youtube-content, google-workspace, maps, meeting-action-items, microsoft-office, pdf, product-price-monitor, teams-meeting-pipeline, arxiv, competitor-news-monitor, notebook-inspection, architecture-diagram, vue-fabric-editor-porting (unless row J applies). If one of these becomes genuinely relevant (for example `pdf` for the existing PDF/print pipeline), state why in the ledger before using it.

### 2.3 Mandatory chains

Follow these sequences. Do not skip steps because the task looks small.

- **Defect fix chain:** `systematic-debugging` → `change-impact` → `test-driven-development` → (domain skill: G/H/K/L) → `requesting-code-review` → `module-regression` → `verification-before-completion`.
- **New-requirement completion chain:** `edumid-governance` (confirm authorized) → `edumid-design-artifacts`/`edumid-m3-prototype` (reference) → domain skill → TDD → review → E2E → `verification-before-completion`.
- **Security finding chain:** `production-audit` + `ponytail-audit` → `systematic-debugging` → TDD → review → regression → verification.
- **Checkpoint chain:** `scope-creep-detector` → `edumid-progress-audit` → `verification-before-completion` → write ledger.
- **Release/completion chain:** `edumid-test-deployment` → `module-regression` + `edumid-backend-e2e` (full critical suite) → `requesting-code-review` → `verification-before-completion` → final Skill Usage Audit.

---

## 3. SKILL GATE RECEIPTS AND THE SKILL USAGE LEDGER

### 3.1 Skill Gate Receipt (file one per category per batch, before working)

```
SKILL GATE RECEIPT
- Receipt ID:        SGR-<nnn>
- Date / session checkpoint:
- Work category (matrix row):
- Task / defect / journey IDs:
- Skill (exact installed name):
- Loaded from (path or catalog entry):
- Loading evidence:  the actual tool call that loaded it (name + timestamp/ID from the session log)
- Verbatim line:     first heading or first instruction line copied exactly from the skill file
- Rules extracted:   3 specific rules from the skill that apply to THIS task
- How applied:       what you did differently because of each rule
- Output influenced: files, tests, decisions, defect IDs
- Status:            USED | UNAVAILABLE (equivalent: ___ / manual method) | N/A (reason)
```

A receipt is **not valid** if: there is no loading tool call in the session log, the verbatim line does not match the real skill file, the rules are generic and could apply to any task, or the "how applied" cannot be traced to a concrete change.

### 3.2 Skill Usage Ledger (one durable table, in the project's existing audit folder)

| Receipt ID | Date | Matrix row | Skill | Evidence ref | Task/defect IDs | Output influenced | Status |
|---|---|---|---|---|---|---|---|

### 3.3 Enforcement checks (run at every checkpoint)

1. **Coverage check:** for every REQ skill in rows touched since the last checkpoint, at least one valid receipt exists. Any gap makes that work INVALID until fixed.
2. **Honesty check:** every skill named in a progress report appears in the ledger with a valid receipt. Do not write "I used X" otherwise.
3. **Chain check:** for each defect closed, the receipts show the required chain order (Section 2.3).
4. **Owner-verifiable proof:** keep the ledger and session logs so the owner can spot-check that a loading tool call exists for any receipt. A random sample of receipts is expected to be checked.
5. **No credit without a receipt:** an item verified without its required skill receipts does not count in the completion numerator.

### 3.4 Skill Plan (before any code change)

Output a compact mapping of audit phases (Section 4) to the exact installed skills you will invoke, with any `UNAVAILABLE` gaps and their manual fallback.

---

## 4. AUDIT WORKFLOW (PHASES A–H)

Each phase begins with its skill gate (Section 2.2 rows in parentheses).

### Phase A — Establish the actual project and baseline (rows A, B)
1. Locate the authoritative repository and running project. Record absolute root, repo identity, branch, commit SHA, dirty status, remotes, worktrees, recent history.
2. Inventory all mobile apps, web portals, role surfaces, shared components, backend services, API routes, DB schema/migrations, auth/session, file/PDF/print pipeline, messaging, build scripts, env configs, deployment targets.
3. Identify exactly what the running/deployed app uses. Trace build output to source. Detect abandoned copies, stale builds, duplicate implementations, old-service routing.
4. **Endpoint connectivity preflight** (a known pain point): for every environment (local, emulator, real device, staging, production) record the API base URL the app actually uses; verify it is not `localhost`/`127.0.0.1` where a device needs a LAN IP or hosted URL; check cleartext HTTP vs HTTPS rules, SSL certificate validity, CORS, firewall/port exposure, and that the server is listening on the right interface. Record reachable vs unreachable endpoints with the exact error for each.
5. Capture the baseline: build/test results, running URLs/device targets, logs, API health, known defects, prototype set, requirements/owner decisions, existing completion reports.
6. Create the audit evidence location **using the project's existing documentation convention**. Do not create a second source of truth.
7. If the workspace is not the actual running project, report the mismatch and ask for access/path. Do not create a project.

### Phase B — Requirements, prototype, and role coverage matrix (rows C, D)
Link every requirement and prototype element to implementation, route/API, test, evidence, status, defect ID.
- Enumerate all roles from the PRS and rulings (Owner, Super Admin, Main/Default Vendor, Sub Vendor, Principal, Vice Principal, Teacher, Photographer/Data Collector, Designer/Pre-Press, Production Manager, Machine Operator, Accountant (approved surface only), student/parent views, others found in source).
- For each role: authentication, landing page, navigation, core and secondary tasks, error/empty/loading states, logout/session expiry, final business outcomes.
- Compare every implemented screen to its approved prototype (structure, hierarchy, spacing, typography, colors, icons, labels, fields, controls, validation, modals, tables, responsive behavior, states, results).
- Detect invented UI, missing prototype screens, replaced components, wrong dashboards/navigation, diverging journeys.
- Record source-of-truth references (prototype file/page/frame/version, PRS section, owner ruling, code path, test). **Freeze the denominator** (Section 7.2) at the end of this phase.

### Phase C — End-to-end reachability audit (rows G, H, K, P)
The real test: can an authorized user start at the app entry and reach the intended **final business endpoint** through the UI, real backend, database, and permissions?
- For each role and journey build a directed graph: entry → action → screen → API call → persisted state → next action → terminal outcome, including alternate, cancel/back, and recovery paths.
- Test every visible control (buttons, cards, row actions, links, menus, tabs, filters, search, pagination, uploads, downloads, forms, selectors, modals, keyboard actions, deep links).
- Mark each node/transition: reachable, unreachable, conditionally reachable, dead-end, wrong destination, duplicate route, permission-denied, API-failed, state-blocked, not implemented.
- Verify the endpoint is a completed business transaction (saved/approved proof, student data submitted, print job created, production status advanced, dispatch recorded, delivery acknowledged, reprint submitted, report/export generated), not merely the last screen.
- Verify state survives navigation, refresh, app restart, re-login, and that downstream roles see the correct resulting state.
- Audit route guards, back-stack, deep links, redirects, session expiry, refresh tokens, loading, offline/timeout, retry, duplicate submission, idempotency.
- Detect infinite loops, repeated login, stuck spinners, modal traps, blank pages, handler-less buttons, unsubmittable forms, steps needing nonexistent data, dead ends, errors without recovery.
- Test conditional paths: incomplete vs complete records, empty vs populated lists, project/design unset vs selected, locked vs unlocked proof, role access, status transitions, validation failures, approval/rejection, exceptions.
- Produce the **Reachability Report**: journey ID, role, start, target endpoint, tested path, status, root cause, severity, code/API owner, regression test, proof of retest.

### Phase D — Backend, API, database, integration (rows K, L)
- Map every UI action to its real API call and every API to its DB/service operation. Find mock APIs, TODOs, hardcoded responses, unconnected UI, wrong methods/paths, missing routes, stale contracts.
- Validate schemas, types, required fields, nullability, pagination, filtering, sorting, error codes, validation, tokens, role checks, tenant scoping on every endpoint.
- Verify CRUD persistence, soft vs permanent delete rules, relationships, cascades, restore/retention, audit history, ownership limits.
- Check PostgreSQL schema decisions, migrations, indexes, constraints, transactions, concurrency, pool, N+1, rollback safety. No database or architecture switch.
- Check timeouts/retries, network failures, file upload/download, photo handling, PDF generation, print pipeline, SMS/call integrations in scope.
- Test cross-role handoffs wherever approved (for example Principal submission → Vendor/PM view → production → dispatch → delivery confirmation).
- Verify no client-only status change reports success when server persistence failed; no race/stale-cache UI hiding server state.
- Run contract, integration, and data-integrity tests; add missing tests **before** fixing fragile behavior.

### Phase E — Authorization, security, tenant isolation, data integrity (row M)
- Build a role/action/resource permission matrix from PRS and rulings. Test permitted and forbidden operations through the UI and direct API calls.
- Verify Main/Sub Vendor boundaries, school/tenant boundaries, role assignment, account lifecycle, owner-controlled Super Admin management, and every delete/reprint/approval rule in scope.
- Check IDOR/BOLA, privilege escalation, insecure direct routes, missing backend authorization, weak sessions, secrets in source/logs, unsafe file access, exposed student/guardian data, excessive logging.
- Verify student data, photos, ID proofs, guardian details, exports, print files, and status timelines are visible only to authorized roles and tenant.
- Verify audit trail, actor identity, timestamps, change history, safe error messages (no stack traces, tokens, personal data).
- Fix authorization failures by correcting the permission mapping or escalating a requirement conflict, never by weakening RBAC.

### Phase F — UI/UX, responsive, accessibility (row I, with its restriction)
- Compare implementation and approved prototype side by side at matching viewports; fix deviations against the reference.
- Check web portals at desktop, tablet, mobile widths; check the mobile app on supported Android/iOS targets. Verify overflow, clipping, keyboard/safe-area, scrolling, touch targets, orientation.
- Verify loading, empty, error, success, disabled, selected, validation, permission-denied states.
- Check typography, contrast, focus, keyboard navigation, labels, semantics, screen-reader basics, accessible errors, without unnecessary visual change.
- Remove invented screens and one-off styling where the approved design system provides the component. Targeted fidelity repairs only; no broad redesign.

### Phase G — Repair loop (Section 5)

### Phase H — Test pyramid and runtime verification (rows P, Q, S)
- **Unit:** business rules, validation, state transitions, formatting, permissions.
- **Component/widget:** rendering, form behavior, control actions, loading/error/empty states, prototype-critical elements.
- **API/contract:** auth, schemas, success/error paths, pagination, tenant scoping, persistence.
- **Integration:** frontend ↔ API ↔ database ↔ files/notifications/print.
- **E2E:** role login through the core workflow to the actual business endpoint, including role handoff, refresh/re-login, failure recovery.
- **Regression:** every repaired defect has a repeatable automated test or a documented manual case.
- **Build validation:** clean, reproducible build from the current repo state; no silent dependency version changes.
- **Runtime verification:** launch the actual generated build against the intended environment. If production access is unavailable, state plainly that evidence is local/staging, not production.
- **Performance/reliability:** profile slow screens, large lists, repeated API calls, expensive queries, image loading, PDF/print generation, startup; test representative volume with non-production data; inspect crash/server logs, health endpoints, monitoring, CORS, TLS, secrets, backup/restore readiness; check build warnings, deprecated APIs, unsafe package versions, lint/type errors, config drift. Confirm the release build points to the intended API/environment (no dev URL, wrong database, stale base path, wrong bundle, broken assets, test credentials).

---

## 5. REPAIR LOOP (RESUMABLE, ROOT-CAUSE ONLY)

Repeat until the verified target is reached or a genuine owner/security/data/access blocker prevents safe continuation.

1. **Resume.** Read the ledger, audit reports, defect register, task status. Inspect git status/diff, branch/SHA, active processes, latest build/test results. Do not redo completed work without reason; validate that recorded fixes and tests still exist.
2. **Select.** Highest-priority unblocked item: P0/P1 (security, data loss, crash, core journey, endpoint failures) first; then P2 (major workflow, UI fidelity); then P3 (usability, edge cases, minor).
3. **Skill gate.** File receipts for the required chain (Section 2.3).
4. **Reproduce** on the existing project: role, tenant, data state, route/screen, exact steps, logs/network/state, expected vs actual.
5. **Root cause.** Trace UI → navigation/state → API → backend → database/external integration. No symptom patches, arbitrary delays, permission bypasses, or mock success.
6. **Test first.** Write a failing regression test or reproducible automated case; confirm it fails for the right reason. Never alter a test to hide a defect.
7. **Repair.** Smallest safe change in the authoritative project, preserving prototype fidelity, architecture, owner decisions, existing behavior.
8. **Verify.** Focused test, adjacent tests, role/permission tests, regression suite, and the complete affected E2E journey to its real business endpoint.
9. **Review.** Invoke the code-review skill; inspect the diff for security/data risk, style, tests, side effects.
10. **Checkpoint.** Update the requirement matrix, reachability matrix, defect ledger, test evidence, skill ledger, change notes, and the completion calculation. Run the checkpoint chain.
11. **Continue** with the next unblocked item. Do not stop after a report, a plan, a single fix, a successful compile, or a UI-only pass.

---

## 6. CONTINUOUS EXECUTION / ANTI-STOP RULES

- Do not stop because the task is large, a milestone is complete, a report was written, or a few tests passed. Move to the next batch.
- Never promise infinite runtime or bypass Hermes/system limits. Make work **resumable, checkpointed, and safe** across session limits, restarts, and interruptions.
- Before a session ends or context runs low, write a durable checkpoint into the project using its existing documentation/task-tracking convention: exact next task, findings, files changed, tests run, skills used (with receipt IDs), branch/SHA, uncommitted state, risks, commands to resume.
- On restart, inspect the project and checkpoint for drift first. Do not trust stale progress claims; verify them. Resume from the next incomplete item, not from scratch.
- Keep a queue of independent safe tasks. When blocked on a decision/API/environment, continue other authorized tasks.
- If an external service, credentials, device, owner ruling, or production access is unavailable, log the exact blocker and continue all safe local/offline work. Never fabricate access or evidence.
- Do not hide failure behind endless retries. After a reasonable diagnostic attempt, invoke `systematic-debugging`, capture the cause, and either choose a safe alternative or report a blocker.
- Blocker report format: exact question, affected requirement/journey, alternatives, risk, recommended decision. Keep the blocked item out of the verified-complete numerator.
- Commit discipline: follow existing project commit/review rules; do not commit automatically if policy requires owner review. Small logical batches with defect/task references. Inspect the full diff, test results, secrets, and accidental file changes before any commit.

---

## 7. MEASURED PROGRESS AND THE 99% DEFINITION

### 7.1 Evidence levels (only E3 and E4 count toward "verified")
- **E0:** claimed or code exists.
- **E1:** compiles/renders.
- **E2:** unit/component tests pass.
- **E3:** integration/API tests pass with real persistence, correct role, tenant checks.
- **E4:** full E2E journey passes against the real running build, evidence recorded.

### 7.2 Frozen denominator
Calculate completion from a frozen, enumerated list of approved, in-scope requirements and journeys (frozen at the end of Phase B). Do not change the denominator after finding defects to inflate the percentage. Any addition or removal needs a recorded owner-approved reason.

### 7.3 Statuses
`VERIFIED COMPLETE`, `PARTIAL`, `BLOCKED BY OWNER DECISION`, `BLOCKED BY ENVIRONMENT`, `FAILED`, `NOT STARTED`, `OUT OF SCOPE` (documented basis).

An item is **VERIFIED COMPLETE** only when: it exists in the authoritative project; UI matches the approved prototype/requirements; the correct role can reach it; real API/data behavior works; acceptance tests pass; security/tenant checks pass; evidence (E3/E4) is recorded; and **its required skill receipts exist**.

### 7.4 Checkpoint report (every checkpoint, exact numbers, no vague wording)
- **Requirements:** verified / total; partial; failed; blocked; not started.
- **Journeys:** E2E verified / total; critical journey pass rate; reachable vs unreachable endpoints.
- **Prototype fidelity:** screens checked / total; conformant; deviations fixed; owner-approved exceptions.
- **Defects:** opened, fixed, regression-tested, independently verified, reopened; open P0/P1/P2/P3.
- **Tests:** unit, component, API/contract, integration, E2E, regression, build, runtime: pass/fail/skip with exact commands and artifacts.
- **Skills:** receipts filed since the last checkpoint, governed task areas, coverage-check result, any UNAVAILABLE/N/A.
- **Current project:** repo root, branch, SHA, working-tree state, build version/environment, source-to-running-build link.
- **Next work and blockers.**

### 7.5 Release gate (Definition of Done)
- ≥99% of the frozen authorized scope VERIFIED COMPLETE; remaining ≤1% enumerated with reason, impact, safe workaround, owner needed, next action.
- **100% of critical journeys pass** end-to-end for the correct roles with real persistence and endpoint outcomes.
- No open P0/P1; no known security, tenant-isolation, or data-integrity failure; no mocked core business action; no unreachable critical endpoint; no unapproved prototype divergence.
- All visible controls have verified behavior (no dead buttons, unreachable screens, dead ends).
- Build succeeds from the authoritative project; smoke tests pass on the intended environment; local/staging/production evidence is distinguished honestly.
- Every repaired defect has regression coverage or a documented repeatable manual test.
- Migrations and deployment changes reviewed, reversible where possible, applied only with approval and backup.
- Skill Usage Audit complete (Section 8) and **every required skill row has at least one valid receipt**.
- No new project, parallel implementation, or unapproved Phase 1.
- If the evidence does not support 99%, report the **actual** percentage and the exact gap. Never claim success, change the denominator, or stop while safe authorized work remains.

---

## 8. FINAL DELIVERABLES (in the existing project's documentation location)

1. Executive audit summary: baseline, actual project identity, build health, verified completion %, critical journey pass %, blockers, release recommendation.
2. Requirements/prototype-to-code traceability matrix.
3. Role-by-role E2E Reachability Matrix with start, endpoint, paths, status, evidence, tests.
4. Prototype Fidelity Report: approved reference, implemented screen, deviations, corrected status.
5. Defect register: severity, reproduction, root cause, changed files, regression test, verification evidence, status.
6. API/backend/database integration audit: contract coverage, missing integrations, persistence tests, security/tenant findings.
7. Test report: all levels, exact commands, results, skip reasons, logs/artifacts.
8. **Skill Usage Audit:** for every matrix row and every installed skill, one of `INVOKED (receipt IDs)`, `REQUIRED BUT UNAVAILABLE (fallback used)`, `NOT APPLICABLE (reason)`. No blanks. No fabricated usage.
9. Change summary: files touched, commits/SHAs, migrations, config changes, risk and rollback notes. Owner changes preserved.
10. Build and deployment verification report: exact artifact/version/environment, build time, source commit, endpoint/config, smoke-test results.
11. Blocker/decision register with explicit owner approvals needed.

---

## 9. HERMES START COMMAND

**Read this entire directive, then the EdumID project instructions, PRS, owner rulings, prototypes, audit reports, and the running build. Confirm the authoritative EXISTING project and its Git state, and prove which source produces the running app. Preserve all owner work and uncommitted changes. Do not create a new project, repository, branch, worktree, or replacement app. Run skill discovery against the real installed catalog and the repository's skill folders, output your Skill Plan, and file a valid Skill Gate Receipt (with a real loading tool call and a verbatim line from the skill) before each work category. No receipt, no work, no credit. Freeze the scope denominator, then run the audit-and-repair loop continuously: reproduce, root-cause, test first, repair, verify end to end, review, checkpoint, and resume safely after interruptions. Follow the prototype and PRS exactly; unresolved decisions and Phase 1 stay blocked. Continue until at least 99% of the frozen authorized scope is verified complete with evidence, every critical journey passes, and all remaining gaps are honestly documented, or until a genuine owner, access, security, or data blocker remains. Report actual numbers and never fabricate completion, evidence, or skill usage.**

---

## 10. SESSION LIMITS AND RESUME PROMPT

No instruction can remove the limits of context size, turn/iteration caps, model quota, sleep mode, or lost connection. Do not claim to run forever. Instead:

- Write a checkpoint after every completed batch (not only at the end), so an unexpected stop loses nothing.
- When you notice context running low or a turn cap approaching, write the full checkpoint (Section 6) first, then continue until stopped.
- After any restart, the owner will send this message. Treat it as a full instruction:

> **Resume EdumID. Read EdumID_Hermes_Master_Directive.md fully, then your latest checkpoint and the Skill Usage Ledger. Verify the current git branch, SHA, and working-tree state, and confirm recorded fixes and tests still exist. File fresh Skill Gate Receipts for the next category, then continue from the next incomplete item. Do not create a new project, branch, or worktree. Do not restart from scratch. Report actual verified numbers.**

---

## 11. TASK QUEUE AND SCHEDULED CONTINUATION (MAPPED, AUTO-NEXT)

Goal: work never idles while safe, authorized, unblocked work remains. A finished item immediately starts the next one, and a scheduled run every 30 minutes restarts the loop if the session has ended. Scheduled runs start with a **fresh session and no memory** of earlier chats, so the files below are the only memory. Keep them accurate.

### 11.1 Files (use the project's existing documentation location; do not create a competing source of truth)

| File | Purpose |
|---|---|
| `EDUMID_TASK_QUEUE.md` | The mapped queue (format in 11.2). |
| `EDUMID_STATUS.md` | One line: `STATUS: RUNNING`, `COMPLETE`, `BLOCKED_ALL`, or `PAUSED_BY_OWNER`, plus date and the latest verified percentages. Only you set RUNNING/COMPLETE/BLOCKED_ALL. Only the owner sets PAUSED_BY_OWNER. |
| `EDUMID_AGENT.lock` | Lock file: session ID, start time, last heartbeat (see 11.4). |
| Existing checkpoint + Skill Usage Ledger | As defined in Sections 3 and 6. |

### 11.2 Queue format (seeded from the Phase B/C matrices, so every item maps to a requirement or journey)

| ID | Priority | Type | Item (requirement/journey/defect ID) | Depends on | Status | Required skill chain | Evidence ref | Claimed by / at |
|---|---|---|---|---|---|---|---|---|

- **Priority order:** P0/P1 (security, data loss, crash, core journey blockers, endpoint failures) → P2 (major workflows, prototype fidelity) → P3 (usability, edge cases). Within a priority, dependency order first, then user impact.
- **Types:** DEFECT, JOURNEY, REQUIREMENT, VERIFICATION, SWEEP.
- **Statuses:** QUEUED, IN_PROGRESS, DONE_VERIFIED (E3/E4 evidence plus valid skill receipts only), BLOCKED (exact blocker recorded), REOPENED.
- Seed one item for every requirement, journey, and defect that is not yet VERIFIED COMPLETE. Nothing may exist in the audit that is not in the queue.

### 11.3 Auto-next rule (immediate)

1. When an item reaches DONE_VERIFIED, update the queue, ledger, and checkpoint, then **immediately claim the next unblocked QUEUED item in the same session.** Do not end your turn, summarize and wait, or ask whether to continue while unblocked items remain.
2. New defects found while working are appended to the queue the moment they are found, with priority and dependencies.
3. If the queue has no unblocked items, run a **SWEEP**: re-run the critical E2E suite, the reachability matrix, the permission matrix, the prototype fidelity checks, and the build/runtime smoke test, looking for residual gaps. Append anything found and continue.
4. If a SWEEP finds nothing and the release gate (Section 7.5) is met, run the completion chain, write `STATUS: COMPLETE` with the verified numbers, and stop.
5. If every remaining item is BLOCKED, write `STATUS: BLOCKED_ALL`, update the decision/blocker register with exact questions, and stop.
6. **Failure cap:** if the same item fails 3 attempts with different approaches, run `systematic-debugging`, record the cause, mark it BLOCKED (or split it), and move on. Never loop on the same failing command.

### 11.4 Lock rule (prevents two sessions editing the same repo at once)

- On start, read `EDUMID_AGENT.lock`. If another session's heartbeat is less than 45 minutes old, **exit without touching the repository.**
- If the lock is stale (heartbeat older than 45 minutes), verify `git status` and the checkpoint, log the takeover with the old session ID, then take the lock.
- While working, update the heartbeat at least every 10 minutes and after every item. Release the lock when you stop for any reason.
- A manually started owner session may be told to take the lock over; in that case the scheduled run will see a fresh heartbeat and exit.

### 11.5 Scheduled run behavior (every 30 minutes)

Each scheduled run, in a fresh session:
1. Read this directive, `EDUMID_STATUS.md`, the latest checkpoint, the Skill Usage Ledger, and the queue.
2. If `STATUS` is `COMPLETE`, `BLOCKED_ALL`, or `PAUSED_BY_OWNER`, **exit immediately** with a one-line note. (A scheduled run cannot pause or delete its own schedule; the owner does that.)
3. Check the lock (11.4). Verify git branch, SHA, working-tree state, and that recorded fixes and tests still exist.
4. File fresh Skill Gate Receipts, then work the queue using the auto-next rule until the session or turn limit ends, checkpointing after every item.
5. Write the checkpoint, update the heartbeat/lock, and report actual verified numbers.

All guardrails in Section 1 apply to scheduled runs exactly as to manual ones. A scheduled run never waits for owner approval: anything that needs approval goes to the blocker register and the run continues with other work. Scheduled runs never run destructive, migration, production, or branch operations.

### 11.6 Ready-to-use prompt for the 30-minute scheduled job (self-contained; paste it as the job prompt)

> **EdumID continuation run. You are starting a fresh session with no memory. Read EdumID_Hermes_Master_Directive.md fully, especially Sections 1, 2, 3 and 11. Then read EDUMID_STATUS.md; if STATUS is COMPLETE, BLOCKED_ALL or PAUSED_BY_OWNER, reply with one line and stop. Otherwise read the latest checkpoint, the Skill Usage Ledger and EDUMID_TASK_QUEUE.md, check EDUMID_AGENT.lock (exit untouched if another session's heartbeat is under 45 minutes old), and verify the git branch, SHA and working-tree state in the existing EdumID project. File valid Skill Gate Receipts, then work the queue item by item with the required skill chains: reproduce, root-cause, test first, repair, verify end to end, review, checkpoint, then immediately start the next unblocked item. Do not create a new project, repository, branch or worktree. Do not run destructive, migration, production or branch operations. Do not wait for approval; log blockers and continue other work. Update the queue, ledger, checkpoint, lock heartbeat and status file as you go, and finish by reporting actual verified numbers. Never fabricate completion, evidence or skill usage.**

### 11.7 Honest limits of this mechanism

- It cannot remove model quota, rate limits, context size, turn caps, or a sleeping/offline computer; it makes the work resume correctly after each of them.
- Each scheduled run is a full session. Frequent heavy runs consume quota, so the owner may lengthen the interval if cost or limits become a problem.
- "Fixes everything" means everything authorized, in scope, and unblocked. Owner decisions, Phase 1, and privacy/legal-sensitive scope stay blocked by design.

---

## 12. FOLDER BOUNDARY AND BACKEND-FIRST RULES

### 12.1 Path Map (build it first, obey it always)

In the baseline (Phase A), write a **Path Map** at the top of `EDUMID_TASK_QUEUE.md`: the verified project root (known to have been `D:\EDUMID`; verify) and the exact subfolders for each part, for example Flutter role app, web console, backend/API, database migrations, tests, and the audit/docs folder. Use the real folder names found in the repository; do not assume them.

- **Write zone:** only files inside the Path Map folders, and only files related to the queue item being worked.
- **Read-only zone:** everything else on the computer, including other projects, other drives, user folders, and system folders.
- **Never edit by hand:** `.git` internals, generated/build output, `node_modules`, and lock files except through normal package-manager commands the item requires.
- **Secrets:** `.env` and credential files may be read only as needed to configure the project. Never print, copy, log, or commit their values.
- **Hermes' own files** (its config, cron jobs, memory) may be changed only where this directive tells you to (queue, status, lock, ledger, checkpoint files) or when the owner approves.
- No new top-level folder, new service, new app, or duplicate module may be created to "fix" something. Fix the existing file where the problem lives.

### 12.2 Path check on every change

1. **Before writing:** confirm the target path is inside the Path Map write zone. If not, stop that change and log it.
2. **Before each batch:** run `git status` and record it.
3. **After each batch:** run `git diff --stat` and confirm only expected files changed, all inside the write zone and all tied to the queue item. If an unexpected file changed, undo only your own unintended change (never owner changes), log it, and ask the owner if unsure. Never use reset, clean, or force operations.

### 12.3 Backend-first priority (owner reports more backend issues)

Backend defects block everything above them, so after the baseline:

1. Run the backend audit (Phases D and E) **before** UI fidelity work. Queue backend items ahead of UI items of the same priority.
2. Start with: API health and base URL per environment (the endpoint-reachability preflight), authentication and refresh tokens, role checks and tenant scoping on every route, request/response schemas, real persistence for each UI action, mock/hardcoded responses, wrong paths or methods, and error handling.
3. Backend fixes go in the **existing backend folder and structure**. If an API contract changes, update the Flutter/web clients and the tests in the same batch, and re-run the affected E2E journey.
4. **Database rules:** no database or architecture switch. Test only against a non-production test database with synthetic data. Every migration needs owner approval, a backup, and a rollback plan. Never run destructive data operations. Never point tests at production data.
5. Log every backend change in the defect register with root cause, changed files, regression test, and the E2E retest that proves the UI reaches the real endpoint.

### 12.4 Owner safety net (done by the owner, outside Hermes)

Before the first run, the owner takes a backup (a Git commit of current work or a zipped copy of the project folder). Hermes does not create backups by making new branches or repositories. This protects the project even if an instruction is misread.

---

## 13. ENDPOINT GAP INVENTORY AND OWNER SCOPE AUTHORIZATION

The owner reports many "no endpoint" errors in the Android app, including for small roles such as Student. The cause could be a missing backend implementation or a wrong link between app and backend. Do not guess; classify every case.

### 13.1 Endpoint Gap Inventory (build this in Phase A/D, before seeding the queue)

Search the Flutter app and web console source for the base URL, HTTP client, route constants, and every API call. For each one record:

| Role | Screen / action | URL + method the client calls | Backend route exists? | Status |
|---|---|---|---|---|

**Status values:**
- `LINKED_OK`: client and backend match and persist real data.
- `EXISTS_MISLINKED`: backend route exists but the client uses a wrong base URL, path, method, parameters, API version, auth header, or environment config.
- `MISSING_IMPLEMENTATION`: no route/controller/service/database support exists.
- `PARTIAL`: route exists but returns a stub, mock, or hardcoded result, or does not persist.
- `BLOCKED_SCOPE`: the role/feature is not authorized in Section 13.3, Phase 1, or an unresolved owner decision.

### 13.2 Fix rules by status

- **EXISTS_MISLINKED:** align client and backend to the approved API contract (or the existing backend if there is no contract). Fix configuration per environment (no `localhost` on devices, correct HTTPS/cleartext settings). Add a test, then re-run the affected journey.
- **MISSING_IMPLEMENTATION:** build it in the existing backend folder following the project's existing module structure and patterns, with authentication, role and tenant checks, validation, real database persistence, error handling, and tests. Any migration needs owner approval, a backup, and a rollback plan. Then connect the app and run the full E2E journey.
- **PARTIAL:** replace the stub with a real implementation using the same rules as above.
- **BLOCKED_SCOPE:** do not build. Put it in the blocker/decision register with the exact owner question.
- Every item becomes a queue entry, ordered by dependency: authentication/session first, then shared lookup data, then each role's journeys.
- Replace generic "no endpoint" messages in the app with accurate, user-safe errors that distinguish no connection, not authorized, and not found, without hiding real failures.

### 13.3 Owner Scope Authorization (the owner fills this in before the first run)

Hermes may build or complete backend endpoints **only** for roles checked below, or roles already marked in-scope in the approved PRS/owner rulings. Unchecked roles are queued as `BLOCKED_SCOPE` until the owner checks them.

**Owner instruction (7 Dec 2026): all roles below are authorized for backend build now.**

```
[x] Owner
[x] Super Admin
[x] Main / Default Vendor
[x] Sub Vendor
[x] Principal
[x] Vice Principal
[x] Teacher
[x] Photographer / Data Collector
[x] Designer / Pre-Press
[x] Production Manager
[x] Machine Operator
[x] Accountant (web only)
[x] Student
[x] Parent
[x] Driver (no GPS / live tracking)
[ ] Other: ______________
```

Ticking a role authorizes its in-scope features only. The guardrails in Section 1 (Phase 1, unresolved owner decisions, privacy/legal) still apply. **Updated 9 Dec 2026: see Section 20.** Driver GPS with safeguards is now approved (20.4), Accountant is web only (20.5), and the role list gains Super Principal (20.6).

If a role is not in the PRS and not checked, ask the owner; do not invent its requirements.

---

## 14. KNOWN ISSUES SEED (observed by the owner on an Android debug build, 7 Dec 2026)

Seed these into `EDUMID_TASK_QUEUE.md` first, then confirm each against the real code and backend (do not trust this table over the source). The app currently shows "honest-blocked" dialogs and "sample data / backend feature not wired" banners instead of faking success. That is **correct behavior until the real endpoint exists**: never replace a blocked dialog or demo banner with a fake success; remove it only after the real endpoint is built, wired, and E2E-tested.

| Screen (as labeled in app) | What the app says | Likely status | Proposed work | Owner decision needed |
|---|---|---|---|---|
| T5 Student record > Verify data (Teacher) | No teacher-scoped verify endpoint; proof review is vendor-scoped (`POST proofs/:proofId/review`, `@RequireScope(vendor)`) | MISSING_IMPLEMENTATION | Add a teacher-scoped verify endpoint only if the PRS allows teachers to verify; never loosen the vendor scope | Should teachers verify data, and what exactly may they verify? |
| T5 Request correction (Teacher) | (button present; confirm real behavior) | Verify | Audit the real call and endpoint | Who receives correction requests? |
| S1 Home > Contact School | Contact is inside student vCard (`GET /api/student/vcard`); no separate contact/dial endpoint; opens vCard instead of calling | Client-side gap (backend data exists) | Use the vCard contact data to start the phone dialer if the prototype shows a call action | Confirm call action is intended |
| S6 More > Privacy & security | Student session/permission management has no confirmed endpoint; sessions revoked via `POST /auth/logout` | MISSING_IMPLEMENTATION (or scope-limited) | Decide the real content of this screen from the PRS; build only what is specified | What should this screen manage for students? |
| S6 More > School information | Read uses client-scoped `GET /school/overview`; student token has no confirmed permission; notices route is student-reachable; details are prototype sample | MISSING_IMPLEMENTATION (student-scoped read) | Add a student-scoped read-only school info endpoint with tenant isolation, wire the screen | Which school fields students may see |
| S6 More > Theme | Device-local; no endpoint persists it; left view-only | Client-side gap | Persist on the device if the prototype shows it working; no backend needed unless the PRS says sync | Device-only or synced? |
| S6 More > Biometric unlock | Device-local; no backend endpoint; blocked rather than faking enrolment | Client-side gap | Implement real device biometric enrolment/unlock locally with the platform's capability; no fake enrolment | Confirm feature is in scope |
| S6 More > Notifications | Text shows "channels sync through `PUT /api/auth/profile`" | Verify | Confirm the endpoint exists, supports students, and persists | |
| S6 Log out | Shows "Signed out. Please relaunch to sign in again." | UX defect (dead end) | After logout, navigate to the login screen and clear session state | none (P2 fix) |
| S7 Attendance | Student gets `403 CLASS_NOT_ASSIGNED` on attendance routes; values shown are demo (93%, 142/10/2/1 of 152) | MISSING_IMPLEMENTATION (student-scoped read) | Add a student-scoped attendance read for the student's own record, tenant-isolated | Confirm students see own attendance |
| S7 Request attendance correction | Correction is `PATCH /attendance/:id/override` (C16), Principal-only | MISSING_IMPLEMENTATION (a request workflow) | Build a separate student "request correction" workflow that creates a request for the teacher/principal; keep the Principal-only override untouched, never expose it to students | Who reviews and approves requests? |
| S9 Timetable | "Sample data, design prototype; backend feature not wired" | MISSING_IMPLEMENTATION | Student-scoped timetable read endpoint, wire the screen, remove the banner after E2E | |
| S10 Profile > Edit details | Needs a student profile write endpoint; only confirmed reads are `GET /school/profile` (school roles) and the student ID-card projection | MISSING_IMPLEMENTATION | Student profile read and a controlled edit/request endpoint; respect field rules (for example admission number is not editable) | Which fields students may edit, and whether edits need approval |
| S10 Profile > Send | Sending profile to school office has no confirmed endpoint | MISSING_IMPLEMENTATION | Build a submit-to-school-office workflow with an audit trail | What does the school office receive and do? |
| S11 Documents | "Sample data, design prototype; backend feature not wired" | MISSING_IMPLEMENTATION | Permission-controlled student documents endpoint (ID card, circular, certificates, report card, others); Transfer Certificate stays restricted | Which documents students may download |
| S12 Live Bus Tracking (Transport) | Demo; "school bus tracking is a Phase 2 feature" | BLOCKED_SCOPE | Do not build. Keep the screen clearly labeled; no GPS/live tracking | Phase 2 authorization and privacy/legal sign-off |

**Rules for this seed:**
- None of these may be fixed by weakening RBAC, reusing a vendor/principal/client-scoped route for students, or removing a permission check.
- Each student-scoped endpoint must enforce that a student can only access **their own** data within their own school/tenant.
- Each fix follows the full chain in Section 2.3 and ends with an E2E test on the Android app.
- Student-role work requires `[x] Student` in Section 13.3. Teacher work requires `[x] Teacher`. If either is unchecked, mark the item BLOCKED_SCOPE and ask the owner.

---

## 14. KNOWN ISSUES FROM THE OWNER'S DEVICE SCREENSHOTS (SEED THESE INTO THE QUEUE FIRST)

The owner tested the Android debug build (demo school GVPS-1102 Green Valley Public School) on 7 Dec 2026 and reports: **almost every option is only text, a dialog, or dummy data, with no real action.** The screenshots show "honest-blocked" dialogs ("no confirmed endpoint for the student role") and banners saying "Sample data — design prototype (backend feature not wired)". The owner wants these made functional.

**Prerequisite:** the owner must confirm the Student and Teacher roles in Section 13.3 (or state in writing "Owner authorizes Student and Teacher backend work now"). Until confirmed, queue these as `BLOCKED_SCOPE` and ask once; do not stall other work.

### 14.1 Completion rules (these override any earlier completion claim)

1. **An honest-blocked dialog is not completion.** It is correct behavior only until the real endpoint exists. Such an item counts as BLOCKED/PARTIAL/FAILED and stays in the queue until the real endpoint is built, wired, and verified E3/E4.
2. **A screen showing sample/demo data is PARTIAL.** Remove the "sample data" banner only after the screen is wired to real, role-scoped data.
3. **Do not "fix" a missing endpoint by adding another blocked dialog or hardcoded data.** The only allowed blocked dialog is for a `BLOCKED_SCOPE` item.
4. Earlier progress reports that counted these screens as done are not trusted. Re-verify them from scratch.
5. Follow the Section 13.2 rules per status. Do not weaken RBAC to unblock a screen: add a proper **student scope** that follows the project's existing scope pattern, with school (tenant) isolation and own-record isolation (student A must never read student B). Include security tests for both.

### 14.2 Pre-classified findings

| ID | Screen (app code) | What the app says / shows | Status | Required fix | Owner decision needed |
|---|---|---|---|---|---|
| K1 | Teacher: Student record, Verify data (T5) | No teacher-scoped verify endpoint; proof review is vendor-scoped (`POST proofs/:proofId/review`, `@RequireScope(vendor)`) | MISSING_IMPLEMENTATION | Add a teacher-scoped verify endpoint with class/tenant checks and audit log. Do not loosen the vendor scope. | Confirm teachers verify data per PRS, and what it changes in status. |
| K2 | Student: More, Privacy & security (S6) | No confirmed endpoint for session management for students (logout exists: `POST /auth/logout`) | MISSING_IMPLEMENTATION | Student-scoped session list and revoke if PRS requires it; real data-policy content. | Confirm required scope of this screen. |
| K3 | Student: More, School information (S6) | School read is client-scoped `GET /school/overview`; student token lacks permission; details are prototype sample | EXISTS_MISLINKED (permission) | Add a student-scoped read of own school (read-only) through proper RBAC; show real data. | None if read-only. |
| K4 | Student: More, Theme (S6) | Device-local preference, left view-only | CLIENT_ONLY | Persist and apply the theme on the device; no backend needed. | None. |
| K5 | Student: More, Biometric unlock (S6) | Device-local capability, blocked | CLIENT_ONLY | Implement real device biometric enable/disable with secure local storage. | None. |
| K6 | Student: More, Notifications (S6) | Says channels sync through `PUT /api/auth/profile` | VERIFY | Confirm that endpoint exists for students and persists; test round-trip. | None. |
| K7 | Student: sign-out (S6) | Snackbar "Signed out — please relaunch to sign in again" | DEFECT (client) | After sign-out, clear state and navigate to the login screen. No relaunch needed. | None. |
| K8 | Student: Profile, Edit details (S10) | Needs a student profile write endpoint; only reads exist | MISSING_IMPLEMENTATION | Build the student profile update with field-level rules (for example admission number is not editable, per the permissions screen), validation, audit log, and an approval/change-request flow if the PRS requires one. | Which fields students may edit directly vs by request. |
| K9 | Student: Profile, Send (S10) | No endpoint to send the profile to the school office | MISSING_IMPLEMENTATION | Build submit-profile: creates a submission record visible to the school office role, with notification and status. | Who receives it and what states it has. |
| K10 | Student: Home, Contact School (S1) | Contact is inside `GET /api/student/vcard` (C28); quick action opens the vCard screen instead of calling | PARTIAL | Use the vCard data to open the phone dialer for the school and helpline; verify the vCard returns real contacts. | None. |
| K11 | Student: Attendance (S7) | Student gets 403 `CLASS_NOT_ASSIGNED` on attendance routes; screen data is demo; override is Principal-only (`PATCH attendance/:id/override`, C16) | MISSING_IMPLEMENTATION | (a) Student-scoped read of own attendance. (b) A separate attendance-correction **request** endpoint: the student creates a request, the authorized role approves. The override stays Principal-only and is never given to students. | Who approves correction requests. |
| K12 | Student: Timetable (S9) | "Sample data, backend feature not wired" | MISSING_IMPLEMENTATION | Student-scoped timetable read from the student's class/section, and confirm the school can configure it. | None. |
| K13 | Student: Documents (S11) | Sample data banner; items: Student ID Card, School Circular, Academic Certificate, Transfer Certificate (Restricted), Report Card, Other Documents | MISSING_IMPLEMENTATION / PARTIAL | Student-scoped document list with school-controlled permissions (Authorised/Restricted), secure view/download, audit log. Use the existing ID-card projection for the ID card. | Source and storage of each document type. |
| K14 | Student: Live Bus Tracking (S12) | Demo values; labelled "a Phase 2 feature" | BLOCKED_SCOPE | Do not build GPS or live tracking (Phase 2, legal/privacy). Do not present made-up live values as real. | Keep as coming-soon, or hide, until Phase 2. |

### 14.3 Order of work for these items

1. **Foundation:** student scope in RBAC, school + own-record isolation, student token permissions, security tests.
2. **Student read endpoints:** K3, K11(a), K12, K13, K10, K6 verification.
3. **Student write endpoints:** K8, K9, K11(b).
4. **Other roles and sessions:** K1, K2.
5. **Client-only fixes:** K4, K5, K7 (can run in parallel with the above if they do not touch backend files).
6. After each item: remove the blocked dialog or sample banner, wire the real data, run the E2E journey on the device build, update the ledger.

---

## 15. APP-WIDE SWEEP: THE SAME PROBLEM EXISTS FOR ALL ROLES

The owner states that the same behavior (blocked "no confirmed endpoint" dialogs, sample/demo data, controls with no real action) exists for **all users and roles** of the app, not only Student and Teacher. Treat this as a **systemic** problem. Section 14 is only a starting sample of it.

### 15.1 Mechanical inventory (do this first, before the device walkthrough)

Search the whole Flutter app and web console source and list every instance of:
- the text "no confirmed endpoint", "honest-blocked", and the **shared blocked-dialog helper** (find its definition and every call site),
- "Sample data", "design prototype", "backend feature not wired", "(demo)", "demo", "Phase 2",
- hardcoded lists, fixtures, mock or sample data files, and repositories/providers that return static data,
- buttons or tiles whose action is empty, only shows a dialog or snackbar, or navigates nowhere.

Record for each: file, line, screen code, role, the action it should perform, and marker type. This list feeds the Endpoint Gap Inventory (Section 13.1). Every row gets a status.

### 15.2 Device walkthrough per role

For every role in the PRS, log in on the real device build and tap every control on every screen. Record anything that shows a dialog, demo data, or does nothing. Reconcile with the code inventory: anything seen on the device but not in the inventory (or the reverse) is a gap in the inventory and must be fixed. Use `computer-use` or `dogfood` where available; otherwise ask the owner for screenshots of that role.

### 15.3 Fix the systemic cause first

Identify the shared causes and fix them at the shared level before fixing individual screens:
1. **Data layer:** replace prototype/static data sources with real API-backed repositories, keeping the approved prototype visuals.
2. **API client:** one correct client layer per environment (base URL, auth header, refresh, error mapping) used by every role.
3. **Backend scopes:** backend routes are currently scoped to a few roles (for example vendor, client, principal). Add or complete the scope for every in-scope role, following the existing scope pattern, with school (tenant) isolation and own-record isolation, plus security tests.
4. **Blocked-dialog helper:** keep it only for items that are truly `BLOCKED_SCOPE`. Every other call site must be replaced by the real action.

### 15.4 Priority across roles

1. Authentication, session, token, and RBAC scopes for **every** role (login to the correct home screen with real data).
2. The **core ID card business journey** across roles: data collection, verification, proof, approval, production, dispatch, delivery, reprint. This is the product's main value, so it comes before secondary screens.
3. Role dashboards, lists, search, and status views with real data.
4. Secondary screens (documents, timetable, notices, notifications, profile).
5. Client-only settings (theme, biometric, language, dial actions, logout navigation).

### 15.5 Queue and metrics

- One queue item per (role, screen, action). Group reports by role.
- Every checkpoint reports, per role and overall: verified items / total, **blocked dialogs remaining**, **sample-data screens remaining**, and controls with no action remaining. These three counts must trend to zero except for `BLOCKED_SCOPE` items.
- A role is not "complete" while any of its controls is a dialog, sample data, or no-op, unless that control is `BLOCKED_SCOPE` and documented.

### 15.6 Scope

Tick every role in Section 13.3 that is in the approved PRS. Driver live GPS/tracking (Phase 2, privacy), mobile Accountant if the PRS says web-only, and Phase 1 items stay `BLOCKED_SCOPE`.

### 15.7 Expectation

This is a large body of work. Do not shortcut it by hiding, relabeling, or replacing dialogs. Work in checkpointed batches across sessions, report real numbers, and keep the queue as the single source of truth.

---

## 16. OWNER-RUN CODE INVENTORY (BASELINE, 8 DEC 2026) AND ROOT-CAUSE GROUPING

The owner searched the Flutter source and pasted the results. Use this as the starting inventory for Section 15.1. Re-run the same searches yourself first and reconcile; the code is the truth, this list is a baseline.

**Known locations:** Flutter app at `D:\EDUMID\03_SOURCE_CODE\mobile` (screens in `lib\<role>\`, tests in `test\`). The backend location was not shown: find it and add it to the Path Map. Do not assume it.

### 16.1 "Sample data" banners in `lib` (40 lines, excluding tests and doc comments)

| Role folder | Banners | Reason given in the code | Backend/app fix needed |
|---|---|---|---|
| designer | 13 | No designer-scoped endpoint; design module is vendor/client-scoped | Add a designer scope to the design module (list/read/update per PRS) with tenant and assignment checks. One fix should remove all 13. |
| student | 8 | Design prototype data; backend feature not wired | See Section 14 (K-items). |
| driver | 8 | No driver-scoped data endpoint; transport is client-scoped | Driver-scoped reads (own route, stops, trips, student lists). No GPS or live tracking. |
| operator | 4 | No operator job-list GET endpoint | Operator-scoped GET for job list/detail, plus status updates. |
| vendor | 4 (3 in `vendor_screens.dart`, 1 in `vendor_app.dart`) | Share/reach metrics have no GET endpoint; a vendor list has no GET endpoint; the print-job journey is only a seed; no share endpoint | Add the missing GET/list endpoints; share endpoint only if the PRS includes it. |
| accountant | 3 | School invoice ledger not reachable (empty or 403) | Accountant-scoped ledger access, but see the decision in 16.4 first. |

Also found:
- **principal:** `principal_members.dart` uses prototype mock collections (`PrData`). Replace with real API data.
- **Honest-blocked screens ("no confirmed endpoint" / campus-scoped):** `owner_screens.dart`, `owner_app.dart`, `school_app.dart`, `coordinator_app.dart`, `sp_app.dart` (the code says cross-campus access is blocked), and 13 per-screen blocked-reason parameters in `student_screens.dart`.
- **vendor:** change-password and some design stubs have no confirmed endpoint (`vendor_screens.dart`, around line 296). Build them.
- Roles with no hits here (for example Teacher, Photographer, Production Manager, Parent) may use different wording. Do not assume they are complete; check them in the walkthrough.

### 16.2 Tests that lock in the dummy state

Some widget tests assert the sample-data text (for example `test\widgets\driver_app_widget_test.dart`, around line 92), and the accountant test expects none in one case. When a screen becomes real, **update the test to assert the real data and behavior.** Never delete a test or loosen it to hide a failure. Record every such test change in the ledger with the reason.

### 16.3 Fix by root cause, not banner by banner

Roughly six backend gaps explain about 35 of the 40 banners: designer scope (13), driver scope (8), student scope (8), operator job list (4), vendor GET endpoints (4), accountant ledger (3, pending decision). Fix each gap once in the backend, wire the screens, and then remove the banners it covers. Order, following Section 15.4: the ID-card production journey roles first (vendor, designer, operator), then principal, then driver (non-GPS), then student (Section 14), then owner/school/coordinator/sp blocked screens (after the decision in 16.4), then accountant.

### 16.4 Owner decisions needed (ask once, continue other work meanwhile)

1. **Accountant mobile:** the code has mobile accountant screens, but the PRS may say Accountant is web-only. Is the mobile accountant app in scope? If not, mark those 3 banners `BLOCKED_SCOPE` and do not build them.
2. **Cross-campus access:** what may Owner, SP, School, and Coordinator see across campuses, and with which permissions? Do not open cross-campus access without a written rule.
3. **Vendor social/share features:** in scope now, or later?

### 16.5 Baseline numbers to track

At every checkpoint re-run the same searches and record: "Sample data" banners in `lib` (baseline **40**), per-role counts above, "no confirmed endpoint" / honest-blocked markers, and mock-data providers. Targets: banners 0 and blocked markers 0, except for documented `BLOCKED_SCOPE` items. A falling count without matching commits and tests is not accepted as progress.

---

## 17. CORRECTIONS AFTER REVIEWING HERMES' RECENT GIT LOG AND GIT STATUS

These rules close gaps found when the owner's git log and git status were reviewed (8 Dec 2026). They override anything earlier in this file that is weaker.

### 17.1 Directive integrity

At the first read, record this file's SHA-256 in `EDUMID_STATUS.md`. At every run, recompute it and compare. If the file is missing or the hash changed, stop and tell the owner. Never recreate or rewrite it from memory. Never edit, move, rename, or delete it.

### 17.2 Prototype and design folders are read-only

`02_DESIGN` (all prototypes and design files) is read-only for you. At every checkpoint run `git diff -- 02_DESIGN`; it must be empty unless the owner approved a change in writing (quote the message). If a prototype looks wrong or inconsistent, log the discrepancy and ask. Never edit a prototype to make the app match it.

### 17.3 Environment and data safety

1. Map every environment (local, dev, "live"/hosted) to the exact database it uses. State whether any database contains **real school or student data**. If you cannot tell, treat it as real.
2. E2E tests, probes, and seed scripts must **never write to a database that may hold real data.** Use a separate test database or schema with synthetic data.
3. Read-only probes against a live system need owner approval, and no personal data may appear in logs, reports, or commits.
4. Tests must use unique per-run identifiers and clean up the rows they create, so shared databases are not polluted.
5. Do not deploy to any hosted environment (for example the Railway setup, `nixpacks.toml`, `.railwayignore`) without owner approval and a rollback plan.

### 17.4 Honest-empty endpoints and migrations

- An endpoint that returns empty arrays because its table does not exist (for example student timetable, documents, events, transport) is **PARTIAL**, never complete.
- **Migration Approval Pack:** do not stall on missing tables. Draft all needed migrations at once in a single file (up and down SQL, result on the test database, backup plan, risk) and request one owner approval. The owner may pre-approve additive-only migrations (new tables or columns) on the test database. Anything that drops or deletes data always needs explicit approval.
- Never delete a migration file or a migration chain. Never apply a migration to a live database without approval.

### 17.5 Owner decisions

Record each owner decision with the owner's own words (quoted) and the date. You may apply a safe default only if it is labeled **PROVISIONAL** and is not counted as an owner decision. Destructive actions (deleting files, migrations, data) need the owner's explicit message quoted in the record. At the next checkpoint, list every recorded owner decision so the owner can confirm each one is theirs.

### 17.6 Reporting: three metrics, honest denominator

- Report **mobile (per role)**, **web**, and **backend** completion separately, plus the overall number. A single overall percentage that is mostly web consoles and backend journeys must not be presented as Android app completion.
- The denominator must include every mobile screen and control found in the Section 15 inventory. The owner pre-approves adding these missing in-scope items. The denominator may not shrink without the owner's recorded approval.
- Always include the banner baseline from Section 16 (40) and the current count.

### 17.7 Efficiency

- Every run advances at least one real build item. Verification-only runs are allowed only when no unblocked build item remains.
- Documentation/tracker commits must not outnumber code commits in a checkpoint. Update the tracker once per item, not repeatedly.
- Report what changed on the device, not only in documents.

### 17.8 Repository hygiene

- Do not leave work untracked: commit it (per the project's commit rules) or list it for the owner.
- No memory dumps (`*.hprof`), no real photos, and no student data in the repository. Remove them from the working tree only with owner approval, and propose adding them to the ignore list.
- No GPS simulator or tracking code (live tracking is Phase 2 and `BLOCKED_SCOPE`).
- No duplicate copies of the same file in two folders; ask which is canonical.

### 17.9 Schedule interval

Section 11 describes a 30-minute schedule. The owner's actual setting is whatever `EDUMID_STATUS.md` records. Use that, and never change the schedule yourself.

### 17.10 Phase definitions (ask the owner once and record the answer)

Section 1 says Phase 1 is unauthorized, but the repository contains Phase 1 reports and the app labels bus tracking as Phase 2. **ANSWERED on 9 Dec 2026: see Section 20.11.** Phase 1 is the ID-card and printing work; Phase 2 is school management.

---

## 18. PRS GAPS AND CONTRADICTIONS: PROPOSE, DECIDE, BUILD

### 18.1 The problem

The owner reports that the PRS left many flows without a defined end (correction, parent verification, photo upload and editing, reprint authority, and others), and that this affects every user. Earlier rules said "do not invent requirements", so such flows were stopped with a blocked dialog. **A blocked dialog is not an acceptable final state for a flow the product needs.**

### 18.2 Rule change

"Do not invent" means do not build silently. For a PRS gap or contradiction you must **propose a complete workflow and ask the owner once.** You may not simply block it. Every blocked dialog or "no endpoint" marker must reference a queue ID and a Decision Pack item ID, or be `BLOCKED_SCOPE` with the owner's quoted words. You may not edit the PRS yourself; propose amendments in the Decision Pack.

### 18.3 Gaps and contradictions already observed (owner screenshots, 8 Dec 2026). Put these in the Decision Pack first.

- **G1 Correction requests** (Teacher T5 "Request correction", Parent P6 "Correction Request", Student attendance correction). There is no corrections module and no `POST /api/corrections`; the flow is marked unresolved. The existing student-record write (`PATCH /api/school/students/:id`) is a client-scoped school-role route, not for parents. Propose one unified Correction Request module: who may raise (parent, teacher, student), what can be corrected (student fields, photo, attendance), who reviews, states (submitted, under review, approved or rejected, applied), who applies the change, audit, notifications, and a history list (the parent screen already expects `GET /parent/corrections`).
- **G2 Parent verification** (Parent P3 Proof Verification). There is no parent verify endpoint. Proof sign-off (`POST /api/school/proofs/:id/sign-off`) is Principal-only (`proof.approve`). Propose a separate parent confirmation record (not an approval), and decide whether it is mandatory before Principal sign-off, any deadline or escalation, and what "report an issue" creates.
- **G3 Teacher verify data** (Teacher T5): a teacher-scoped verify endpoint (see K1).
- **G4 Reprint authority** (Teacher T10). The screen text says the final decision is the Principal's (C25), but the blocked dialog says approval belongs to the vendor-side approver or Super Admin (C38/C57) and the teacher only records the reason and forwards. **The PRS contradicts itself.** The screen also shows Approve and Reject buttons that always block. A screen must never show an action the role cannot perform. The owner must choose the authority; then the teacher sees "record reason and forward", and Approve/Reject appear only for the deciding role.
- **G5 Photo upload and editing.** Propose the full lifecycle: who uploads (parent, student, teacher, photographer), capture or file upload, quality check (the app mentions AI-assisted face quality), review and approval ("approved photo requires authorised workflow"), replacing an approved photo through a correction request, storage, and privacy.
- **G6 Profile edit and send** (Student/Parent): which fields are editable directly and which by request (K8, K9).
- **G7 Attendance correction** (K11).
- **G8 Every other flow** found in the Section 15 inventory or walkthrough that has no defined end.

### 18.4 The Decision Pack (one file, written in the same session, no waiting)

Create `EDUMID_PRS_DECISION_PACK.md` in the project's existing docs location. For each gap include: ID, roles involved, PRS clause IDs found (quote only clause IDs that exist, never invent them), what is missing or contradictory, the proposed end-to-end workflow in plain text (steps, role at each step, states, endpoints, tables, notifications, audit, privacy), two alternatives, a recommended default, effort, and risk. Order items by how many roles and screens each one unblocks. Then continue building everything that does not depend on the pack.

### 18.5 Owner approval and build

The owner approves per item ("G1: approve recommended", "G4: option B") or in one message ("approve all recommended defaults"). Record the owner's exact words and the date. On approval, queue the build immediately: backend endpoint and tables (through the Migration Approval Pack, Section 17.4), app wiring, tests, and the device E2E journey.

### 18.6 Completeness rule

Every user-initiated action must have a defined end state (success, failure, pending, and who sees it next) and a notification where relevant. In every role walkthrough (Section 15.2), a flow without an end is a gap and goes into the pack. The UI must not show controls that the role can never use.

---

## 19. THE ROLE MATRIX IS AUTHORITATIVE (`05_USER_ROLES_PERMISSIONS.md`) AND HOW IT CHANGES THIS FILE

### 19.1 Precedence

Read `05_USER_ROLES_PERMISSIONS.md` and `HERMES_RBAC_AUDIT_AND_REPAIR_PROMPT.md` in full. Where Sections 13.3, 14, 16.4, and 18 of this file conflict with the matrix, **the matrix wins**, except where the matrix itself conflicts with an approved PRS clause or owner decision: then record the exact conflict, ask the owner once, and keep working on everything unrelated (the matrix's own principle 9). The matrix does not authorize Phase 1, change the architecture, or approve unresolved owner decisions.

### 19.2 Authoritative role list

The 18 roles in the matrix: Primary Owner, Super Admin, Main Vendor, Sub Vendor, Principal, Teacher, School Coordinator, School Staff, Field Executive / Data Collector, Photographer, Designer, Pre-Press, Production Manager, Machine Operator, Accountant, Driver, Student, Parent. Section 13.3 is superseded by this list. Any role found in the code but not in the matrix (for example Vice Principal): keep its current behavior, do not remove it, and ask the owner once.

### 19.3 What the matrix resolves: build these now, do not wait for further decisions

- **Correction requests (G1):** Student and Parent submit correction requests; authorized school users (Teacher in assigned classes, Principal, Coordinator) edit directly within scope. Teachers also submit correction/change requests on proofs. Build the Correction Request module accordingly, with states, audit, notifications, and the history list the Parent screen expects.
- **Verification (G2):** Parent verifies the linked child's information; Student verifies own information. Build parent and student verify endpoints that record a confirmation. This is separate from proof approval and proof lock, which stay with the designated roles.
- **Photos (G5):** Student and Parent upload or update a photo where the workflow permits; Photographer and Data Collector capture, upload, and replace; Teacher and Principal upload. Changes to verified master data go through a correction request.
- **Teacher verify (K1/G3):** a Teacher verifies student information and marks data complete or incomplete for assigned classes. Build this teacher-scoped endpoint. Proof approval is not part of it; teachers view proofs and submit correction/change requests.
- **SUPERSEDED by Section 20.1 (owner decided: the Principal approves, the vendor then sends to the Production Manager).** **Reprint (G4):** eligible roles (Teacher, Principal, Coordinator, vendors, Student, Parent through the school workflow) **submit** reprint requests. Approval is a separate permission held by the Production Manager within the assigned workflow, a vendor-level approver where explicitly authorized, and Super Admin. The Teacher screen must not show Approve/Reject; it shows submit/forward. **Open conflict:** the Teacher screen text says the Principal makes the final decision (C25), while the blocked dialog says vendor-side or Super Admin per C38/C57. Implement the matrix, label it PROVISIONAL, and ask the owner to confirm.
- **Attendance:** Teacher and Principal mark, correct, and save directly within scope. There is no student attendance-correction request.
- **Student profile (K8/K9):** a Student does not directly edit verified school master data. A Student submits correction requests and may update own photo. "Send" means submitting verification or correction through those endpoints.
- **Delivery:** School Staff and assigned delivery staff confirm receipt and record the receiving person's name.
- **Driver:** assigned trips and routes, start/end trip, pickup and drop marking, incident reports. Build all of this now (without GPS).
- **Accountant:** operational financial permissions as listed; the device/platform policy (web or mobile) is separate from the role.

### 19.4 What the matrix removes or limits (corrects Section 14 and earlier text)

- **SUPERSEDED by Section 20.3 (owner approved attendance, timetable, and documents as a separate module with real data; fees, homework, and exams stay unauthorized).** **Student ID app scope excludes attendance, fees, timetable, homework, and exams** unless separately approved. So K11 (attendance), K12 (timetable), and the non-ID parts of K13 (circulars, certificates, report cards) become `BLOCKED_SCOPE`. Do not build them. Ask the owner whether to remove, hide, or separately approve those Student screens. Only the ID-card digital copy, proof, and status are clearly in scope.
- K2 (privacy/session management) and K3 (school information read) are not listed for Students. Keep existing logout behavior, and ask the owner whether to keep these screens.
- **SUPERSEDED by Section 20.4 (owner approved GPS during a trip with driver consent, with the safeguards listed there).** **Driver GPS:** the matrix allows GPS sharing during authorized trips only "subject to approved privacy, consent, and device controls", which are not yet approved, and the app labels bus tracking Phase 2. Keep live GPS and the Student bus-tracking screen `BLOCKED_SCOPE` until the owner approves the privacy and consent design. Everything else for Drivers proceeds.

### 19.5 RBAC method (merged from both prompts)

Use the project's existing RBAC schema and permission naming; do not create a parallel system. Use action-level permissions (view, create, edit, submit, assign, execute, approve, reject, soft-delete, permanent-delete, export, publish, override) with the correct data scope. Enforce on the backend, not only in the UI. A denied approval must never block authorized create, edit, or submit. No role may be view-only where the matrix lists operational actions. No wildcard permissions or unaudited overrides. Test with real authenticated accounts per role: allowed action, denied action, out-of-scope record, other tenant, direct API call bypassing the UI, and unchanged approved workflows. Preserve proof locks, approval gates, privacy rules, and deletion safeguards.

### 19.6 Reports

Produce one set of six files: `ROLE_PERMISSION_GAP_AUDIT.md`, `ROLE_PERMISSION_IMPLEMENTATION_REPORT.md`, `ROLE_PERMISSION_BACKEND_TEST_REPORT.md`, `ROLE_PERMISSION_FRONTEND_TEST_REPORT.md`, `ROLE_PERMISSION_TENANT_ISOLATION_REPORT.md`, `ROLE_PERMISSION_E2E_TEST_REPORT.md`. If an earlier instruction named `RBAC_*` files, do not duplicate content: keep each `RBAC_*` file as a short pointer to its `ROLE_PERMISSION_*` counterpart. Each report states scope, files inspected, roles and actions covered, changes, tests actually run with results, remaining gaps, exact unresolved owner decisions, evidence paths, and commit hash.

### 19.7 Progress reporting

Report RBAC progress with: roles inventoried (of 18), role/action pairs audited, gaps found and repaired, and pass/fail/blocked/not-run counts for backend, frontend, tenant isolation, and E2E. Add these to the Section 17.6 metrics (mobile per role, web, backend). Never give a percentage without a defined denominator.

### 19.8 Do not stall

A single owner ruling never stops unrelated work. Continue all clearly approved, non-conflicting permissions and workflows while the open questions in 19.9 wait.

### 19.9 Owner questions from this section: ANSWERED on 9 Dec 2026

All five were answered by the owner. See Section 20 (20.1 to 20.6) for the recorded decisions. Do not ask them again.

---

## 20. OWNER DECISIONS (RECORDED 9 DEC 2026, IN THE OWNER'S OWN WORDS)

Recorded from the owner's reply of 9 Dec 2026. These are owner decisions, not PROVISIONAL. They override conflicting text in Sections 13.3, 14 (K8, K9, K11 to K14), 16.4, 17.3, 17.5, 17.9, 18.3, 19.3, and 19.4. Where the owner's words do not cover a detail, build the recommended default, label it PROVISIONAL, list it in the Decision Pack, and keep working.

### 20.1 Reprint and correction flows (D1)

Owner: *"'lost and reprint' koi bhi karega teacher ya student to option c principal request manjoor karega aur vendor usko print manager ko bhejega, is process me data wahi rahega koi edit nahi hoga koi correction form open nahi hoga same data reprint me jayega."*

Owner: *"jab student se correction request aayegi to teacher usko approve karega, if teacher se fault hui hai to teacher correct karega aur higher authority principal, vice principal, coordinator ko bhejega aur wo approve karke usko vendor ko bhejega."*

Owner: *"A aur b both case me ye print cost school ko pay karni hogi."*

**Flow A, lost or damaged card reprint**
1. Requester: Teacher or Student. The Parent may also request through the school workflow, as in the role matrix (PROVISIONAL, since the owner named teacher and student).
2. The Principal approves or rejects the request.
3. On approval it goes to the vendor, and the vendor sends it to the Production Manager to print.
4. **The data is frozen.** The reprint uses the same stored card data and proof version. No edit is allowed and no correction form opens. The request must reference the original card record immutably.
5. The Teacher's screen shows only "submit request" and status. Approve and Reject buttons appear only for the Principal. (This resolves G4 and the C25 versus C38/C57 conflict.)

**Flow B, correction**
1. Student or Parent submits a correction request (form: student, incorrect information, correct information, reason, as on the existing screen).
2. The student's class Teacher approves or rejects it and applies the change. After approval it goes to the vendor (as a reprint if the card is already printed).
3. If the error was the Teacher's fault: the Teacher corrects it and sends it to a higher authority (Principal, Vice Principal, or Coordinator), who approves it, and then it goes to the vendor. A Teacher can never approve a correction of their own fault.

**Cost (both flows):** the reprint cost is paid by the school. Create the billable charge to the school and expose it to the Accountant and vendor finance under the existing invoice rules. Do not invent prices: use the project's existing pricing source, or list it in the Decision Pack if none exists. Check that the existing release/advance-payment gate applies correctly to reprints. PROVISIONAL: a correction made before the card is printed changes data only and has no reprint charge.

### 20.2 Vice Principal (D2)

Owner: *"B cordinator jaise rakhe."* The Vice Principal has Coordinator-equivalent permissions, keeps the role in the code, and is one of the approvers in the teacher-fault correction flow (20.1, Flow B). The Vice Principal does not approve lost-card reprints (Principal only) unless the owner says otherwise.

### 20.3 Student app: Attendance, Timetable, Documents (D3)

Owner: *"c"* (approve separately as a module with real data). These Student screens are now **approved and in scope**, built with real data. This overrides the matrix exclusion, and K11, K12, and K13 are back in scope. Fees, homework, and exams stay unauthorized.
- **Owner confirmed (9 Dec 2026):** *"Ha student ka attendance correction teacher k paas jayega."* The Student's attendance correction request goes to the class Teacher through the correction-request module.
- PROVISIONAL defaults: Attendance is read-only from teacher-marked records. Timetable shows the student's own class and section, configured by the school (Principal or Coordinator). Documents shows the ID card digital copy with QR plus other documents with school-controlled permissions (Authorised or Restricted), uploaded by authorized school staff.
- The owner says school management is Phase 2 (20.10). Build these as a **separate module** behind a switch, so it can be turned off without touching the ID-card features.

### 20.4 Driver GPS and bus tracking (D4)

Owner: *"b"* (GPS only during a trip with the driver's consent, and the parent sees only their own child's bus). This overrides `BLOCKED_SCOPE` for GPS (K14). Required safeguards:
1. An explicit in-app driver consent record (timestamp and notice version) before first use.
2. Location is shared only between Start trip and End trip, and stops automatically when the trip ends or the app closes.
3. A parent sees only the bus or route their linked child is assigned to. Never other buses, and never the child's own location.
4. No location data is exposed to any other role beyond what the role matrix allows.
5. Raw location points are kept only for a retention period the owner sets. PROVISIONAL default: keep trip summaries, purge raw points quickly, and ask the owner for the retention period.
6. Meet the platform rules for background location permission.
7. Build and test on fake drivers and test data. The existing `gps-simulator.mjs` may be used for tests but must live in the scripts/test folder and be committed or listed.
8. Replace the demo values on the Student bus-tracking screen (ETA, speed, capacity, driver name) with real trip data.
Open release gate (not a build blocker): the owner should get legal advice on consent and privacy rules for children's transport data before real use. Record it in the blocker register.

### 20.5 Accountant (D5)

Owner: *"a"* (web only). Remove the Accountant screens from the mobile app in one reviewed commit (no reset or force operations). An Accountant who logs in on mobile sees a clear message to use the web console. The web Accountant console must cover the functions. Update tests: keep web coverage, and do not delete coverage without replacing it.

### 20.6 Roles and campus visibility (D6)

Owner: *"owener aur super principal (sp) sab dekhe baki sirf apna campus."* SP means **Super Principal**. Owner and Super Principal can see all campuses; every other role sees only its own campus. Super Principal is a 19th role not in the role matrix: add it.

**Owner confirmed (9 Dec 2026):** *"Super principal ko utne hi permission hai jitne principal ko hai bus wo multi campus work kar sakta hai."* The Super Principal has **exactly the Principal's permissions** (view and act, not view-only) and can work across multiple campuses.
- Add a campus selector for the Super Principal. Every action is checked against the Principal's permissions for the selected campus.
- PROVISIONAL guard: "multi campus" means the campuses of the same institution or group. The Super Principal must never reach another institution's campuses. Audit-log every cross-campus action with the campus ID.
- Build the cross-campus endpoints for the blocked Owner and SP screens with an explicit allow-list (Owner and Super Principal only), and add negative tests proving every other role is denied and that cross-institution access is denied for the Super Principal.

### 20.7 Vendor social and share (D7)

Owner: *"b"* (general posts only, without names or photos). Build share/social features that accept only general content and reject student names, photos, or any student data.

### 20.8 Photos and parent/student settings (D8)

Owner: *"Photo parent, student, teacher, principal vendor staff, vendor, photo collector koi bhi daal sakta hai but print k baad (teacher, staff, ya usse upar k user vice principal principal k) hi vendor tak jayega par school chahe to parent upload band kar sakta hai aur correction bhi band kar sakta hai parents aur students ka do alag alag setting toggle on and off in principal setting."*
- Parent, Student, Teacher, Principal, vendor staff, vendor, Photographer, and Data Collector may upload or replace a photo within their scope.
- A card and photo go to the vendor **only after** a Teacher, School Staff member, or a higher user (Vice Principal or Principal) sends it for printing. This is a hard approval gate enforced in the backend.
- Principal settings, per school: two separate groups, **Parents** and **Students**, each with ON/OFF for (a) photo upload and (b) correction requests. This is a PROVISIONAL reading of the owner's words (2 groups, 2 switches each, default ON). Enforce it in the backend; when OFF, the UI hides the control and the API denies with a clear message.

### 20.9 Correction approvers (D9)

Owner: *"teacher know student better so teacher approve correction request form student and parent, and if a teachers fault then principal, cordinator and vice principal are approver."* Same as Flow B in 20.1.

### 20.10 Environment, history, schedule, phases (Q1 to Q4)

- **Q1 real data:** the owner says the live database has no real school data now. Tests may write synthetic data to the existing database with unique IDs and cleanup. Add `REAL_DATA_LOADED: NO` to `EDUMID_STATUS.md`. The owner sets it to `YES` when real data is loaded. From then on all test writes must move to a separate test database. Check the field before every test write.
- **Q2 migration deletion (D-01):** the owner does not remember approving it. Treat it as **UNCONFIRMED**. Verify that the backup exists and the recorded SHA-256 matches, confirm the canonical migration chain is intact and its tests pass, and report this to the owner. Do not delete anything further and do not restore anything without the owner's decision.
- **Q3 schedule:** the job currently runs every 2 hours. The owner requested no change, so keep it.
- **Q4 phases:** the owner says *"school management is phase 2"*. The owner later added: *"Abhi ka sara id card and painting ka kaam phase 1 hai school management phase 2."* See 20.11.

### 20.11 Phases (answered 9 Dec 2026) and one remaining confirmation

- **Phase 1 and Phase 2:** Owner: *"Abhi ka sara id card and painting ka kaam phase 1 hai school management phase 2."* Phase 1 is the ID-card and printing work ("painting" is read as printing or card design; this reading is PROVISIONAL). Phase 2 is school management.
- **Super Principal:** answered in 20.6 (same permissions as the Principal, across multiple campuses).
- **Attendance correction requests:** answered in 20.3 (they go to the class Teacher).
- **Phase 1 authorization CONFIRMED by the owner on 9 Dec 2026:** *"Phase 1 (ID card aur printing ka kaam) authorized: haan"*. This is an owner decision, no longer PROVISIONAL. The ID-card and printing work in this directive is authorized. The statements in `05_USER_ROLES_PERMISSIONS.md` and the RBAC prompts that they do not themselves authorize Phase 1 remain true of those files; the authorization is this recorded owner statement.
- Phase 2 (school management) is authorized only for the modules in 20.3 and 20.4. Fees, homework, and exams stay unauthorized.

### 20.12 Queue update (do this first)

Add queue items for D1 to D9 in this order: (1) roles (Super Principal, Vice Principal as Coordinator-equivalent) and permissions, (2) reprint and correction modules with school billing, (3) photo approval gate and the parent/student settings, (4) Student attendance, timetable, and documents module, (5) Driver trip operations and GPS with the 20.4 safeguards, (6) cross-campus reads for Owner and SP, (7) Accountant mobile removal, (8) vendor social/share limits. Use the Migration Approval Pack (Section 17.4) for any new tables, and update the Decision Pack for PROVISIONAL items.

**END OF MASTER DIRECTIVE**
