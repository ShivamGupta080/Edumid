# EDUMID — TECHNICAL DECISIONS (ADR REGISTER)

> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (Final Developer Handoff PRS, 3 Nov 2026).
> Populated by Phase 0.1 Correction Pass · 21 Nov 2026 · Reference: PRS §6, C4, C5, §2.4.
> **Rule: every ADR below is PROPOSED. Nothing here is owner-approved. Do not build on any ADR until the owner confirms it.**

This register records technology decisions as Architecture Decision Records (ADRs). Per PRS §6, the
database (C4) and mobile framework (C5) are "Developer's choice — the developer must submit a written
comparison, and the owner approves." The comparisons live in `07_AI_AGENTS/Reports/Phase0/06_*` and
`07_*`; this register records their recommendations as **Proposed** ADRs, **pending owner approval**.

---

## ADR-001 — Database technology (PRS C4) — PROPOSED, NOT APPROVED

| Field | Value |
| --- | --- |
| ADR ID | ADR-001 |
| Title | Database architecture |
| Status | **PROPOSED — awaiting owner approval of C4** |
| PRS ref | C4, §2.4, §6, OQ-01 |
| Comparison | `07_AI_AGENTS/Reports/Phase0/06_Database_Technology_Comparison.md` |
| Decision | **Primary: PostgreSQL** (self-hosted on the confirmed Hostinger KVM2 VPS, or managed if the C58 feasibility study shows it is needed). Rejected as primary: MongoDB (73/110). |
| Weighted score | PostgreSQL **106/110**; Hybrid (PG core + doc store for logs) 90; MySQL/MariaDB 86; MongoDB 73 |
| Rationale | Relational + strong JSONB (fits `custom_fields`, `design_json`); transactional integrity for orders/finance; native row-level security for tenant isolation; PITR supports RPO 15 min / RTO 4 h (C58); first-class Node.js/NestJS ecosystem. |
| Consequences | Schema, migrations and the isolation mechanism are **blocked** until the owner approves C4 (PRS §6). Do not begin DB work on this ADR. |
| Follow-ups | 1. C58 backup feasibility/cost validation (self-hosted vs managed). 2. Confirm row-level security approach for multi-tenant scoping (C59). |

---

## ADR-002 — Mobile framework (PRS C5) — PROPOSED, NOT APPROVED

| Field | Value |
| --- | --- |
| ADR ID | ADR-002 |
| Title | Mobile application framework |
| Status | **PROPOSED — awaiting owner approval of C5** |
| PRS ref | C5, §2.4, §6, OQ-02 |
| Comparison | `07_AI_AGENTS/Reports/Phase0/07_Mobile_Technology_Comparison.md` |
| Decision | **Flutter** (single Dart codebase, Android + iOS). Rejected: React Native (86), native Kotlin+Swift (83), Kotlin Multiplatform (83). |
| Weighted score | Flutter **99/110** |
| Rationale | Best fit for PRS §15 requirements: camera/photo capture quality, offline store + sync, single codebase, own rendering engine for consistent Material You. The only option that can **reuse the existing Flutter repository** (PRS §23 gap 24) — conditional on that audit. |
| Consequences | Mobile app shell (M25) and the whole mobile layer are **blocked** until the owner approves C5. **This gates mobile implementation only — it does NOT block unrelated backend foundation work** (auth, RBAC, tenancy, audit, MFA, which are gated by the database decision C4). No part of the mobile layer is final on this ADR. |
| Follow-ups | 1. **Audit the existing Flutter repository first** (PRS §23 gap 24, §24) — reuse is conditional on it. 2. Confirm camera/offline approach against §14.4 and C43/C68. |

---

## Open technical items (NOT decisions — must not be treated as approved)

| Item | PRS ref | Owner |
| --- | --- | --- |
| AI retry limits / intervals / quality thresholds | C20, C29 | Developer to propose, tuned on real school photos → owner |
| Backup feasibility + cost (RPO 15 min / RTO 4 h) | C58 | Developer feasibility study → owner |
| Performance benchmark profile | C21, §22 | Developer + owner define before measuring |
| Print specification (PDF/X, ICC, imposition, bleed/crop) | §22 | Printing team |
| Hosting capacity sizing | §2.4, C21 | Tied to benchmark; VPS confirmed, capacity open |
| Payments/WhatsApp/Play Store credentials | §24 | SHRI ENTERPRISES |

---

## Non-finality statement
No technology is approved by this register. Every ADR is **Proposed** and must be explicitly confirmed
by the owner before any code, migration or mobile build depends on it. This register is updated only
through PRS change control (§26) after owner approval.
