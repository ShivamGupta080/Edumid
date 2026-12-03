# EDUMID — DECISIONS REQUIRING OWNER APPROVAL (BEFORE PHASE 1)

> Phase 0 deliverable · 21 Nov 2026 · Consolidates every PRS §6 gate that needs the owner's explicit approval (or a professional's input) before Phase 1 starts or before the affected module builds.
> None of these may be guessed. The owner's decision, or the named professional validation, is the gate.

## Decision status (updated 21 Nov 2026 — owner confirmed)

| Decision | Status | Detail |
| --- | --- | --- |
| D-001 Database (C4) | **APPROVED** | Owner confirmed "PostgreSQL APPROVED". Recorded as ADR-001 approved. |
| D-002 Mobile (C5) | **APPROVED** | Owner confirmed "Flutter APPROVED". Recorded as ADR-002 approved (mobile only). |
| D-014 Session policy | **RULED — APPROVED (03 Dec 2026)** | Owner ruled the session policy: Main Vendor/Vendor Admin refresh **90 d**; strict single session (**Super Admin may opt into multi**); public/field idle **14 d** / absolute **90 d**; FE idle **14 d**; school-side idle NONE (C62); 15-min access / 365-d school refresh (C61) unchanged. Values final; read from configuration (no hard-coding). |
| D-018 Bus tracking + live GPS (C75) | **APPROVED** | Owner confirmed "YES YE PHASE 1 ME AAYEGA" (22 Nov 2026). Moves bus tracking + live GPS from Phase 2 to Phase 1, amending C75 release scope. |
| D-019 "Super Principal" multi-campus role + `_N` school-code scheme (C22, C23, §15) | **APPROVED — Option A (23 Nov 2026)** | Owner chose "A": formally amend approved C22 (parent organisation + cross-campus access) and C23 (add Super Principal above campus Principals), plus the `_1/_2/_3` school-code suffix scheme. **Master PRS C22/C23/§15 update pending PRS §26 change control** — do not treat C22/C23 as silently rewritten. A cross-campus student-data privacy review (C28) is required before production build; the design prototype may proceed on proposed defaults. |
| D-020 Vice Principal + School Coordinator school-side roles (C23, new C88, C89) | **APPROVED (26 Nov 2026)** | Owner confirmed "add vice principal role and school coordinator role as well, make UI of both, update PRS". Amends C23 school-side role list to add **Vice Principal** (deputy to the campus Principal; delegated proof-approval, attendance oversight, complaint triage; no permanent-delete / no ownership transfer) and **School Coordinator** (operational coordination across classes/vendors/logs; edit-scope only, never Principal authority). Both are campus-scoped, subordinate to the Principal, and cannot exceed Principal/vendor/platform permissions. New rules **C88 (Vice Principal)** and **C89 (School Coordinator)** added; **Master PRS C23/C88/C89 update via §26 change control**; recorded as ADR-005. Role UIs added to the Super Principal campus model. |
| D-021 Login & signup auth (role-wise login fields, default password, forgot-password, provisioning routes) | **APPROVED (01 Dec 2026)** | Owner fixed per-role-group login identifiers + default password, forgot-password record-check, and provisioning routes. Student login = mobile + School Code + Admission Number, password DOB (DDMMYYYY); Parent = mobile + School Code, password own mobile; Teacher/Staff/VP = mobile + School Code, password DOB. Forgot-password (school roles): mobile + School Code verified server-side, OTP only if record found. No open signup for school roles — Principal-sent link/QR → direct signup. Principal/Super Principal/Owner/Manager created by vendor/admin chain or public-portal signup under Main Vendor → email + SMS credentials after approval. Recorded as **ADR-006**; decision doc `00_MASTER_KNOWLEDGE/14_LOGIN_SIGNUP_AUTH_DECISION.md`. Master PRS text amendment pending §26 change control. |
| D-003…D-017 | **OPEN / BLOCKED** | As listed below; none approved yet. |

> Technology approval (C4, C5) is **not** Phase 1 authorization. A separate explicit owner instruction is required before Phase 1 implementation.

## The approval list

| # | Decision ID | What | Why approval needed | PRS ref | Options | Recommendation |
| --- | --- | --- | --- | --- | --- | --- |
| D-001 | C4 | Database architecture | **APPROVED.** Developer comparison submitted and owner approved | §6, §3.4 | PostgreSQL (score 106/110) vs MySQL (86) vs MongoDB (73) vs hybrid (90) | **PostgreSQL APPROVED.** Recorded as ADR-001 (approved). Gates database implementation (all data-tier). |
| D-002 | C5 | Mobile framework | **APPROVED.** Developer comparison submitted and owner approved | §6, §3.4 | Flutter (99/110) vs React Native (86) vs native (83) vs Kotlin Multiplatform (83) | **Flutter APPROVED** (mobile implementation only). Recorded as ADR-002 (approved). Does not gate backend foundation. |
| D-003 | C20, C29 | AI retry limits, intervals, quality thresholds | Developer to recommend, tuned on real school photos | §6 | Propose values (retry count, backoff, face-confidence threshold) | Developer to propose after tuning on sample school photos; do not hard-code arbitrary values. |
| D-004 | C58 | Backup feasibility + cost | **RULED (03 Dec 2026)** — run the developer feasibility study with a measured PITR/restore drill FIRST, then decide managed-PITR vs self-hosted from results; RPO 15 min / RTO 4 h stay UNVERIFIED until the drill is measured | §6 | VPS vs managed DB backup, off-site encrypted copy | Developer feasibility study + measured drill before build; do not claim targets before evidence. |
| D-005 | C8, C50, C77–C79, C86 | GST invoicing, tax treatment, seller-of-record, settlement flow | Requires qualified GST professional / accountant validation | §6 | Professional design review before production deployment | Engage CA; GST design stays provisional until validated. |
| D-006 | C67, C79 | Retail subsidiary seller-of-record | Confirmation the subsidiary's actual registration + GSTIN supports it | §6 | Legal + GST confirmation | Owner with legal + GST advice. Blocks public eCommerce (M8). |
| D-007 | C33, C40, C64 | Retention schedules (backup expiry, personal-data retention) | Documented periods per legal advice | §6 | Legal advice | Owner with legal. Blocks data-deletion module. |
| D-008 | C19, C32, C74 | Physical printing + logistics SOW amendment | Formal addendum approved by both parties | §6 | Addendum covering facilities/staff/machinery/couriers/costs/timelines/acceptance | Owner + developer. Blocks production build (M5). |
| D-009 | C21 | Performance benchmark profile (server, hardware, worker count, card design, DPI, method) | Developer + owner to define before measuring | §6 | Documented profile; agree alternative target/hardware if KVM2 can't meet it | Define profile early; run on named VPS. |
| D-010 | §6 | Super Admin config numbers: default advance %, refund limits, commission max, wallet/credit limits, SLA timings | Super Admin configuration (numbers) | §6 | Set limits per C69/C70/C71/C76/C44 | Super Admin to configure; backend reads config, not hard-coded. |
| D-011 | §22 | Print specification (bleed, crop marks, ICC profile, PDF/X profile, imposition) | Confirmed with the printing team | §6 | Printing team sign-off | Printing team. Blocks print-engine finalization (M8). |
| D-012 | §24 | Client-side dependencies (DB schema/sample data, teacher links, brand assets, Play Store, VPS/domains, Razorpay keys, WhatsApp creds, courier, 4K screencast) | Needed from SHRI ENTERPRISES for integration/launch | §6 | — | SHRI ENTERPRISES. Track in M9. |
| D-013 | §13.1 | Additional legal sign-up fields (address, GSTIN, PAN, contact person) | Still Pending (question Q32) in PRS | §13.1 | Owner confirms required fields | Owner. Small but blocks sign-up form finalization. |
| D-014 | §13.5 | Session policy | **RULED — APPROVED (03 Dec 2026).** Owner ruled: Main Vendor/Vendor Admin refresh **90 d**; strict single session (**Super Admin may opt into multi**); public/field idle **14 d** / absolute **90 d**; FE idle **14 d**; school-side idle NONE (C62); 15-min access / 365-d school refresh (C61) unchanged | §13.5 | Propose token/refresh/lifecycle values | **D-014 RULED (03 Dec 2026):** values above are final; M1-T04/T08 read them from configuration. Prior state "UNDER REVIEW — NOT APPROVED" preserved in the D-014 decision paper (`PreM1_Review/02…`). See ADR-003 + decision paper. |
| D-015 | §14.5 | Sample-proof count (9 vs 10 in SOW) | SOW says 9 in one place, 10 in another; confirm | §14.5 | 9 or 10 | Owner confirms. Minor, non-blocking. |
| D-016 | §16 | Guest-order recovery | Pending in PRS | §16 | Enable/disable guest order recovery | Owner decides. |
| D-017 | §15.4 | Public fields on QR verification page + parent phone in vCard | Need privacy approval | §15.4, §15.4 | Exact public field set | Owner with privacy review. |
| D-018 | C75 | Release scope: "bus tracking and live GPS" moved from Phase 2 to Phase 1 | **APPROVED.** Owner confirmed "YES YE PHASE 1 ME AAYEGA" (22 Nov 2026). Recorded in change log; Master PRS C75 update via §26 change control; SOW amendment (C74) flagged as a contract step. | §3.11 (C75) | Keep in Phase 2 (C75) vs move to Phase 1 | **Move to Phase 1. D-018 APPROVED (22 Nov 2026).** Parent-facing Live Bus Tracking + Bus Notifications are now Phase 1 in-scope (see `01_PRODUCT/Parent_Section_Requirements.md` §8). |
| D-019 | C22, C23, §15 | New "Super Principal" role above campus Principals (multi-campus + multi-Principal oversight) with a `_1/_2/_3` school-code suffix scheme | **APPROVED — Option A (23 Nov 2026).** Owner chose to amend approved C22 (allow a parent organisation + cross-campus access) and C23 (add Super Principal above campus Principals), plus the `_1/_2/_3` code scheme. Master PRS C22/C23/§15 update pending §26 change control; cross-campus student-data privacy review (C28) required before production build | C22, C23, §13/§729, §15.1–15.3, §26 | A) Amend C22+C23 and build the role · B) Keep C22, use existing Vendor/Super-Admin oversight · C) Defer | **Option A APPROVED (23 Nov 2026):** amend C22 + C23 to add the Super Principal role (multi-campus + multi-Principal oversight) and the `_1/_2/_3` school-code scheme. Master PRS C22/C23/§15 update pending §26 change control; cross-campus student-data privacy review (C28) required before production build; design prototype may proceed on proposed defaults — see `07_AI_AGENTS/Reports/Phase1/05_Super_Principal_MultiCampus_Decision_Paper.md`. |
| D-020 | C23, new C88, C89 | Add **Vice Principal** and **School Coordinator** as school-side roles (with role UIs) | **APPROVED (26 Nov 2026).** Owner confirmed "add vice principal role and school coordinator role as well, make UI of both, update PRS". Amends C23 role list; adds C88 (Vice Principal) + C89 (School Coordinator); recorded as ADR-005. Master PRS update via §26 change control | §3.1 (C23), new C88, C89, §26 | A) Add both roles + UIs · B) VP only · C) Treat both as custom Staff roles (no dedicated UI) | **APPROVED (26 Nov 2026):** add both roles as campus-scoped, Principal-subordinate school-side roles with dedicated role UIs. Vice Principal = deputy (delegated proof-approval, attendance oversight, complaint triage; no permanent-delete/ownership transfer). School Coordinator = operational coordination, edit-scope only. Neither exceeds Principal/vendor/platform permissions (C23). |
| D-021 | §13.5, C2, C41, C59–C62 | Login & signup auth (role-wise login fields, default password, forgot-password, provisioning routes) | **APPROVED (01 Dec 2026).** Owner fixed the per-role login flow; recorded as ADR-006. Master PRS text amendment pending §26 change control | §13.5, C2, C41, C59–C62 | Role-wise login identifiers / default password / forgot-password / provisioning routes | **D-021 APPROVED (01 Dec 2026):** Student login = mobile + School Code + Admission Number, password DOB (DDMMYYYY); Parent = mobile + School Code, password own mobile; Teacher/Staff/VP = mobile + School Code, password DOB. Forgot-password (school roles): mobile + School Code verified server-side, OTP only if record found. No open signup for school roles — Principal-sent link/QR → direct signup. Principal/Super Principal/Owner/Manager created by vendor/admin chain or public-portal signup under Main Vendor → email + SMS credentials after approval. See `00_MASTER_KNOWLEDGE/14_LOGIN_SIGNUP_AUTH_DECISION.md`. |

## Summary by gate

| Gate | Decision IDs | Blocks |
| --- | --- | --- |
| Owner approval (technical) | D-001 | Database implementation (all data-tier) |
| Owner approval (technical) | D-002 | Mobile implementation only (NOT unrelated backend foundation) |
| Owner approval (technical) | D-014 | **RULED (03 Dec 2026)** — finalization of the relevant session policy (§13.5): values above |
| Owner approval (scope) | D-018 | Bus tracking + live GPS Phase 1 scope (amends C75 release scope) |
| Owner approval (scope + rules change) | D-019 | "Super Principal" multi-campus role + `_N` school-code scheme — **APPROVED Option A (23 Nov 2026)**: amends approved C22 + C23 and §15 scope/API. Master PRS update pending §26 change control; cross-campus student-data privacy review (C28) required before production build |
| Owner approval (scope + rules change) | D-020 | **Vice Principal + School Coordinator school-side roles — APPROVED (26 Nov 2026)**: amends C23 role list, adds C88 (Vice Principal) + C89 (School Coordinator); recorded as ADR-005. Master PRS update via §26 change control |
| Owner approval (rules change) | D-021 | **Login & signup auth — APPROVED (01 Dec 2026)**: role-wise login identifiers/default password, forgot-password record-check before OTP, no open school signup (Principal link/QR), management-role provisioning via vendor/admin or public-portal signup under Main Vendor → email+SMS credentials. Recorded as ADR-006; Master PRS text amendment pending §26 change control |
| Developer recommend → owner | D-003, D-004, D-009 | AI pipeline, DevOps, performance |
| Professional validation | D-005, D-006, D-007, D-011 | M6 (finance), M8 (ecommerce), deletion, print engine |
| Contract step | D-008 | M5 (production) |
| Super Admin config | D-010 | Finance, complaints |
| Client dependencies | D-012 | M9 (launch) |
| Owner minor confirms | D-013, D-015, D-016, D-017 | Sign-up form, minor |

## Required before Phase 1 starts (blocking)
- **D-001 (PostgreSQL)** gates **database implementation** (all data-tier, including the foundation F1–F5 that needs a database to exist).
- **D-002 (Flutter)** gates **mobile implementation only** — it does **not** block unrelated backend foundation work.
- **D-014 (session values)** — **RULED (03 Dec 2026)**; gates **finalization of the relevant session policy** (§13.5) — values now final.
- **D-008 (SOW)** before production; **D-005 (GST)** before finance; **D-006 (subsidiary)** before public ecommerce.

## What the owner should do next
1. Approve D-001 (PostgreSQL) and D-002 (Flutter) — the developer's comparisons are ready (deliverables 06, 07).
2. Confirm D-013, D-015, D-016, D-017 (minor, fast).
3. Set Super Admin config numbers (D-010) or delegate with limits.
4. Task the CA/legal/professional validation for D-005, D-006, D-007, D-011.
5. Provide client-side dependencies (D-012) ahead of M9.
