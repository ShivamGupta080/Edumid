# EDUMID — DEVELOPMENT ROADMAP

> Phase 0 deliverable · 21 Nov 2026 · Derived from PRS §7 (release scope & build order) and §7.2 (build order steps 0–8).
> Phase 1 = full ID-card business workflow (C75). Phase 2 = expansion (kept, not cancelled).

## Phases and milestones

### Phase 0 — Requirements & architecture (CURRENT)
- **Exit criteria:** All PRS §6 gates that the developer can close are closed (DB comparison submitted for owner approval, mobile comparison submitted, AI settings proposal, backup feasibility, benchmark profile); the seven placeholder knowledge files are populated from the PRS (mechanical); the Phase 0 report is reviewed and approved by the owner.
- **Owner decision required:** DB (C4), mobile (C5), any §6 item not closed.

### Phase 1 — ID-card business workflow (PRS §7.2 build order)

| Milestone | Build-order step | Scope (from PRS §7.2) | Entry criteria | Exit criteria |
| --- | --- | --- | --- | --- |
| M1 — Decisions & architecture | Step 0 | Close §6 items for DB + mobile; approve role matrix, state machines, session policy, performance profile; audit existing Flutter repo | Phase 0 report approved by owner | Owner approves DB + mobile; role matrix + state machines approved |
| M2 — Identity & tenancy | Step 1 | Sign-up, OTP + email verification, approval flow (C2, C41), vendor + client accounts, role builder, backend scoping, MFA, session revocation, audit events | M1 closed | §8.2 tenancy/sign-up/session/MFA tests pass |
| M3 — Project & data | Step 2 | Client + project persistence, import, mapping, validation, duplicates, form settings, roster, soft delete (C6), import history | M2 closed | §8.2 locking/deletion + §25 Admission Number/class-scope tests pass |
| M4 — Photos, design, proofs | Step 3 | Bulk matching, Teacher capture, AI queue + Needs Review (C20, C29), templates, groups, versions, proof send/review (C36) | M3 closed | §8.2 photos/proof tests pass; AI thresholds set |
| M5 — Order & production | Step 4 | Quote, Print Order (C18), release + print start (C13), production stages, QC (C31), reprints, finishing, dispatch, delivery ack (C26) | M4 closed | §8.2 production-authority + §25 reprint-accounting tests pass |
| M6 — Finance & service | Step 5 | Invoices + GST (C8, C50, C86), wallet + credit, payments + webhooks, refunds, commission, settlement, complaints + SLA, tasks, notifications | M5 closed; GST validation (CA) done | §8.2 payments/invoices tests pass; CA validated GST design |
| M7 — Mobile | Step 6 | Principal, Teacher, Student, Staff separation, field capture + offline sync, attendance, approvals, student-ID features | M2–M5 core done; framework approved (C5) | §8.2 offline/rooted-device tests pass |
| M8 — Public commerce & scale | Step 7 | Catalogue, checkout, shared designer, public→internal handoff to retail subsidiary (C67), PDF + 50k benchmarks | M6 done; subsidiary registration confirmed | §8.1 performance benchmarks met; §25 large-project/QR tests pass |
| M9 — Hardening & launch | Step 8 | Security audit, backup restore test, device + browser tests, migration, documentation, training, deployment, 90-day support | M7–M8 done; all §6 client deps received | §8.1 phase acceptance (code review, PageSpeed, cross-browser, security audit, client sign-off) |

### Phase 2 — Expansion (kept in vision, NOT cancelled)
Advanced school-management analytics; bus tracking + live GPS; advanced parent/student features; white-label domains + automation; external ERP/third-party integrations; expanded offline. No Phase 2 work until Phase 1 is accepted.

## Cross-cutting gates that must be satisfied before their module starts

| Gate | Requirement | Owner |
| --- | --- | --- |
| Database approved | Developer comparison → owner approval (C4) | Owner |
| Mobile framework approved | Developer comparison → owner approval (C5) | Owner |
| GST design validated | Qualified GST professional/accountant (C8, C50, C77–C79, C86) | Owner + CA |
| Printing SOW amended | Formal addendum, both parties (C19, C32, C74) | Owner + developer |
| Retail subsidiary confirmed | Legal registration + GSTIN support seller-of-record (C67, C79) | Owner + CA/legal |
| AI settings tuned | Retry limits / thresholds on real photos (C20, C29) | Developer → owner |
| Backup feasibility | RPO 15 min / RTO 4 h feasibility + cost (C58) | Developer → owner |
| Retention schedules | Legal advice (C33, C40, C64) | Owner + legal |
| Client dependencies | Schema/sample data, keys, accounts, assets (PRS §24) | SHRI ENTERPRISES |

## Roadmap conclusion
Phase 1 has 9 milestones aligned to the PRS build order (steps 0–8). The critical path is M1 → M2 → M3 → M4 → M5 → M6 → M7 → M8 → M9. The owner's approval of DB + mobile (M1) is the first blocking decision; GST/CA validation blocks M6; the retail subsidiary confirmation blocks M8.

## Phase 1 status (updated 03 Dec 2026)

- **Phase 1 AUTHORIZED** (owner, D-PHASE1-AUTHORIZATION, 03 Dec 2026; change-log v0.9; starting commit `4733a3a`).
- **M1 (Step 0) — IN PROGRESS.** Entry gate satisfied: Phase 0 report owner-approved; PostgreSQL approved (C4); Flutter approved (C5); class-deletion rule approved.
- **M1 deliverable done:** §7.2 Step 0 "audit the existing Flutter repository" — `07_AI_AGENTS/Reports/Phase1/M1/09_Flutter_Repo_Audit.md` (closes Pre-M1 finding MR-6/R-6).
- **M1 gates RULED (owner, 03 Dec 2026):** D-014 session policy — vendor/vendor-admin refresh **90 d**; strict single session (**Super Admin may opt into multi**); public/field idle **14 d**, absolute **90 d**; FE idle **14 d**; school-side idle NONE (C62). C59 isolation — **defence-in-depth: app-layer primary + RLS second line**. C58 backup — **run the measured PITR/restore feasibility drill FIRST**, then decide managed vs self-hosted; RPO 15 min / RTO 4 h stay **UNVERIFIED** until the drill is measured.
- **M1 findings RESOLVED (03 Dec 2026)** — MR-1…MR-12 and C-1…C-4 fixed in the M1 spec docs (01–08); see `PreM1_Review/01_M1_Architecture_Review.md` §7 Resolution. **M1 open (not gates):** only the **C58 feasibility drill** (measured PITR + restore) remains before M1 closes and Step 1 (identity & tenancy) builds.
- **Milestone-naming note:** the roadmap numbers Step 0 as **M1** (decisions & architecture) and Step 1 as **M2** (identity & tenancy); the M1 task-breakdown doc (`Phase1/M1/08…`) uses "M1" for Step 1. **The roadmap numbering is authoritative** (derived from PRS §7.2); the breakdown doc's "M1" = roadmap M2. Flagged for reconciliation.
