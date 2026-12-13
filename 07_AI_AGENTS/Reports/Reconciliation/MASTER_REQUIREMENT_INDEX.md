# EDUMID — MASTER REQUIREMENT INDEX

> Knowledge Audit deliverable · 02 Dec 2026 · **AUDIT ONLY — no canonical file modified.**
> Trace: **Owner Decision → PRS Requirement → Business Rule → Workflow → Role Permission → Prototype → API → Database → Acceptance Test.**
> Unique traceable ID per requirement area: `REQ-###`. Gaps flagged where the artefact is verifiably absent (prototype file / migration / API contract / acceptance test).

## How to read this index

- **C-###** = approved decision (PRS §3). **BR-###** = business rule (`04_BUSINESS_RULES.md`, PRS §18). **§19.x** = workflow (`06_WORKFLOWS.md`, PRS §19). **Perm** = permission row (`05_USER_ROLES_PERMISSIONS.md` §9 / PRS §9). **Proto** = prototype in `02_DESIGN/`. **API** = M1 API contracts (`Reports/Phase1/M1/06_API_Contracts.md`, PRS §20.2). **DB** = migration in `04_DATABASE/migrations/`. **Test** = PRS §8.2 scenario.
- "∅" = nothing verifiably present for that cell.

## 1. Requirement areas (index)

| ID | Requirement area | Owner decision | PRS | Business rule | Workflow | Permission | Prototype | API | Database | Acceptance test | Gap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **REQ-001** | Identity, tenancy & authentication | C1, C2, C41, C59–C62, C90, D-021/D-021-A | §3.1, §13.5, §20.2 | BR-020…031 | §19.1, §19.2 | §9 Approve vendor / access & device | `role_hub.html`, `02_DESIGN/Mobile_Design/*` | M1/06 (`/auth/*`) | 0001, 0008, 0010, 0012, 0013 | §8.2 Sign-up / Sessions / Tenancy | Auth per-role login not yet in PRS (C91 pending) |
| **REQ-002** | Vendor hierarchy & onboarding | C2, C11, C41, C52–C54 | §3.1 | BR-001…008, BR-020…026 | §19.1, §19.3 | §9 Approve/Set Default/Transfer/Create staff | `admin_console.html` | M1/06 (`/vendor/*`) | 0001 | §8.2 Sign-up (keep pending until approval) | ∅ |
| **REQ-003** | School structure & roles | C22, C23, C88, C89, C28, D-019, D-020 | §3.1, §15.1 | BR-024 | §19.2 | §9 (school roles) + C88/C89 rows | `principal_app_prototype.html`, `super_principal_app_prototype.html`, `vice_principal_app_prototype.html`, `school_coordinator_app_prototype.html` | M1/06 (`/school/*`) | 0001, 0002 | §8.2 Tenancy | Super Principal in PRS C22/C23 pending (D-019); 05 perm doc not updated |
| **REQ-004** | Client & school management | C53, C22 | §3.1, §3.6 | BR-002, BR-003, BR-007 | §19.3 | §9 Transfer client / Confirm receipt | `school_id_dashboard.html` | M1/06 (`/clients/*`) | 0002 | §8.2 Delivery | ∅ |
| **REQ-005** | Student data collection & import | C24, C7, C6, C39 | §3.2 | BR-040…050 | §19.4, §19.6 | §9 Edit / Soft-delete | `student_app_prototype.html`, `teacher_app_prototype.html` | M1/06 (`/data/*`, `/students/*`) | 0002 | §8.2 Deletion / Locking | ∅ |
| **REQ-006** | Photo management & AI processing | C3, C20, C29, C33, C40, C42, C43, C68 | §3.2, §3.5, §5.4 | BR-060…067 | §19.5, §19.6 | §9 (photo upload/review) | `teacher_app_prototype.html`, `student_app_prototype.html` | M1/06 (`/photos/*`) | 0003, 0011, 0015 | §8.2 Photos / Rooted devices / Offline | AI retry/quality thresholds open (D-003) |
| **REQ-007** | Design, template & proof | C36, §14.5 | §3.6, §14.5 | BR-070, BR-073 | §19.7 | §9 Approve proof (Principal/delegate) | `principal_design_proof_studio.html`, `principal_proof_workflow_prototype.html`, `designer_app_prototype.html` | M1/06 (`/design/*`) | 0003, 0014 | §8.2 Proof | Sample-count 9 vs 10 open (D-015) |
| **REQ-008** | Quote & Print Order | C18, C13, C8, C10 | §3.3, §3.7 | BR-071, BR-072, BR-074, BR-075 | §19.8 | §9 Send/Accept quote, Confirm PO, Release | `idcard_data_flow_prototype.html`, `connected_flow.html` | M1/06 (`/orders/*`) | 0004 | §8.2 Production authority / Invoices | ∅ |
| **REQ-009** | Production & QC | C13, C31, C45, C46, C47 | §3.7 | BR-072, BR-076…080 | §19.9 | §9 Queue/start printing, QC disposition, Ready for Dispatch | `operator_app_prototype.html`, `staff_operator_console.html` | M1/06 (`/ops/*`) | 0004, 0025 | §8.2 Production authority | ∅ |
| **REQ-010** | Reprint | C25, C38, C57 | §3.7 | BR-050, BR-081 | §19.10 | §9 Approve reprint (Principal) | `idcard_correction_prototype.html` | M1/06 (`/reprint/*`) | 0021 | §8.2 Deletion | ∅ |
| **REQ-011** | Dispatch & delivery | C26, C46, C51 | §3.3, §3.7, §3.8 | BR-079, BR-080, BR-098 | §19.11 | §9 Record courier / Confirm receipt / Confirm distribution | `staff_student_card_tracking.html`, `idcard_tracking_final.html` | M1/06 (`/delivery/*`) | 0004, 0011 | §8.2 Delivery | ∅ |
| **REQ-012** | Finance, payments, commission, settlement | C8, C48–C50, C67, C69–C70, C76–C87 | §3.10, §3.11, §5.5 | BR-090…099 | §19.8, §19.13 | §9 Refund, Close period, Approve payouts | `admin_console.html` (finance), `13_C87_PAYMENT_RECONCILIATION.md` | M1/06 (`/finance/*`, `/gateway/*`, `/commission/*`, `/docs-wallet/*`) | 0005–0007, 0019, 0020, 0023 | §8.2 Payments / Invoices | GST/settlement blocked on CA (D-005); subsidiary blocked (D-006) |
| **REQ-013** | Public eCommerce | C67, C79, C48, C49, C30 | §3.10, §16 | BR-* | §19.12 | §9 (public user/guest) | `02_DESIGN/Web_Console/index.html` (storefront), `product_awareness_prototype.html` | M1/06 (`/public/*`, `/commerce/*`) | 0022 | §8.2 (public handoff) | Subsidiary seller-of-record blocked (D-006); guest recovery open (D-016) |
| **REQ-014** | Notifications & complaints | C17, C37, C44, C55, C56 | §3.8, §5.7 | BR-096, BR-099 | §19.x | §9 Close/Reopen complaint | `principal_quick_actions_prototype.html` | M1/06 (`/notifications/*`, `/complaints/*`) | 0016, 0024 | §8.2 | ∅ |
| **REQ-015** | Attendance & transport | C16, C34, D-018 | §3.1, §3.6, §7.1 | BR-* | §19.x | §9 (attendance override) | `driver_app_prototype.html`, `staff_app_prototype.html` | M1/06 (`/attendance/*`, `/transport/*`) | 0017, 0026 | §8.2 | Bus tracking PRS C75 amendment pending (D-018) |
| **REQ-016** | Security, audit & account lifecycle | C58–C66, C42, C59, C60 | §3.9, §5.6 | BR-014, BR-027…030 | §19.x | §9 Suspend school/user | `08_SECURITY_PRIVACY.md`, `Reports/Phase1/M1/07` | M1/06 (`/auth/*`, `/audit/*`) | 0006, 0013 | §8.2 Sessions / Rooted devices / Recovery | Backup feasibility unverified (C58); M1 RLS ordering under review (C-1) |
| **REQ-017** | Mobile apps | C5, C73, C42, C43, C68 | §15.1, §5.1 | BR-066 | §19.6 | §5.1 access/device | All role apps in `02_DESIGN/Mobile_Design/` (13 apps + role_hub) | M1/06 (`/sync/*`) | 0012 | §8.2 Offline / Rooted | Flutter repo audit + Phase 1 gate (D-002 ≠ Phase 1 auth) |

## 2. Gaps: requirements missing an artefact (verified absent)

| Gap | Requirement | Evidence | Action |
| --- | --- | --- | --- |
| G-01 | No `MASTER_IMPLEMENTATION_TRACKER.md` (policy §15.1) | repo-wide grep: absent | Create (owner-approved) after review |
| G-02 | No per-requirement API contract for several areas | M1/06 is planning-only, named "proposed design" | Freeze contracts before build (Phase 1) |
| G-03 | Class deletion has no owner decision ID | only migration 0027 | Owner confirms (RCN-10) |
| G-04 | Phase 1 authorization status ambiguous | policy (2 Dec) vs PROJECT_STATUS | Owner confirms (RCN-12) |
| G-05 | No acceptance test for D-021 per-role login | §8.2 lacks auth-identifier matrix | Add with C91 amendment |
| G-06 | No acceptance test for D-018 bus tracking | §8.2 lacks GPS scenario | Add with C75 amendment |
| G-07 | No acceptance test for C90 custom-role limits | §8.2 lacks RBAC/ABAC scenario | Add with C90 follow-up |
| G-08 | No prototype for Finance/Accountant role (web) | `02_DESIGN/Web_Console/` has admin/staff/operator; no dedicated accountant | Confirm whether covered by admin_console (C81–C87) |
| G-09 | No dedicated API section for transport/GPS | M1/06 §20.2 groups list | Add with transport module |

## 3. Verification

Every prototype/migration/module/API reference above was confirmed on disk. The index is **not** an exhaustive per-endpoint trace (that requires the Phase 1 build to be frozen); it is the decision→requirement→artefact backbone, with gaps flagged. Canonical files unchanged.
