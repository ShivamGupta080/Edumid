# EDUMID — TECHNICAL DECISIONS (ADR REGISTER)

> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (Final Developer Handoff PRS, 3 Nov 2026).
> Updated: owner approval of C4 and C5 · 21 Nov 2026 · Reference: PRS §6, C4, C5, §2.4.
> **Decision history and approval status preserved below.** No ADR may be changed without PRS change control (§26).

This register records technology decisions as Architecture Decision Records (ADRs). Per PRS §6, the
database (C4) and mobile framework (C5) required the developer to submit a written comparison and the
owner to approve. The comparisons are in `07_AI_AGENTS/Reports/Phase0/06_*` and `07_*`. Both decisions
are now **OWNER-APPROVED** (see Approval below). The register keeps the original proposal and the
approval decision so history is not lost.

---

## ADR-001 — Database technology (PRS C4) — **APPROVED**

| Field | Value |
| --- | --- |
| ADR ID | ADR-001 |
| Title | Database architecture |
| Status | **APPROVED** (owner confirmed, 21 Nov 2026) |
| PRS ref | C4, §2.4, §6, OQ-01 |
| Comparison | `07_AI_AGENTS/Reports/Phase0/06_Database_Technology_Comparison.md` |
| Decision (approved) | **Primary: PostgreSQL** (self-hosted on the confirmed Hostinger KVM2 VPS, or managed if the C58 feasibility study shows it is needed). Rejected as primary: MongoDB (73/110). |
| Weighted score | PostgreSQL **106/110**; Hybrid (PG core + doc store for logs) 90; MySQL/MariaDB 86; MongoDB 73 |
| Rationale | Relational + strong JSONB (fits `custom_fields`, `design_json`); transactional integrity for orders/finance; native row-level security for tenant isolation; PITR supports RPO 15 min / RTO 4 h (C58); first-class Node.js/NestJS ecosystem. |
| Consequences | **Approved.** Schema, migrations and the isolation mechanism may now be designed. Build the M1 database design proposal before writing any migration. |
| Follow-ups | 1. C58 backup feasibility/cost validation (self-hosted vs managed). 2. Confirm row-level security approach for multi-tenant scoping (C59). |

### ADR-001 approval record (decision history)
| Date | Status | Who | Note |
| --- | --- | --- | --- |
| 21 Nov 2026 | PROPOSED | EDUMID-ARCHITECT | Comparison submitted (score 106/110) |
| 21 Nov 2026 | **APPROVED** | **Owner** | Owner decision D-001 / C4: "PostgreSQL APPROVED" |

---

## ADR-002 — Mobile framework (PRS C5) — **APPROVED**

| Field | Value |
| --- | --- |
| ADR ID | ADR-002 |
| Title | Mobile application framework |
| Status | **APPROVED** (owner confirmed, 21 Nov 2026) |
| PRS ref | C5, §2.4, §6, OQ-02 |
| Comparison | `07_AI_AGENTS/Reports/Phase0/07_Mobile_Technology_Comparison.md` |
| Decision (approved) | **Flutter** (single Dart codebase, Android + iOS). Rejected: React Native (86), native Kotlin+Swift (83), Kotlin Multiplatform (83). |
| Weighted score | Flutter **99/110** |
| Rationale | Best fit for PRS §15 requirements: camera/photo capture quality, offline store + sync, single codebase, own rendering engine for consistent Material You. The only option that can **reuse the existing Flutter repository** (PRS §23 gap 24) — conditional on that audit. |
| Consequences | **Approved for mobile implementation only.** It does **not** authorize Phase 1 or any backend foundation work. The mobile layer is still gated by the §23 gap-24 repo audit and the separate Phase 1 authorization. |
| Follow-ups | 1. **Audit the existing Flutter repository first** (PRS §23 gap 24, §24) — reuse is conditional on it. 2. Confirm camera/offline approach against §14.4 and C43/C68. |

### ADR-002 approval record (decision history)
| Date | Status | Who | Note |
| --- | --- | --- | --- |
| 21 Nov 2026 | PROPOSED | EDUMID-ARCHITECT | Comparison submitted (score 99/110) |
| 21 Nov 2026 | **APPROVED** | **Owner** | Owner decision D-002 / C5: "Flutter APPROVED" |

---

## ADR-003 — Session policy (PRS §13.5) — **UNDER REVIEW, NOT APPROVED**

| Field | Value |
| --- | --- |
| ADR ID | ADR-003 |
| Title | Session policy (access-token lifetime, refresh rotation, idle/absolute lifetime, revocation, concurrent sessions) |
| Status | **UNDER REVIEW — NOT APPROVED** (owner reviewing D-014) |
| PRS ref | §13.5, C61, D-014 |
| Decision paper | `07_AI_AGENTS/Reports/Phase1/M1/00_Session_Policy_Decision_Paper.md` |
| Decision | **None yet.** The session policy stays provisional. Do not finalize session values or implement the final session policy without owner approval. |
| Consequences | Identity/authentication architecture (M1) must be designed so the session policy is **configurable** and can be finalized when the owner approves D-014. No hard-coded session lifetimes. |

---

## ADR-004 — "Super Principal" multi-campus role + school-code scheme (D-019) — **APPROVED, Option A**

| Field | Value |
| --- | --- |
| ADR ID | ADR-004 |
| Title | "Super Principal" role above campus Principals (multi-campus + multi-Principal oversight) with a `_1/_2/_3` school-code suffix scheme |
| Status | **APPROVED — Option A (owner, 23 Nov 2026)** |
| PRS ref | C22, C23, §13/§729 (school code), §15.1–15.3, D-019 |
| Decision paper | `07_AI_AGENTS/Reports/Phase1/05_Super_Principal_MultiCampus_Decision_Paper.md` |
| Decision | Add a **Super Principal** school-side role **above** campus Principals. It oversees **multiple campuses / multiple Principals**. School-code scheme: each campus uses the base code **suffixed** (`CODE_1`, `CODE_2`, … `CODE_N`) and signs in with that suffixed code (sees only its own campus); the **Super Principal signs in with the base unsuffixed code** (`CODE`) and reaches all its campuses. This **amends C22** (a parent organisation + cross-campus access is now permitted **for this role only**) and **C23** (Super Principal joins the school-side role list, above Principal). |
| Consequences | (1) **Master PRS C22/C23/§15 text update is still pending PRS §26 change control** — the PRS is not edited by this ADR; do not treat C22/C23 as silently rewritten. (2) A **cross-campus student-data privacy review (C28)** is required before production build — a Super Principal spans multiple campuses' student data. (3) The auth token must carry a **campus set** (not a single school) for this role, and §15.3 needs cross-campus endpoints. (4) A **design prototype may proceed on proposed defaults** (mobile M3, consistent with the other role apps) — this is design-phase only and is not Phase 1 implementation. (5) Campus isolation for a normal Principal is unchanged (a `CODE_1` Principal still sees only `CODE_1`). |

---

## ADR-005 — Vice Principal + School Coordinator school-side roles (D-020) — **APPROVED**

| Field | Value |
| --- | --- |
| ADR ID | ADR-005 |
| Title | Add **Vice Principal** (C88) and **School Coordinator** (C89) as campus-scoped school-side roles |
| Status | **APPROVED (owner, 26 Nov 2026)** |
| PRS ref | C23 (amended), new C88, new C89, C28 (visibility extended), C6/C16/C26/C36/C37/C53/C63/C66 (permission boundaries), D-020 |
| Decision | Amend the school-side role list (C23) to add two roles **below** the campus Principal: **Vice Principal** — a campus-scoped deputy who may be delegated proof approval (C36), attendance oversight/override (C16, audited), complaint triage (C37/C44) and delivery-receipt coordination (C26), but may not permanently delete students (C6), transfer vendor ownership (C53), deactivate the school (C63), suspend the Principal/Super Admin (C66), or exceed reprint limits the Principal sets. **School Coordinator** — a campus-scoped operational-coordination role (classes/sections, vendors, activity logs), edit-scope only, no final proof sign-off, no permanent delete, no Principal authority. Both are Principal-subordinate, audited, and cannot exceed Principal/vendor/platform permissions (C23). C28 student-data visibility is extended to cover both. |
| Consequences | (1) **Master PRS C23/C88/C89/C28 text update is logged via PRS §26 change control** (change log v0.5) — do not treat the role list as silently rewritten. (2) The auth token must carry the role **and campus scope** for both roles; neither is cross-campus (unlike the Super Principal, ADR-004). (3) Both roles need role UIs in the Super Principal campus model and a scoped permission set enforced server-side. (4) Appointment/change follows an audited handover (§19.2). (5) This does **not** authorize Phase 1 implementation. |

### ADR-005 approval record (decision history)
| Date | Status | Who | Note |
| --- | --- | --- | --- |
| 26 Nov 2026 | **APPROVED** | **Owner** | Owner decision D-020: "add vice principal role and school coordinator role as well, make UI of both, update PRS" |

---

## ADR-006 — Login & signup auth decision (D-021) — **APPROVED**

| Field | Value |
| --- | --- |
| ADR ID | ADR-006 |
| Title | Role-wise login & signup auth: login identifiers, default password, forgot-password flow, provisioning routes |
| Status | **APPROVED (owner, 01 Dec 2026)** |
| PRS ref | §13.5, C2, C41, C59–C62, D-021 |
| Decision | Owner fixed per role group: **Student** login = registered mobile + School Code + Admission Number, password = DOB (DDMMYYYY); **Parent** login = mobile + School Code, password = own mobile; **Teacher/Staff/VP** login = mobile + School Code, password = DOB. Forgot-password (school roles): mobile + School Code verified server-side, **OTP sent only if the record exists**. **No open signup for school roles** — Principal-sent link/QR → direct signup (Student/Teacher/Staff/VP). **Principal/Super Principal/Owner/Manager** are created by Vendor Field Staff / Vendor / Sub Vendor / Main Vendor / Super Admin / Admin, or via public-portal signup under a Main Vendor, receiving **email + SMS login credentials after approval**; forgot-password for that group = Email + Mobile OTP. |
| Consequences | (1) Master PRS text amendment **pending PRS §26 change control** (proposed new rule row or §13.5 amendment). (2) DOB / mobile as default password are guessable — implement as **initial credential with forced change on first login** (C59). (3) "OTP only if record found" leaks account existence — rate-limit + audit (spec v2 §14.1). (4) This does **not** authorize Phase 1 implementation. |

### ADR-006 approval record (decision history)
| Date | Status | Who | Note |
| --- | --- | --- | --- |
| 01 Dec 2026 | **APPROVED** | **Owner** | Owner decision D-021: role-wise login fields / default password, forgot-password record-check, no open school signup, management-role provisioning |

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
ADR-001 (PostgreSQL) and ADR-002 (Flutter) are **owner-approved**. ADR-003 (session policy) is
**under review, not approved**. **ADR-004 (Super Principal multi-campus role, D-019) is owner-approved
(Option A, 23 Nov 2026)** but its **Master PRS C22/C23/§15 text update is still pending PRS §26 change
control** and a **cross-campus student-data privacy review (C28)** is required before production build;
its design prototype is design-phase only and is **not** Phase 1 implementation. **ADR-005 (Vice
Principal + School Coordinator school-side roles, D-020) is owner-approved (26 Nov 2026)** and its
**Master PRS C23/C88/C89/C28 text update is logged via PRS §26 change control (change log v0.5)**;
both roles are campus-scoped and Principal-subordinate and are **not** Phase 1 implementation. **ADR-006
(Login & signup auth, D-021) is owner-approved (01 Dec 2026)** and its **Master PRS text amendment is
pending PRS §26 change control**; its DOB/mobile default-password hardening (forced change at first
login) and the forgot-password enumeration rate-limit are flagged for the build. Every
other technical item above remains open and must not be treated as approved. Technology approval
(C4, C5) is **not** Phase 1 authorization. This register is updated only through PRS change control (§26).
