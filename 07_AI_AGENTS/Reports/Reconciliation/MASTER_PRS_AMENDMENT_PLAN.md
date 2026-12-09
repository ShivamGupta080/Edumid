# EDUMID — MASTER PRS AMENDMENT PLAN

> Knowledge Audit deliverable · 02 Dec 2026 · **AUDIT ONLY — no canonical file modified.**
> For every approved decision not yet fully incorporated into the Master PRS. Each amendment is **proposed for owner review** — the PRS is NOT edited here. All amendments are **additive**: original decision history is preserved, older decisions are never removed.

## How amendments are applied (governance rule)

1. An approved decision changes the PRS **only** through PRS §26 change control — never by silently rewriting a C-row.
2. A row that a decision amends keeps its original text and gains an "**Amended by <D-ID> (owner, <date>)**" note naming the new state.
3. Every amendment gets a change-log row + Version bump, an ADR where architecture changes, and a backward-compat note.
4. Self-referential counts (decision counts in the PRS header/intro) are reconciled when rows are added.

---

## A. Pending PRS amendments (owner-approved, §26 change control still due)

### AM-01 — D-018: bus tracking + live GPS moved to Phase 1

| Field | Value |
| --- | --- |
| Decision | D-018 (owner, 22 Nov 2026) — "YES YE PHASE 1 ME AAYEGA" |
| Existing PRS section | §7.1 Release scope (C75, line 355); §3.11 C75 row; §7.2 build order |
| Required amendment | Move "Bus tracking and live GPS" out of the §7.1 Phase 2 list into the **Phase 1** in-scope list; add a note "**Moved to Phase 1 by D-018 (22 Nov 2026)**"; add bus-tracking/live-GPS to the §7.2 Step 6 (mobile) scope |
| Related business rules | BR-099 (task notifications); no new BR strictly required — transport/attendance BRs unchanged |
| Related workflows | §19.11 (delivery) unaffected; new transport/GPS flow (see `01_PRODUCT/Parent_Section_Requirements.md` §8) |
| Related acceptance tests | §8.2 — add a Live Bus Tracking scenario (position/ETA, parent notification, no cross-tenant access) |
| Related supporting docs | `01_PRODUCT/Parent_Section_Requirements.md` §8 (already Phase 1 in-scope); `04_DATABASE/migrations/0026_transport_gps.sql`; `Reports/Phase1/03_Driver_Mobile_App_UI_Prototype_Report.md` |
| Required change-log entry | v0.3 already records D-018 — **no new row needed**; confirm PRS row cites it |
| Backward-compat impact | A Phase 2 item moves earlier — **no removal, no feature cancellation**; SOW amendment (C74) remains a separate **contract step** (both parties) — flagged, not resolved |

### AM-02 — D-019: "Super Principal" multi-campus role + `_N` school-code scheme

| Field | Value |
| --- | --- |
| Decision | D-019 (owner, 23 Nov 2026) — Option A (ADR-004) |
| Existing PRS section | §3.1 C22 (line 153) + C23 (line 154); §15.1–15.3; §13 school-code |
| Required amendment | (1) **Amend C22** to permit a parent organisation + cross-campus access **for this role only**; (2) **Amend C23** to add **Super Principal** to the school-side role list, above Principal; (3) §15.1–15.3 scope/API: Super Principal signs in with the base unsuffixed code (`CODE`), campus Principals with `CODE_1…_N`; token carries a **campus set**; cross-campus endpoints under §15.3 |
| Related business rules | BR-024 (school code normalisation) — extend with `_N` suffix scheme; BR-* tenancy rules unchanged for normal Principals |
| Related workflows | §19.2 school sign-up (code scheme); audited handover §19.2 |
| Related acceptance tests | §8.2 Tenancy — add "Super Principal reaches only its campuses; a `CODE_1` Principal sees only `CODE_1`"; negative cross-campus test |
| Related supporting docs | `Reports/Phase1/05_Super_Principal_MultiCampus_Decision_Paper.md`; `02_DESIGN/Mobile_Design/super_principal_app_prototype.html`; **C28 cross-campus student-data privacy review required before production build** |
| Required change-log entry | v0.4 already records D-019 — confirm PRS row cites it |
| Backward-compat impact | Normal Principal campus isolation **unchanged**; cross-campus access is Super-Principal-only; **C28 privacy review is a gate before build** |

### AM-03 — D-020: Vice Principal (C88) + School Coordinator (C89)

| Field | Value |
| --- | --- |
| Decision | D-020 (owner, 26 Nov 2026) — ADR-005 |
| Existing PRS section | §3.1 C23 (line 154, already amended), C88 (156), C89 (157), C28 (155) |
| Required amendment | **Already incorporated** in the PRS (change log v0.5). Remaining work is **not a PRS edit**: update `05_USER_ROLES_PERMISSIONS.md` §9/§5.1 to add VP + Coordinator rows (permission boundaries per C88/C89), add role UIs (prototypes exist: `vice_principal_app_prototype.html`, `school_coordinator_app_prototype.html`), and add §8.2 acceptance scenarios (delegated proof approval, no permanent delete, no Principal authority) |
| Related business rules | C28 visibility extension (already in PRS) |
| Related workflows | §19.2 handover; §19.7 proof approval (delegation to VP) |
| Related acceptance tests | §8.2 — delegated proof approval by VP; VP cannot permanently delete / suspend Principal / exceed Principal |
| Related supporting docs | ADR-005; `05_USER_ROLES_PERMISSIONS.md` (update); role UI prototypes |
| Required change-log entry | v0.5 already records D-020 — **no new row needed** |
| Backward-compat impact | Campus-scoped, Principal-subordinate; neither exceeds Principal/vendor/platform permissions |

### AM-04 — D-021 + D-021-A: login & signup auth

| Field | Value |
| --- | --- |
| Decision | D-021 (owner, 01 Dec 2026) + **D-021-A** (owner, 01 Dec 2026) — ADR-006 |
| Existing PRS section | §13.5 (session/auth); §14 login/signup; §3.9 C59–C62 |
| Required amendment | Add a **new rule row (proposed C91)** or a §13.5/§14 amendment capturing: per-role-group login identifiers + default password (Student = mobile+School Code+Admission Number/DOB; Parent = mobile+School Code/own mobile; Teacher/Staff/VP = mobile+School Code/DOB; Principal/Super Principal/Owner/Manager = mobile+School Code/issued credential; Vendor Field Staff = Vendor Code+mobile; Driver = mobile+School Code; Operator/Designer/Accountant = mobile+Vendor/Admin/Super Admin Code; Super Admin/Admin = User ID/Email/Mobile+Password+**OTP**), forgot-password (all roles: OTP only when every entered credential is valid, else specific error naming the wrong credential), provisioning (no open school signup — Principal link/QR; management roles via vendor/admin chain or public-portal signup under Main Vendor → email+SMS after approval) |
| Related business rules | BR-020…BR-031 (registration/auth) — update to D-021/D-021-A; BR-027 (Super Admin OTP each sign-in) + C60 MFA |
| Related workflows | §19.1 vendor sign-up, §19.2 school sign-up — update provisioning/forgot-password; add login-by-role flow |
| Related acceptance tests | §8.2 Sign-up/Sessions — per-role login identifier matrix; forgot-password OTP-only-if-valid; no open school signup; Super Admin Password+OTP |
| Related supporting docs | `14_LOGIN_SIGNUP_AUTH_DECISION.md` (authoritative; D-021 §2–5, D-021-A §8); `05`, `06` (update); `specs/login_signup_spec_v2.txt` (superseded items per D-021 §6 — reference only); `Reports/spec-gap-analysis-login-signup.md` |
| Required change-log entry | v0.7 records D-021 — **add a D-021-A row** (missing, RCN-09) |
| Backward-compat impact | Supersedes spec v2 §2.2/§4.3/§8.1/§10.1/§10.2 for the named roles; security flags §5 (DOB/mobile guessable → forced change on first login; forgot-password enumeration → rate-limit+audit) are **build guards**, not rule changes |

### AM-05 — D-001 / D-002: PostgreSQL + Flutter approved

| Field | Value |
| --- | --- |
| Decision | D-001 (owner, 21 Nov 2026) PostgreSQL = ADR-001; D-002 (owner, 21 Nov 2026) Flutter = ADR-002 |
| Existing PRS section | §2.4 technology table (lines 119–120); §4 supersession rows (373–374); §6 open-items rows (475–476); §3.4 C4/C5 |
| Required amendment | Update §2.4 status column: Database = "**PostgreSQL (ADR-001, owner-approved 21 Nov 2026)**", Mobile = "**Flutter (ADR-002, owner-approved 21 Nov 2026)**"; §4 rows: replace "Open; developer comparison required (C4/C5)" with the approved choice; §6 rows: mark C4/C5 gates **closed**; §3.4 C4/C5 "Developer's choice" → restate the approved decision with an "Amended by D-001/D-002" note |
| Related business rules | None (technology, not business rule) |
| Related workflows | None |
| Related acceptance tests | None specific; §8.2 unchanged |
| Related supporting docs | `Reports/Phase0/06_Database_Technology_Comparison.md`, `07_Mobile_Technology_Comparison.md` (comparisons); ADR-001/002 (07_TECHNICAL_DECISIONS.md) |
| Required change-log entry | v0.2 records approvals; confirm PRS rows cite D-001/D-002 |
| Backward-compat impact | **Technology approval ≠ Phase 1 authorization.** PostgreSQL/Flutter approved for the data-tier/mobile layer only; the separate Phase 1 gate stands. |

### AM-06 — C90: access control (RBAC/ABAC/custom roles)

| Field | Value |
| --- | --- |
| Decision | C90 (owner, 27 Nov 2026) — change log v0.6 |
| Existing PRS section | §3.1 C90 (line 158) — **already in the PRS** |
| Required amendment | **Already incorporated.** Remaining work is **not a PRS edit**: update `05_USER_ROLES_PERMISSIONS.md` with the RBAC/ABAC/custom-role model (effective access = role grant ∩ attribute conditions; condition narrows never widens; custom role never exceeds creator — BR-012; four core platform roles fixed), and the §14.15 platform role builder; add §8.2 access-control scenarios |
| Related business rules | BR-012; C28 (visibility), C59 (audit-all), C61 (session cap), C6 (soft-delete excluded from custom roles) |
| Related workflows | §19.x permission-dependent flows |
| Related acceptance tests | §8.2 — custom role cannot exceed creator; attribute condition narrows a grant; per-user exception audited |
| Related supporting docs | `05_USER_ROLES_PERMISSIONS.md` (update); `Reports/Phase1/M1/04_RBAC_and_Permission_Enforcement_Matrix.md` |
| Required change-log entry | v0.6 already records C90 |
| Backward-compat impact | None — access model is additive |

## B. Open decisions that become PRS amendments only after owner confirmation

| Decision | PRS section | If confirmed → amendment | Status |
| --- | --- | --- | --- |
| D-015 | §14.5 | Sample-proof count (9 vs 10) — restate the confirmed number | UNDER_REVIEW (minor) |
| D-016 | §16 | Guest-order recovery enable/disable | UNDER_REVIEW |
| D-017 | §15.4 | Public fields on QR verification page + parent phone in vCard (privacy review) | UNDER_REVIEW |
| D-003/D-004/D-009 | §6 | AI retry/quality, backup feasibility, performance profile — developer proposal → owner | OPEN (developer→owner) |
| D-005/006/007/011 | §6 | GST, subsidiary, retention, print spec — professional validation | BLOCKED (CA/legal/contract) |
| D-008 | C19/C32/C74 | Printing/logistics SOW addendum — both parties | BLOCKED (contract) |
| D-010 | §6 | Super Admin config numbers | OPEN (config) |

## C. Knowledge-doc updates that accompany the amendments (not PRS edits)

| Doc | Update | Reason |
| --- | --- | --- |
| `05_USER_ROLES_PERMISSIONS.md` | Add Super Principal, VP, Coordinator rows (§9/§5.1) + RBAC/ABAC/custom-role model + D-021 login roles | RCN-05/06/07/08 |
| `06_WORKFLOWS.md` | §19.1/19.2 provisioning/forgot-password per D-021; add login-by-role flow | RCN-08 |
| `09_DESIGN_STANDARDS.md` | §15.1 "not yet chosen (C5)" → Flutter approved (D-002) | RCN-02 |
| `02_APPROVED_DECISIONS.md` | Add precedence banner: "PRS §3 is authoritative; v2.0 summary — on difference PRS wins" | RCN-16 |
| `11_CHANGE_LOG.md` | Add D-021-A row (v0.8) | RCN-09 |
| `15_Decisions_Requiring_Owner_Approval.md` | Add D-021-A row to the approval list + summary-by-gate | RCN-09 |
| `07_TECHNICAL_DECISIONS.md` | Record Next.js web as a new ADR (next number); fix PROJECT_STATUS mis-cite | RCN-11 |
| `03_CONFLICT_RESOLUTION.md` | Populate from the reconciliation report §3 after owner review | RCN-19 |
| `01_MASTER_PRS.md` §2.4/§4/§6/§3.4 | AM-05 wording refresh (D-001/D-002) | RCN-01/02 |
| `01_MASTER_PRS.md` §7.1/§7.2/§3.11 | AM-01 (D-018 bus tracking Phase 1) | RCN-17 |
| `01_MASTER_PRS.md` §3.1 C22/C23 + §15 | AM-02 (D-019 Super Principal) | RCN-05 |
| `01_MASTER_PRS.md` §13.5/§14 | AM-04 (D-021/D-021-A auth, proposed C91) | RCN-08 |

## D. Verification

Each amendment above is derived from an **owner-approved decision** (D-ID + date cited). No requirement is invented; no older decision is removed; the PRS is not edited by this plan. Application of these amendments is **pending owner review** of this reconciliation.
