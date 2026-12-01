# EDUMID — PROJECT STATUS

> Single source of truth for current development state. Update at every milestone.
> Owned by EDUMID-ORCHESTRATOR.

- **Current phase:** Phase 1 — **M1+M3 COMPLETE, M4 core DONE, M5 (Orders & Production) core DONE, M7 mobile app** (owner authorized 27 Nov 2026, overnight build)
- **Current milestone:** `master` — M1 (identity/tenancy) + Next.js web + M3 (data layer) + M4 (photos/AI-queue/templates/proofs/bulk-match) + **M5 (quotes→print-orders→production, 4 audited actions, separate state machines)** + M7 (offline-sync + Flutter Android app). 58 backend e2e tests green.
- **Latest testing results:** **62/62 backend e2e PASS (16 suites)**; Flutter `analyze` No issues; **debug APK built** (`app-debug.apk`, ~82 MB) — M7 Android app is real and installable. M6 finance base (invoices + server-verified payments C87) added.
- **Last verified Git commit:** see `git log` on `master` (M7 Flutter scaffold commit)

## Completed modules
- Workspace skeleton + master knowledge base
- Final Developer Handoff PRS ingested (87 decisions, 26 sections)
- **Phase 0 initialization COMPLETE** — audit, architecture, roadmap, backlog, security, testing, deployment, risk register, agent plan all in `07_AI_AGENTS/Reports/Phase0/`
- **Phase 0.1 correction COMPLETE** — all 7 placeholder knowledge files populated from PRS; module dependency map corrected (0 cycles, 0 self-deps); mobile boundaries documented; PRS §6 gates split into module-specific gates; foundation increments F1–F7 with security-test rule
- **M1 Identity & Tenancy foundation COMPLETE (27 Nov 2026)** — NestJS backend in `03_SOURCE_CODE/backend`: sign-up (vendor, pending + restricted token MR-3), OTP + email verification (BR-021/030), login + rotating refresh + logout (C61, config-driven D-014), global guard chain AuthGuard→PermissionsGuard→ScopeGuard, tenant scoping app-layer-primary + RLS second line (C59/C-1), append-only audit trail, TOTP MFA + session revocation (C60), negative cross-tenant + acceptance suites, CI workflow. Pre-M1 findings MR-1…12 + C-1…4 folded into design (`docs/superpowers/specs/2026-11-27-m1-foundation-design.md`). Web = Next.js recorded as new ADR-006.

## Modules in progress
- _none_ — all Phase 0/0.1 deliverables produced. Knowledge base fully populated.

## Blocked modules
- ALL Phase 1 coding blocked — **Phase 1 is NOT authorized** (separate explicit owner instruction required)
- **Session policy (D-014)** — under review; session values stay provisional
- GST/settlement (CA), retail subsidiary (CA/legal), retention (legal), printing SOW (contract) — module-specific gates, NOT global blockers

## Approved architecture
- **PostgreSQL (ADR-001) and Flutter (ADR-002) — OWNER-APPROVED (21 Nov 2026).** Recorded in `00_MASTER_KNOWLEDGE/07_TECHNICAL_DECISIONS.md` with decision history preserved.
- **Session policy (ADR-003/D-014) — UNDER REVIEW, NOT APPROVED.** Decision paper prepared; session values stay configurable and provisional until owner approval.
- **Bus tracking + live GPS (D-018) — OWNER-APPROVED (22 Nov 2026): moved from Phase 2 to Phase 1** (amends C75 release scope). Parent-facing Live Bus Tracking + Bus Notifications are now Phase 1 in-scope (`01_PRODUCT/Parent_Section_Requirements.md` §8). Formal Master PRS C75 update pending PRS §26 change control; SOW amendment (C74) flagged as a contract step.
- **Vice Principal + School Coordinator school-side roles (D-020/ADR-005) — OWNER-APPROVED (26 Nov 2026).** Amends C23 (role list) + C28 (visibility); adds C88 (Vice Principal — campus-scoped Principal deputy) and C89 (School Coordinator — operational coordination, edit-scope only). Both Principal-subordinate, audited, campus-scoped (not cross-campus, unlike the Super Principal / ADR-004). Role UIs added to the Super Principal campus model. Master PRS C23/C28/C88/C89 update logged via PRS §26 change control (change log v0.5).
- **Login & signup auth decision (D-021/ADR-006) — OWNER-APPROVED (01 Dec 2026).** Role-wise login identifiers + default password (Student/Teacher/Staff/VP = DOB; Parent = mobile), forgot-password record-check before OTP (school roles), no open signup for school roles (Principal-sent link/QR → direct signup), Principal/Super Principal/Owner/Manager via vendor/admin creation or public-portal signup under Main Vendor → email + SMS credentials after approval. Decision doc `00_MASTER_KNOWLEDGE/14_LOGIN_SIGNUP_AUTH_DECISION.md`. Master PRS text amendment pending §26 change control.
- **Phase 1 is NOT authorized** — technology approval is not Phase 1 authorization.

## Open decisions
- See `00_MASTER_KNOWLEDGE/12_OPEN_QUESTIONS.md` (PRS §6 mirror)
- **D-014 session policy — UNDER REVIEW** (`Reports/PreM1_Review/02_D014_Session_Policy_Review.md`)
- **C59 isolation approach — UNDER REVIEW** (`Reports/PreM1_Review/03_C59_Security_Decision_Paper.md`)
- **C58 backup feasibility — UNVERIFIED** (`Reports/PreM1_Review/04_C58_Backup_Feasibility_Report.md`)
- **Prototype reuse — NO APPROVAL** (`Reports/PreM1_Review/05_Prototype_Inventory_and_PRS_Compliance.md`)
- **D-003…D-017 — OPEN/BLOCKED** (see `Reports/Phase0/15_Decisions_Requiring_Owner_Approval.md`)

## Pre-M1 independent review (22 Nov 2026 — COMPLETE)
- **M1 Architecture Review** (`Reports/PreM1_Review/01_M1_Architecture_Review.md`): sound base; **12 missing
  requirements (MR-1…12)** — `/auth/signup/school` + `/auth/reset-password` endpoints, restricted token for
  pending accounts, Verify&Lock guard, separate state machines, invoice immutability (C8), vendor/school-code
  uniqueness (C22), C62 inactivity rule, C66/C62–65 lifecycle permissions, PM/reprint/billing actions, monthly
  restore test — and **4 contradictions (C-1…4)** — RLS-vs-C59 ordering, BR-027, idle-vs-C62 conflict, §9 subset.
- **D-014** provisional role-wise comparison (7 roles) — school-side idle is NONE (C62), not 14 days.
- **C59** proposed defence-in-depth (app-layer primary + RLS second line) — NOT approved.
- **C58** RPO 15 min / RTO 4 h **UNVERIFIED** — needs a developer feasibility study + PITR drill.
- **Prototype audit**: 9 prototypes, no permission violation, 3 documentation gaps, role_hub untracked.
- **Phase 1 still NOT authorized** — all of the above is documentation/planning.

## Current bugs
- _none tracked — no code yet_

## Next 10 tasks (pending owner authorization of Phase 1)
1. **AWAIT explicit owner instruction to start Phase 1** (not authorized yet)
2. Owner resolves D-014 session policy (decision paper ready — `Reports/Phase1/M1/00_Session_Policy_Decision_Paper.md`)
3. M1-T01 Vendor sign-up + approval flow (F1)
4. M1-T02 School Admin sign-up (F1)
5. M1-T03 OTP + email verification (F1)
6. M1-T04 Login + 15-min token + rotating refresh (F1)
7. M1-T05 Role builder + permission matrix (F2)
8. M1-T06 Server-side tenant scoping (F3)
9. M1-T07 Audit events (F4)
10. M1-T08 MFA + session revocation (F5)

## Phase gate
**Phase 1 implementation is NOT authorized.** PostgreSQL (C4) and Flutter (C5) are approved as
technology; that is not Phase 1 authorization. M1 execution starts only on a separate explicit owner
instruction. M1 specs are ready in `07_AI_AGENTS/Reports/Phase1/M1/`; the Pre-M1 review is in
`07_AI_AGENTS/Reports/PreM1_Review/`. M1 findings MR-1…12 and C-1…4 must be resolved before M1 build.
