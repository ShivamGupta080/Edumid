# EDUMID — MASTER KNOWLEDGE RECONCILIATION REPORT

> Knowledge Audit deliverable · 02 Dec 2026 · **AUDIT ONLY — no canonical file modified.**
> Scope: entire knowledge base in `00_MASTER_KNOWLEDGE/`, `01_PRODUCT/`, `07_AI_AGENTS/`, `docs/`, top-level specs.
> Status vocabulary: `RESOLVED_BY_EXISTING_OWNER_DECISION` · `APPROVED_BUT_PRS_AMENDMENT_PENDING` · `DOCUMENTATION_OUTDATED` · `OWNER_DECISION_REQUIRED` · `UNDER_REVIEW` · `BLOCKED_BY_EXTERNAL_VALIDATION` · `NO_CONFLICT`.

---

## 1. Conflict register (RCN-01 … RCN-19)

| ID | Conflicting statements | Source A | Source B | Ref | Dates | Authority | Owner decision resolves? | PRS amendment pending? | Affected | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RCN-01** | "Database … Developer to recommend (C4)" / "Open; developer comparison required" vs **PostgreSQL APPROVED (D-001)** | PRS §2.4 table, §4 row, §6 row (lines 119, 373, 475) | ADR-001 (07_TECHNICAL_DECISIONS.md) + D-register D-001 | PRS line 119/373/475 | 27 Nov (PRS) vs 21 Nov (D-001) | AUTH | **Yes — D-001/ADR-001** | Yes (§2.4/§4/§6 wording stale) | All data-tier | **RESOLVED_BY_EXISTING_OWNER_DECISION** (PRS wording still needs refresh → `DOCUMENTATION_OUTDATED` for those rows) |
| **RCN-02** | "Mobile … Developer to recommend (C5)" / "not yet chosen (C5)" vs **Flutter APPROVED (D-002)** | PRS §2.4/§4/§6 (lines 120, 374, 476) + `09_DESIGN_STANDARDS.md` §15.1 line 47 | ADR-002 + D-register D-002 | PRS 120/374/476; 09:47 | 27 Nov vs 21 Nov | AUTH | **Yes — D-002/ADR-002** | Yes (PRS rows + 09:47) | Mobile | **RESOLVED_BY_EXISTING_OWNER_DECISION** (09:47 + PRS rows stale → `DOCUMENTATION_OUTDATED`) |
| **RCN-03** | "Idle session timeout **14 days (all roles)**" vs C62 "inactivity alone never logs out Principal/Teacher/Staff" | `Reports/Phase1/M1/00_Session_Policy_Decision_Paper.md` line 28/50 | `01_MASTER_PRS.md` C62 (line 309) + `PreM1_Review/02_D014_Session_Policy_Review.md` line 11/32 | DP:28; PRS:309 | 22 Nov | AUTH (C62) | **Yes for school-side** (C62 → NONE); **No for public/field** | D-014 | Principal/Teacher/Staff (school-side), Parent/Student/field | **RESOLVED_BY_EXISTING_OWNER_DECISION** (school-side = none per C62); public/field idle 7 vs 14 d = `UNDER_REVIEW` (D-014) |
| **RCN-04** | ADR-003: session policy **UNDER REVIEW, NOT APPROVED** ("None yet … stays provisional") vs concrete session values in PRS/04/08/10 (15-min token, 365-day school login, refresh rotation, revocation) | `07_TECHNICAL_DECISIONS.md` ADR-003 (lines 61–71) | PRS C61 (308), C62 (309); `04_BR-028`; `08_§3.9`; `10_§8.2` | 07:61-71; PRS:308-309 | 01 Dec vs 27 Nov | AUTH | **Partially** — C61/C62 are approved; idle/absolute/concurrent are NOT | **Yes** (idle/absolute/concurrent must stay configurable) | Auth/sessions | **UNDER_REVIEW** (D-014). 15-min/365-day = approved baseline (C61); idle/absolute/concurrent NOT finalizable |
| **RCN-05** | **Super Principal (D-019, Option A)** approved vs PRS C22 "No parent organisation, no cross-campus access" + C23 role list **without** Super Principal | `15_Decisions_Requiring_Owner_Approval.md` D-019 + ADR-004 | `01_MASTER_PRS.md` C22 (153), C23 (154) | PRS:153-154 | 23 Nov vs 27 Nov | AUTH | **Yes — D-019/ADR-004** | **Yes** (C22/C23/§15 amendment pending; C28 cross-campus privacy review required) | School roles, campus model, auth token (campus set) | **APPROVED_BUT_PRS_AMENDMENT_PENDING** + `DOCUMENTATION_OUTDATED` (05 role/perm doc lacks Super Principal) |
| **RCN-06** | **Vice Principal + School Coordinator (D-020)** approved + PRS C23/C88/C89 amended vs `05_USER_ROLES_PERMISSIONS.md` **not listing** VP/Coordinator in §9 or §5.1 | `01_MASTER_PRS.md` C23 (154), C88 (156), C89 (157), C28 (155) | `05_USER_ROLES_PERMISSIONS.md` §9 (lines 15–48), §5.1 (55–65) | PRS:154-157; 05:15-65 | 26 Nov vs 21 Nov | AUTH | **Yes — D-020/ADR-005** | Logged via change log v0.5 (PRS done); **05 still outdated** | School roles, permissions | **RESOLVED_BY_EXISTING_OWNER_DECISION** (PRS amended); `DOCUMENTATION_OUTDATED` for 05 |
| **RCN-07** | **C90 RBAC/ABAC/custom roles** in PRS vs `05_USER_ROLES_PERMISSIONS.md` **no RBAC/ABAC/custom-role content** | `01_MASTER_PRS.md` C90 (158) + change log v0.6 | `05_USER_ROLES_PERMISSIONS.md` (whole file) | PRS:158; 05 | 27 Nov vs 21 Nov | AUTH | **Yes — C90** | Logged (change log v0.6) | Access control | **RESOLVED_BY_EXISTING_OWNER_DECISION**; `DOCUMENTATION_OUTDATED` for 05 |
| **RCN-08** | **D-021 + D-021-A** login/signup auth approved vs PRS **no C91 / no auth-rule row**; `05`/`06` not updated; spec v2 superseded | `14_LOGIN_SIGNUP_AUTH_DECISION.md` (D-021 §2–4, D-021-A §8) | PRS §13.5/§14 (no C91), `05`, `06` §19.1/19.2, `specs/login_signup_spec_v2.txt` | 14:15-128 | 01 Dec | DECISION (auth) | **Yes — D-021/D-021-A** | **Yes** (proposed C91 / §13.5/§14 amendment pending) | Auth, signup, forgot-password, roles | **APPROVED_BUT_PRS_AMENDMENT_PENDING** + `DOCUMENTATION_OUTDATED` (05/06 + spec v2 supersession) |
| **RCN-09** | **D-021-A** recorded in `14_LOGIN_SIGNUP_AUTH_DECISION.md` §8 but **absent** from D-register (`15_Decisions…`) and change log v0.7 | `14_LOGIN_SIGNUP_AUTH_DECISION.md` §8 (96–128) | `15_Decisions_Requiring_Owner_Approval.md` D-021 row; `11_CHANGE_LOG.md` v0.7 | 14:96-128; 15:16; 11:11 | 01 Dec | DECISION | **Yes — D-021-A** | Yes (register row) | Auth | **DOCUMENTATION_OUTDATED** (register + change log need D-021-A row) |
| **RCN-10** | Class-deletion policy (soft-delete only when zero active students; actor+audit; no hard delete; students untouched) implemented in migration vs **no owner decision ID in D-register / change log / PRS** | `04_DATABASE/migrations/0027_class_deletion_policy.sql` | D-register, change log, PRS (grep: no class-deletion C-row/D-ID) | 0027:1-21 | — | AUTH | **No — no recorded D-ID** | N/A | Class/student deletion | **OWNER_DECISION_REQUIRED** (classify as needing owner confirmation; do not present as an existing PRS decision) |
| **RCN-11** | PROJECT_STATUS: "Web = Next.js recorded as **new ADR-006**" vs ADR-006 = **Login & signup auth (D-021)**; Next.js web **not in ADR register** | `07_AI_AGENTS/PROJECT_STATUS.md` line 16 | `07_TECHNICAL_DECISIONS.md` ADR-006 (107–121) | PS:16; ADR:107 | 01 Dec | AUTH | N/A | Yes (record Next.js as an ADR; fix miscite) | Web frontend | **DOCUMENTATION_OUTDATED** (wrong ADR number; Next.js not recorded) |
| **RCN-12** | Master Policy (2 Dec 2026): **Phase 1 NOT AUTHORIZED** vs PROJECT_STATUS: M1+M3 COMPLETE, M4/M5 core DONE, M7 mobile app built, 62/62 e2e pass, "owner authorized 27 Nov 2026 overnight build"; repo contains substantial untracked/modified backend+mobile code | Attached Master Project Policy §2.3 | `07_AI_AGENTS/PROJECT_STATUS.md` lines 6–9, 22 | policy §2.3; PS:6-9,22 | 02 Dec (policy) vs 01 Dec (PS) | AUTH (policy = latest) | **No — needs owner confirmation** | N/A | Whole project | **OWNER_DECISION_REQUIRED** (Phase 1 authorization status must be re-confirmed; PROJECT_STATUS "complete" claims are from a parallel track and conflict with the latest policy) |
| **RCN-13** | M1 tenancy: **RLS as FIRST isolation layer** vs C59 "**backend-enforced**" permissions/isolation (app-layer primary, RLS second line) | `Reports/Phase1/M1/03_Tenancy_and_Isolation_Strategy.md` | `01_MASTER_PRS.md` C59 (306), §2.3; `PreM1_Review/01` C-1 | 03; PRS:306; R1:C-1 | 22 Nov | AUTH | **No** (C59 approach under review) | N/A | Tenancy/security | **UNDER_REVIEW** (C-1; M1 design re-ordered, not approved) |
| **RCN-14** | BR-027 (Super Admin email/OTP each sign-in) vs C60 (MFA) — M1 identity doc did not state BR-027 | `04_BUSINESS_RULES.md` BR-027 (43) | `01_MASTER_PRS.md` C60 (307); `PreM1_Review/01` C-2 | 04:43; PRS:307 | 21 Nov | AUTH | **Yes — C60 + BR-027 (Active)** | N/A | Auth | **RESOLVED_BY_EXISTING_OWNER_DECISION** (BR-027 Active + mandatory MFA C60) |
| **RCN-15** | M1 RBAC doc "derived from §9" but lists a **subset** of the 32 §9 actions | `Reports/Phase1/M1/04_RBAC_and_Permission_Enforcement_Matrix.md` | `01_MASTER_PRS.md` §9 (558+) | M1/04; PRS:558 | 22 Nov | AUTH | **Yes — C90** (enumerate full matrix) | N/A | RBAC | **RESOLVED_BY_EXISTING_OWNER_DECISION** (C-4; enumerate full §9 before build) |
| **RCN-16** | `02_APPROVED_DECISIONS.md` v2.0 is a **coarser summary**; no precedence banner; PRS §3 is finer/authoritative | `02_APPROVED_DECISIONS.md` header (v2.0) | `01_MASTER_PRS.md` §1 precedence, §3 register | 02:1-3; PRS:56-62,129 | 21 Nov vs 27 Nov | AUTH | N/A | No | Decision interpretation | **DOCUMENTATION_OUTDATED** (add "PRS §3 authoritative; v2.0 summary" banner; on difference PRS wins) |
| **RCN-17** | **D-018 (bus tracking → Phase 1)** approved vs PRS **C75 still lists bus tracking under Phase 2** | `15_Decisions_Requiring_Owner_Approval.md` D-018 + change log v0.3 | `01_MASTER_PRS.md` C75 (355), §7.1 (504–510) | 15:42; PRS:355 | 22 Nov vs 27 Nov | AUTH | **Yes — D-018** | **Yes** (C75/§7.1 amendment pending; SOW amendment C74 = contract step) | Transport, parent | **APPROVED_BUT_PRS_AMENDMENT_PENDING** |
| **RCN-18** | Sample-proof count: "SOW says **9** in one place and **10** in another; confirm the number" | `09_DESIGN_STANDARDS.md` §14.5 line 30 | `15_Decisions_Requiring_Owner_Approval.md` D-015 | 09:30; 15:40 | 21 Nov | AUTH | **No — D-015 open** | N/A | Design/proof | **UNDER_REVIEW** (D-015, minor owner confirm) |
| **RCN-19** | `03_CONFLICT_RESOLUTION.md` is an **empty placeholder** but the task asks to rebuild the conflict register; prior conflicts (CON-01…08/MISS-01…07) were resolved by Phase 0.1 population | `03_CONFLICT_RESOLUTION.md` (1–16) | `Reports/Phase0/04_Conflict_and_Missing_Requirements_Report.md` (CON-01…08) | 03:1-16; P0/04:8-53 | 21 Nov | AUTH | N/A | N/A | Knowledge base | **DOCUMENTATION_OUTDATED** (03 stays placeholder until owner review; this report §3 is the live register; prior CON-01…08 resolved) |

---

## 2. Decision-history application (task §5 A–I) — findings

| Task item | Finding | Classification |
| --- | --- | --- |
| **A. Database D-001** | ADR-001 = PostgreSQL APPROVED. PRS §2.4/§4/§6 + §3.4 wording still say "developer to recommend / open". Phase-1 vs architecture authorization distinction preserved. | Approved; PRS rows stale → RCN-01 |
| **B. Mobile D-002** | ADR-002 = Flutter APPROVED (mobile only). PRS §2.4/§4/§6 + `09` §15.1 still "not yet chosen". Flutter ≠ Phase 1 authorization. | Approved; PRS rows stale → RCN-02 |
| **C. Session D-014** | ADR-003 = UNDER REVIEW. C61/C62 values (15-min, 365-day school, revocation) are approved baseline. Idle/absolute/concurrent NOT finalizable. M1 decision paper's 14-day-all-roles is superseded for school-side (C62 = none); public/field 7 vs 14 still open. | RCN-03/04 |
| **D. Super Principal D-019/ADR-004** | Option A approved. PRS C22/C23 NOT amended (still "no parent org / no cross-campus"). C28 cross-campus privacy review required. Normal Principal campus isolation unchanged. | RCN-05 |
| **E. VP + Coordinator D-020/ADR-005** | Both approved, campus-scoped, Principal-subordinate. PRS C23/C88/C89/C28 amended (change log v0.5). `05` role/perm doc not updated. | RCN-06 |
| **F. Access control C90** | RBAC/ABAC/custom-role model approved; effective access = role grant ∩ attribute conditions; custom role never exceeds creator. In PRS (line 158). `05` not updated. | RCN-07 |
| **G. Login/signup D-021/D-021-A** | Read fully. D-021-A supersedes §2/§4 rows for the named roles; provisioning §3 + security flags §5 unchanged. PRS amendment pending (proposed C91). D-021-A not in D-register/change log. Spec v2 items superseded per §6. | RCN-08/09 |
| **H. Student deletion C6** | Role-based soft delete (erases photo) + Super Admin permanent delete preserved. No new deletion behaviour introduced. | NO_CONFLICT |
| **I. Class deletion** | Only migration `0027_class_deletion_policy.sql` implements it (soft delete, zero-active-students, actor+audit). **No D-ID in D-register/change log/PRS.** → classify as **requiring owner confirmation**, not an existing PRS decision. | RCN-10 |

---

## 3. Consolidated conflict register (rebuilt — statuses)

| # | Conflict | Status |
| --- | --- | --- |
| 1 | DB open wording vs PostgreSQL approved | RESOLVED_BY_EXISTING_OWNER_DECISION (PRS rows stale) |
| 2 | Mobile open wording vs Flutter approved | RESOLVED_BY_EXISTING_OWNER_DECISION (PRS + 09 rows stale) |
| 3 | 14-day idle proposal vs C62 | RESOLVED_BY_EXISTING_OWNER_DECISION (school-side = none); public/field UNDER_REVIEW |
| 4 | Session policy under review (idle/absolute/concurrent) | UNDER_REVIEW (D-014) |
| 5 | Super Principal approved vs PRS C22/C23 un-amended | APPROVED_BUT_PRS_AMENDMENT_PENDING |
| 6 | VP/Coordinator approved; PRS amended; 05 not updated | RESOLVED (PRS) + DOCUMENTATION_OUTDATED (05) |
| 7 | C90 approved; 05 not updated | RESOLVED (PRS) + DOCUMENTATION_OUTDATED (05) |
| 8 | D-021/D-021-A approved; PRS no C91; 05/06 not updated | APPROVED_BUT_PRS_AMENDMENT_PENDING + DOCUMENTATION_OUTDATED |
| 9 | D-021-A missing from D-register + change log | DOCUMENTATION_OUTDATED |
| 10 | Class deletion has no owner decision ID | OWNER_DECISION_REQUIRED |
| 11 | PROJECT_STATUS mis-cites ADR-006; Next.js not an ADR | DOCUMENTATION_OUTDATED |
| 12 | Phase 1 authorized? (policy vs PROJECT_STATUS + built code) | OWNER_DECISION_REQUIRED |
| 13 | M1 RLS-first vs C59 app-layer-primary | UNDER_REVIEW (C-1) |
| 14 | BR-027 vs C60 | RESOLVED_BY_EXISTING_OWNER_DECISION |
| 15 | M1 RBAC §9 subset | RESOLVED_BY_EXISTING_OWNER_DECISION (C-4) |
| 16 | 02 v2.0 no precedence banner | DOCUMENTATION_OUTDATED |
| 17 | D-018 bus tracking; PRS C75 not amended | APPROVED_BUT_PRS_AMENDMENT_PENDING |
| 18 | Sample-proof 9 vs 10 | UNDER_REVIEW (D-015) |
| 19 | 03 conflict register empty (prior CON-01…08 resolved) | DOCUMENTATION_OUTDATED |

---

## 4. Summary counts (for the final report)

| Metric | Count |
| --- | --- |
| Knowledge documents inspected | 63 (00_MASTER_KNOWLEDGE 15, 01_PRODUCT 1, 07_AI_AGENTS 33, docs/superpowers 5, top-level specs 3, AGENTS.md + .hermes.md + 6 scratch) |
| Documents missing (policy §3.3 mandatory) | 11 (`MASTER_PROJECT_POLICY.md`, `MASTER_PROJECT_STATUS.md`, `MASTER_IMPLEMENTATION_TRACKER.md`, `MASTER_API_INVENTORY.md`, `MASTER_DATABASE_CHANGELOG.md`, `MASTER_TEST_REPORT.md`, `MASTER_SECURITY_AUDIT.md`, `MASTER_PROTOTYPE_COMPLIANCE.md`, `MASTER_INTEGRATION_MATRIX.md`, `RELEASE_READINESS_REPORT.md`, `BLOCKERS_AND_DEPENDENCIES.md`) |
| Duplicate / overlapping | 5 clusters (decision registers, session values, auth rules, roles, conflict register) |
| Conflicts identified | 19 |
| Resolved by existing owner decision | 6 (RCN-01,02,03,06,07,14,15 — 7 incl. RCN-06/07 partial) |
| Approved but PRS amendment pending | 4 (RCN-05,08,17 + RCN-01/02 wording) |
| Documentation outdated | 9 (RCN-06/07/09/11/16/19 + stale rows of 01/02/05/09) |
| Owner decision still required | 2 (RCN-10 class deletion, RCN-12 Phase 1) |
| Under review | 5 (RCN-03 public/field idle, 04, 13, 18 + C59 approach) |
| Blocked by external validation | D-005/006/007/011 (GST, subsidiary, retention, print spec — CA/legal/contract) |

## 5. Verification

All findings cite exact file + line references read from disk. No resolution is asserted without an existing owner decision; RCN-10 and RCN-12 are explicitly left for the owner. Canonical knowledge files were **not modified** by this audit.
