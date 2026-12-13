# EDUMID — MASTER KNOWLEDGE INVENTORY

> Knowledge Audit deliverable · 02 Dec 2026 · **AUDIT ONLY — no canonical file modified.**
> Source of truth verified on disk (`D:\EDUMID`), branch `feat/vendor-portal-ui`, HEAD `1dc4bfe`.
> Authority levels: **AUTH** = authoritative source of truth · **DECISION** = owner decision record · **SUPPORT** = mechanical population of an AUTH file · **REPORT** = audit/report artifact · **REFERENCE** = spec/instruction/scratch (not authority).

## 1. Document hierarchy (the real, verified order)

| Level | Kind | Files |
| --- | --- | --- |
| **AUTH-L1** | Authoritative requirement + decision source | `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` |
| **AUTH-L1** | Architecture Decision Record register | `00_MASTER_KNOWLEDGE/07_TECHNICAL_DECISIONS.md` |
| **AUTH-L1** | Owner decision register (D-numbers) | `07_AI_AGENTS/Reports/Phase0/15_Decisions_Requiring_Owner_Approval.md` |
| **AUTH-L1** | Project status / phase gate | `07_AI_AGENTS/PROJECT_STATUS.md` |
| **AUTH-L1** | Change log | `00_MASTER_KNOWLEDGE/11_CHANGE_LOG.md` |
| **DECISION-L2** | Approved product/business decision summary (v2.0) | `00_MASTER_KNOWLEDGE/02_APPROVED_DECISIONS.md` |
| **DECISION-L2** | Decision-specific docs | `13_C87_PAYMENT_RECONCILIATION.md`, `14_LOGIN_SIGNUP_AUTH_DECISION.md`, `Reports/Phase1/05_Super_Principal_MultiCampus_Decision_Paper.md`, `Reports/Phase1/M1/00_Session_Policy_Decision_Paper.md` |
| **SUPPORT-L3** | Mechanical population of PRS | `00_PROJECT_OVERVIEW.md`, `04_BUSINESS_RULES.md`, `05_USER_ROLES_PERMISSIONS.md`, `06_WORKFLOWS.md`, `08_SECURITY_PRIVACY.md`, `09_DESIGN_STANDARDS.md`, `10_ACCEPTANCE_CRITERIA.md`, `12_OPEN_QUESTIONS.md` |
| **REPORT-L4** | Phase 0 / Phase 1 / Pre-M1 / audits | `07_AI_AGENTS/Reports/**` (see §2) |
| **REFERENCE-L5** | Specs, agent instructions, scratch | `07_AI_AGENTS/specs/**`, `Agent_Instructions/**`, `Daily_Commands/**`, `Tasks/**`, `docs/superpowers/**`, top-level `*.txt`, `_explore*/_idc_*` |

**Precedence rule (PRS §1 + policy §3.2):** latest explicit owner decision > AUTH register > approved PRS > confirmed draft > recommended > pending. A **DECISION** doc is authoritative for its own decision but never rewrites the PRS (formal §26 change control is separate).

## 2. Per-document inventory

### 00_MASTER_KNOWLEDGE/ (canonical knowledge)

| File | Purpose | Ver/date | Authority | Related decisions | Status |
| --- | --- | --- | --- | --- | --- |
| `00_PROJECT_OVERVIEW.md` | Product/business/platform overview + dev rules | 21 Nov 2026 | SUPPORT | PRS §2 | Current |
| `01_MASTER_PRS.md` | **Master PRS** (Final Developer Handoff, 3 Nov 2026) — 1,400 lines, 26 §, C1–C90, precedence, §4 supersession, §5 consolidated, §6 gates, §7 scope, §8 acceptance, §9 permission ref | 27 Nov 2026 | **AUTH** | C1–C90 | **Current but partially STALE** — see RCN-01/02/05/08/12/17 |
| `02_APPROVED_DECISIONS.md` | Approved product/business decisions, 20 topical sections (v2.0) | 21 Nov 2026 | DECISION | 87 decisions | Current (coarser than PRS §3; needs precedence banner — RCN-16) |
| `03_CONFLICT_RESOLUTION.md` | Conflict register — **EMPTY placeholder** | 21 Nov 2026 | SUPPORT | — | **Incomplete** (empty; rebuilt in reconciliation report §3) |
| `04_BUSINESS_RULES.md` | BR-001…BR-099 catalogue w/ final standing (PRS §18) | 21 Nov 2026 | SUPPORT | BR-* | Current |
| `05_USER_ROLES_PERMISSIONS.md` | Permission ref (PRS §9), access/device (§5.1,C73), staff mgmt (§14.13) | 21 Nov 2026 | SUPPORT | C1–C73 | **Outdated** — missing Super Principal/VP/Coordinator/C90 (RCN-05/06/07) |
| `06_WORKFLOWS.md` | 13 workflows w/ failure paths (PRS §19) + state machines (§5.2) | 21 Nov 2026 | SUPPORT | C-* | **Outdated** — workflows don't reflect D-021 provisioning/forgot-password (RCN-08) |
| `07_TECHNICAL_DECISIONS.md` | **ADR register** — ADR-001…ADR-006 + approval records + non-finality statement | 01 Dec 2026 | **AUTH** | D-001/002/014/019/020/021 | Current |
| `08_SECURITY_PRIVACY.md` | Security baseline (§5.6) + C58–C66 + hard rule | 21 Nov 2026 | SUPPORT | C42,C58–C66 | Current |
| `09_DESIGN_STANDARDS.md` | Design principles (§2.3), designer/templates (§14.5), mobile scope (§15.1), public eCommerce (§16) | 21 Nov 2026 | SUPPORT | C3,C5,C35,C67,C79 | **Outdated** — §15.1 says "mobile framework not yet chosen (C5)" (RCN-02); §14.5 sample-count 9 vs 10 (RCN-18) |
| `10_ACCEPTANCE_CRITERIA.md` | Phase acceptance (§8.1) + decision-linked scenario tests (§8.2) | 21 Nov 2026 | SUPPORT | C-* | Current |
| `11_CHANGE_LOG.md` | Change log v0.1 → v0.7 | 01 Dec 2026 | **AUTH** | D-018…D-021 | **Outdated** — no D-021-A row (RCN-09) |
| `12_OPEN_QUESTIONS.md` | OQ-01…OQ-09 (PRS §6 mirror) | 21 Nov 2026 | SUPPORT | D-003…D-017 | Current |
| `13_C87_PAYMENT_RECONCILIATION.md` | C87 explicit payment reconciliation rules + acceptance tests | 21 Nov 2026 | DECISION | C87,C49,C82 | Current |
| `14_LOGIN_SIGNUP_AUTH_DECISION.md` | **D-021 + D-021-A** login/signup auth decision | 01 Dec 2026 | DECISION | D-021,D-021-A | Current (authoritative for auth; PRS amendment pending — RCN-08) |

### 01_PRODUCT/

| File | Purpose | Ver/date | Authority | Related decisions | Status |
| --- | --- | --- | --- | --- | --- |
| `Parent_Section_Requirements.md` | Parent-facing requirements incl. Live Bus Tracking §8 | 22 Nov 2026 | SUPPORT | D-018 | Current (Phase 1 in-scope per D-018) |

### 07_AI_AGENTS/ (agent track)

| File | Purpose | Ver/date | Authority | Related decisions | Status |
| --- | --- | --- | --- | --- | --- |
| `PROJECT_STATUS.md` | Single source of truth for dev state + phase gate | 01 Dec 2026 | **AUTH** | Phase gate | **Partially conflicting** — reports M1–M7 complete while declaring Phase 1 NOT authorized (RCN-12); mis-cites ADR-006 (RCN-11) |
| `Reports/Phase0/00_Phase0_Final_Report.md` | Phase 0 close-out report | 22 Nov 2026 | REPORT | — | Current |
| `Reports/Phase0/01_Master_Knowledge_Audit.md` | Prior knowledge audit (pre-population) | 21 Nov 2026 | REPORT | — | Superseded by this reconciliation (CON-01…08 / MISS-01…07 mostly resolved) |
| `Reports/Phase0/02_PRS_Completeness_Audit.md` | PRS completeness audit | 21 Nov 2026 | REPORT | — | Current |
| `Reports/Phase0/03_Requirements_Traceability_Matrix.md` | Prior RTM | 21 Nov 2026 | REPORT | — | Superseded by `MASTER_REQUIREMENT_INDEX.md` |
| `Reports/Phase0/04_Conflict_and_Missing_Requirements_Report.md` | Prior conflict report (CON-01…08, MISS-01…07) | 21 Nov 2026 | REPORT | — | Superseded by `MASTER_KNOWLEDGE_RECONCILIATION_REPORT.md` |
| `Reports/Phase0/05_Proposed_System_Architecture.md` | Proposed architecture | 21 Nov 2026 | REPORT | — | Current (proposal, not approved) |
| `Reports/Phase0/06_Database_Technology_Comparison.md` | DB comparison → PostgreSQL 106/110 | 21 Nov 2026 | REPORT | D-001 | Current (input to ADR-001) |
| `Reports/Phase0/07_Mobile_Technology_Comparison.md` | Mobile comparison → Flutter 99/110 | 21 Nov 2026 | REPORT | D-002 | Current (input to ADR-002) |
| `Reports/Phase0/08_Module_Dependency_Map.md` | Module dependency map (0 cycles) | 21 Nov 2026 | REPORT | — | Current |
| `Reports/Phase0/09_Development_Roadmap.md` | Roadmap | 21 Nov 2026 | REPORT | — | Current |
| `Reports/Phase0/10_Prioritized_Backlog.md` | Backlog | 22 Nov 2026 | REPORT | — | Current |
| `Reports/Phase0/11_Security_and_Privacy_Plan.md` | Security/privacy plan | 21 Nov 2026 | REPORT | C59,C60,C42 | Current |
| `Reports/Phase0/12_Testing_Strategy.md` | Testing strategy | 21 Nov 2026 | REPORT | — | Current |
| `Reports/Phase0/13_Deployment_Strategy.md` | Deployment strategy | 21 Nov 2026 | REPORT | — | Current |
| `Reports/Phase0/14_Risk_Register.md` | Risk register | 21 Nov 2026 | REPORT | — | Current |
| `Reports/Phase0/15_Decisions_Requiring_Owner_Approval.md` | **D-number owner-decision register** | 01 Dec 2026 | **AUTH** | D-001…D-021 | **Outdated** — no D-021-A row (RCN-09); D-003…D-017 open |
| `Reports/Phase0/16_Agent_Plan.md` | Agent plan | 21 Nov 2026 | REPORT | — | Current |
| `Reports/Phase0/17_Phase0_1_Correction_Report.md` | Phase 0.1 correction (placeholder population) | 21 Nov 2026 | REPORT | — | Current |
| `Reports/Phase1/01_Student_Mobile_App_UI_Prototype_Report.md` | Student app prototype report | 22 Nov 2026 | REPORT | — | Current |
| `Reports/Phase1/02_Teacher_Mobile_App_UI_Prototype_Report.md` | Teacher app prototype report | 22 Nov 2026 | REPORT | — | Current |
| `Reports/Phase1/03_Driver_Mobile_App_UI_Prototype_Report.md` | Driver app prototype report | 22 Nov 2026 | REPORT | D-018 | Current |
| `Reports/Phase1/03_Teacher_UX_Polish_Report.md` | Teacher UX polish | 23 Nov 2026 | REPORT | — | Current |
| `Reports/Phase1/04_Vendor_Field_Executive_Mobile_App_UI_Prototype_Report.md` | Vendor FE prototype report | 22 Nov 2026 | REPORT | C14,C35 | Current |
| `Reports/Phase1/04_All_Roles_UX_Polish_Report.md` | All-roles UX polish | 23 Nov 2026 | REPORT | — | Current |
| `Reports/Phase1/05_Parent_Mobile_App_UI_Prototype_Report.md` | Parent app prototype report | 23 Nov 2026 | REPORT | — | Current |
| `Reports/Phase1/05_Super_Principal_MultiCampus_Decision_Paper.md` | Super Principal decision paper | 23 Nov 2026 | DECISION | D-019 | Current |
| `Reports/Phase1/06_Student_Profile_Display_Audit_All_Roles.md` | Student profile display audit | 29 Nov 2026 | REPORT | C28 | Current |
| `Reports/Phase1/PM-VDP-research-report.md` | VDP research | 30 Nov 2026 | REPORT | — | Current |
| `Reports/Phase1/Public_Portal_Spec_Audit_v1.md` | Public portal spec audit | 27 Nov 2026 | REPORT | C67,C79 | Current |
| `Reports/Phase1/Product_Catalog_Consistency_Audit.md` | Product catalog consistency | 27 Nov 2026 | REPORT | C67 | Current |
| `Reports/Phase1/VDP-spec-v2-delta-audit.md` | VDP spec v2 delta | 30 Nov 2026 | REPORT | — | Current |
| `Reports/Phase1/M1/00_Session_Policy_Decision_Paper.md` | Session policy decision paper (**Proposed** values) | 22 Nov 2026 | DECISION | D-014 | **Conflicting** — 14-day idle proposal vs C62 (RCN-03/04) |
| `Reports/Phase1/M1/01_PostgreSQL_Database_Design_Proposal.md` | M1 DB design proposal | 22 Nov 2026 | REPORT | D-001 | Current (planning) |
| `Reports/Phase1/M1/02_Identity_and_Authentication_Architecture.md` | M1 identity/auth architecture | 22 Nov 2026 | REPORT | D-014,C59–C62 | Current (planning) |
| `Reports/Phase1/M1/03_Tenancy_and_Isolation_Strategy.md` | M1 tenancy strategy | 22 Nov 2026 | REPORT | C59 | **Conflicting** — RLS-first ordering vs C59 (RCN-13) |
| `Reports/Phase1/M1/04_RBAC_and_Permission_Enforcement_Matrix.md` | M1 RBAC matrix | 22 Nov 2026 | REPORT | C90 | **Conflicting** — §9 subset (RCN-15) |
| `Reports/Phase1/M1/05_Audit_Event_Catalogue.md` | M1 audit catalogue | 22 Nov 2026 | REPORT | C59,C60,C87 | Current |
| `Reports/Phase1/M1/06_API_Contracts.md` | M1 API contracts (planning) | 22 Nov 2026 | REPORT | §20 | Current (planning; MR-1/2 gaps noted) |
| `Reports/Phase1/M1/07_Security_and_Negative_Test_Specifications.md` | M1 security/negative tests | 22 Nov 2026 | REPORT | C59,C42 | Current |
| `Reports/Phase1/M1/08_M1_Task_Breakdown_and_Acceptance.md` | M1 task breakdown | 22 Nov 2026 | REPORT | — | Current |
| `Reports/PreM1_Review/01_M1_Architecture_Review.md` | Independent M1 review — MR-1…12, C-1…4 | 22 Nov 2026 | REPORT | — | Current (findings pending) |
| `Reports/PreM1_Review/02_D014_Session_Policy_Review.md` | D-014 session review | 22 Nov 2026 | REPORT | D-014,C62 | Current (corrects 14-day → NONE) |
| `Reports/PreM1_Review/03_C59_Security_Decision_Paper.md` | C59 security decision paper | 22 Nov 2026 | DECISION | C59 | Current (proposed, not approved) |
| `Reports/PreM1_Review/04_C58_Backup_Feasibility_Report.md` | C58 backup feasibility | 22 Nov 2026 | REPORT | C58 | Current (RPO/RTO UNVERIFIED) |
| `Reports/PreM1_Review/05_Prototype_Inventory_and_PRS_Compliance.md` | Prototype inventory + compliance | 22 Nov 2026 | REPORT | — | Current |
| `Reports/PreM1_Review/06_Outstanding_Owner_Decisions.md` | Outstanding owner decisions | 22 Nov 2026 | REPORT | — | Current |
| `Reports/spec-gap-analysis-login-signup.md` | Login/signup spec gap analysis | 27 Nov 2026 | REPORT | D-021 | Current (superseded items per D-021 §6) |
| `Reports/prs-compliance-audit.md` | PRS compliance audit | 27 Nov 2026 | REPORT | — | Current |
| `Reports/prs-sow-feature-coverage-audit.md` | PRS/SOW feature coverage | 29 Nov 2026 | REPORT | — | Current |
| `specs/login_signup_flow_chatgpt.txt` | Raw ChatGPT login/signup export | 27 Nov 2026 | REFERENCE | — | Reference (superseded items) |
| `specs/login_signup_spec_v2.txt` | Draft login/signup spec v2 | 01 Dec 2026 | REFERENCE | D-021 | Reference (D-021 §6 supersedes listed items) |

### docs/, top-level, scratch

| File | Purpose | Authority | Status |
| --- | --- | --- | --- |
| `docs/superpowers/specs/2026-11-27-m1-foundation-design.md`, `2026-11-30-photo-queue-design.md`, `2026-12-01-super-principal-flutter-design.md` | M1 foundation / photo-queue / super-principal flutter design specs | REFERENCE | Current (planning) |
| `docs/superpowers/plans/2026-11-27-m1-foundation.md`, `2026-11-30-photo-queue.md` | Superpowers execution plans | REFERENCE | Current (planning) |
| `spec_v20.txt`, `workflow_spec.txt`, `_wf_extract.txt` | Top-level raw specs / extracts | REFERENCE | Reference |
| `AGENTS.md`, `.hermes.md` | Dev instruction + project context | **AUTH (instruction)** | Current |
| `_explore*.py`, `_idc_css.css`, `_idc_js.js` | Scratch tooling in repo root | REFERENCE | Not knowledge |

### Application code & prototypes (referenced, not canonical knowledge)

- **Prototypes** (`02_DESIGN/Mobile_Design/`): `principal_app_prototype.html`, `teacher_app_prototype.html`, `student_app_prototype.html`, `parent_app_prototype.html`, `staff_app_prototype.html`, `driver_app_prototype.html`, `vendor_fe_app_prototype.html`, `designer_app_prototype.html`, `operator_app_prototype.html`, `owner_app_prototype.html`, `vice_principal_app_prototype.html`, `school_coordinator_app_prototype.html`, `super_principal_app_prototype.html`, `role_hub.html` + idcard_tracking/design/proof/vcard prototypes. Web consoles in `02_DESIGN/Web_Console/` (`admin_console.html`, `staff_console.html`, `staff_operator_console.html`, `index.html`).
- **Backend** (`03_SOURCE_CODE/backend/src/modules/`): 30 modules (auth, audit, cards, clients, commerce, commission, complaints, data, delivery, design, docs-wallet, finance, gateway, notifications, ops, orders, photos, public, queue, reprint, school, settings, staff, student-identity, sync, tasks, transport, …). **Note:** exists on disk but Phase 1 authorization status is under owner confirmation (RCN-12).
- **Migrations** (`04_DATABASE/migrations/`): 0001…0027 (`0027_class_deletion_policy.sql` — no D-ID recorded, RCN-10).

## 3. Duplicates / overlapping

| Overlap | Docs | Note |
| --- | --- | --- |
| Decision registers | `02_APPROVED_DECISIONS.md` (topical v2.0) vs `01_MASTER_PRS.md` §3 (authoritative, finer) vs `15_Decisions_Requiring_Owner_Approval.md` (D-number) | Three registers; PRS §3 and D-register are authoritative, 02 is the coarse summary. RCN-16 (banner missing). |
| Session values | PRS C61/C62, `04_BR-028`, `08_§3.9`, `10_§8.2`, `M1/00 decision paper`, `PreM1/02 review` | Same topic, 6 docs; values agree except the 14-day proposal. RCN-03/04. |
| Auth rules | `14_LOGIN_SIGNUP_AUTH_DECISION.md` vs `specs/login_signup_spec_v2.txt` vs `spec-gap-analysis-login-signup.md` vs `05`/`06` | D-021 supersedes spec v2 items (§6); 05/06 not yet updated. RCN-08. |
| Roles | PRS C23/C88/C89 vs `05` §9/§5.1 vs prototype role apps | 05 missing the new roles. RCN-05/06. |
| Conflict register | `03_CONFLICT_RESOLUTION.md` (empty) vs `Phase0/04` (prior) vs this reconciliation §3 | Prior is superseded; 03 stays placeholder until owner review. |

## 4. Missing documents (nothing exists)

| Missing | Where it should live | Note |
| --- | --- | --- |
| `MASTER_PROJECT_POLICY.md` | — | Does not exist; the governing policy is the owner-attached Master Project Policy (2 Dec 2026), not yet written to a canonical file. |
| `MASTER_PROJECT_STATUS.md` | `07_AI_AGENTS/` | Does not exist; `PROJECT_STATUS.md` is the actual status file. |
| `MASTER_IMPLEMENTATION_TRACKER.md` | — | Does not exist anywhere; policy §15.1 requires one. **Genuine gap.** |
| `MASTER_API_INVENTORY.md`, `MASTER_DATABASE_CHANGELOG.md`, `MASTER_TEST_REPORT.md`, etc. (policy §3.3) | — | None exist; policy §3.3 names them as mandatory. **Genuine gaps** (audit reports only — not created here, pending owner). |
| Class-deletion owner decision ID | D-register | No D-ID for class deletion; only migration 0027. RCN-10. |
| D-021-A register row | D-register + change log | Present only in `14_LOGIN_SIGNUP_AUTH_DECISION.md` §8. RCN-09. |
| Next.js web ADR | ADR register | Not recorded; PROJECT_STATUS mis-cites ADR-006. RCN-11. |

## 5. Verification

Every entry above was read from disk (`D:\EDUMID`) or verified by `find`/`grep`. No file content was invented; dates are filesystem mtimes. This inventory is an **audit artifact** in `07_AI_AGENTS/Reports/Reconciliation/`; the canonical knowledge base is unchanged.
