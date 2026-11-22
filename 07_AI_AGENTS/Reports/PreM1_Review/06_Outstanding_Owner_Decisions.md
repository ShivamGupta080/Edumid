# EDUMID — PRE-M1 OUTSTANDING OWNER DECISIONS

> Independent review · 22 Nov 2026 · Consolidated list of open owner decisions blocking M1 and the prototype track.

## 1. D-014 — Session policy (UNDER REVIEW — NOT APPROVED)
Role-wise comparison in `02_D014_Session_Policy_Review.md`. Open points: Main Vendor refresh (365 vs 90 d),
concurrent sessions (strict single vs Super Admin multi), idle timeout for public/field roles (7 vs 14 d),
absolute lifetime for public/field roles (90 vs shorter), Field Executive idle (7 vs 14 d).
**Session values stay provisional + configurable; not finalized.**

## 2. C59 — Security/isolation approach (UNDER REVIEW)
PostgreSQL RLS vs application-layer vs defence-in-depth. Recommendation (proposed): **defence-in-depth with
app-layer primary (C59) + RLS second line**. Needs owner authorization. Not approved.

## 3. C58 — Backup feasibility (UNVERIFIED)
Self-hosted vs managed comparison in `04_C58_Backup_Feasibility_Report.md`. **RPO 15 min / RTO 4 h are
UNVERIFIED** — a developer feasibility study + measured PITR/restore drill is required before building.
Lean: managed PITR for the DB + off-site object storage for photos/PDFs. Not claimed achievable.

## 4. Prototype track (NO APPROVAL)
9 prototypes + READMEs + 48 screenshots in `02_DESIGN/`. **Not owner-approved.** Owner must decide reuse
(see `05_Prototype_Inventory_and_PRS_Compliance.md`). No deletion/merge until then.

## 5. Minor open decisions (unchanged — from Phase 0 deliverable 15)
- D-003…D-017 (Super Admin config numbers D-010, minor confirmations D-013/D-015/D-016/D-017, professional
  validation D-005/D-006/D-007/D-011, contract D-008, dependencies D-012).
- **§7.2 Step 0 "audit the existing Flutter repository"** — not yet done (M1 task gap, see 01_M1_Architecture_Review MR-6).

## 6. Gate summary
| Gate | Status | Blocks |
| --- | --- | --- |
| D-001 PostgreSQL | APPROVED (21 Nov 2026) | — (DB design may proceed) |
| D-002 Flutter | APPROVED (21 Nov 2026) | — (mobile UI design reusable) |
| D-014 Session policy | **UNDER REVIEW** | M1-T04/T08 finalization, session policy |
| C59 Isolation approach | **UNDER REVIEW** | M1-T06 build approach |
| C58 Backup feasibility | **UNVERIFIED** | Deployment design, RPO/RTO claim |
| Prototype reuse | **NO APPROVAL** | Using prototypes as production UI |
| **Phase 1** | **NOT AUTHORIZED** | All M1 execution |
