# EdumID — Role × Action Permission Gap Audit (BACKEND)

**Purpose:** Phase A baseline discovery + permission-gap audit of the EdumID backend RBAC. Read-only — NO code, migration, DB or branch change was made.
**Scope:** backend only (`03_SOURCE_CODE/backend`, branch `main`, HEAD ~391a2f1).
**Date:** 2026-12-08 (IST)
**Author:** RBAC audit subagent (Hermes, backend Phase A)
**Reference:** `D:\EDUMID\05_USER_ROLES_PERMISSIONS.md` (18-role master matrix) · execution prompt `07_AI_AGENTS\HERMES_RBAC_AUDIT_AND_REPAIR_PROMPT.md`
**Audit mode:** evidence from code inspection (guards, decorators, services, migration seeds). No tests executed (read-only; testing is Phase D).
**Evidence pattern (uniform):** `controller route + @RequireScope(...) + @RequirePermission(...) + @Abac(...)` and the service-level role/claim gate that actually enforces the action.

---

## 1. Backend role inventory

### 1.1 Roles SEEDED in the DB (`roles` table)

| # | Role key | name | Seeded in | Maps to matrix role |
|---|---|---|---|---|
| 1 | `super_admin` | Super Admin | 0001:184 | **Primary Owner AND Super Admin** (single platform role; no distinct `owner` key) |
| 2 | `main_vendor` | Main Vendor | 0001:185 | Main Vendor |
| 3 | `vendor_admin` | Vendor Admin | 0001:186 | **Sub Vendor** (codebase convention: `roles.key='vendor_admin'` = Sub Vendor — `approvals.service.ts:14`) |
| 4 | `school_admin` | School Admin | 0001:188 | **Principal** (codebase convention: `school_admin` = campus Principal) |
| 5 | `teacher` | Teacher | 0001:189 | Teacher |
| 6 | `student` | Student | 0001:190 | Student |
| 7 | `production_manager` | Production Manager | 0001:191 | Production Manager |
| 8 | `staff` | Staff | 0001:192 | School Staff |
| 9 | `parent` | Parent | 0001:193 | Parent |
| 10 | `driver` | Driver | 0001:194 | Driver |
| 11 | `admin` | Admin (web internal staff) | 0012:9 | Super Admin sub-role (C1/C23) |
| 12 | `super_principal` | Super Principal | 0012:10 | *(not in the 18-role matrix — ADR-004 multi-campus oversight)* |
| 13 | `vice_principal` | Vice Principal | 0012:11 | *(not in the 18-role matrix — C88 campus deputy)* |
| 14 | `school_coordinator` | School Coordinator | 0012:12 | School Coordinator |
| 15 | `designer` | Designer / Pre-Press | 0032:24 | **Designer AND Pre-Press** (one role, C15) |
| 16 | `school_accountant` | School Accountant | 0030:21 | **Accountant** (school-side billing; C15/D-ACCOUNTANT-MOBILE) |

### 1.2 Roles REFERENCED in code but NOT seeded (no `roles` row)

| Role key | Referenced in | Consequence |
|---|---|---|
| `operator` | `ops.service.ts:390` (job list), `ops.service.spec.ts` | **Machine Operator** — role-string check only; no `roles` row → any route with a `@RequirePermission` would throw `NO_ROLE`; ops routes carry no key so they pass on the string. |
| `accountant` | `docs-wallet.service.ts:97,119` (C70 vendor refund processor) | Vendor-side **Accountant** (refund processing only); no `roles` row. |
| `billing_clerk` | `docs-wallet.service.ts:97,119` | Referenced; no `roles` row. |
| `field_executive` | `vendor.service.spec.ts:29` only | **Field Exec / Data Collector** — NO backend role at all; data-collection surface is vendor-scoped. |
| `sub_vendor` | `reprint.service.ts:100` (APPROVER_ROLES) | `sub_vendor` is a **vendor `kind`** (0001:13), not a `roles` key. |
| `photographer` | *(not referenced)* | **Photographer** — NO backend role; photos module is vendor-scoped. |

### 1.3 Role model observations

- **No separate `owner` / `primary_owner` role.** The matrix's Primary Owner and Super Admin both resolve to `super_admin` (the sole `platform`-scope role; `scope.guard.ts:31` `isPlatform = role==='super_admin'`). Owner authority is not separable from Super Admin today.
- **4 extra backend roles** (`admin`, `super_principal`, `vice_principal`) are not in the 18-role matrix — they are approved owner additions (C1/C23, ADR-004, C88/C89), so they are additive, not conflicts.
- **Field Exec / Photographer / Machine Operator / Accountant (school-side invoice work)** are the weakest: 2 have no role at all, 1 is code-only, 1 is mobile-only with no finance routes.

---

## 2. Authorization mechanism inventory (backend)

### 2.1 Global guard chain (defense in depth) — `guards.module.ts:29-31`
`AuthGuard` → `PermissionsGuard` → `ScopeGuard` → `AbacGuard`, composed globally via `APP_GUARD`.

| Guard | Answers | Mechanism |
|---|---|---|
| `AuthGuard` (`common/guards/auth.guard.ts`) | "who is this?" | Verifies Bearer JWT; attaches `req.user = {sub, role, vendor, client}` from the VERIFIED token (never headers/body); rejects `scope=restricted`/`status=pending` (MR-3). |
| `PermissionsGuard` (`common/guards/permissions.guard.ts`) | "does this ROLE hold this permission key?" | Reads `@RequirePermission(key)`; resolves the role from the `roles` table (never client-supplied); `super_admin` bypasses; else checks `role_permissions` join. **No key declared → auth-only.** |
| `ScopeGuard` (`common/guards/scope.guard.ts`) | "is this tenant the caller's own?" | Reads `@RequireScope('vendor'\|'client'\|'platform')`; sets RLS GUCs (`app.vendor_id/app.client_id/app.is_platform`) on a dedicated `req.dbClient` (second-line RLS); a caller with no matching tenant claim → 403 (`No tenant scope`), empty-not-leak. |
| `AbacGuard` (`common/abac/abac.guard.ts`) | "given ATTRIBUTES, may they act on this target?" | Reads `@Abac({campus, delegated})`; `campus` → `AbacService.canAccessCampus` (user_campuses); `delegated` → `AbacService.hasDelegation` (active, unexpired, delegator still holds the key). Native holders of delegated authorities: `{super_admin, admin, school_admin, super_principal}`. |

### 2.2 Scope decorator counts (per controller route — verified, matches the task brief)
- `@RequireScope('client')` — **111** routes
- `@RequireScope('vendor')` — **53** routes
- `@RequireScope('platform')` — **2** routes
- No scope (service-level isolation, C51 precedent) — **118** routes

### 2.3 Permission keys actually enforced via `@RequirePermission` (route-level)
`report.view_scoped` (3), `settings.view` (2), `settings.manage` (1), `vendor_application.list/approve/reject/assign_final_role` (6), `dispatch.mark_ready` (1), `dispatch.record_courier` (2), `proof.approve` (2), `distribution.confirm` (1), `design.create/revision.publish/list/instance.create/instance.map/instance.proof.generate/proof.lock/batch.create/batch.release/batch.list/change.raise/change.decide/change.list/job.enqueue` (15), `reprint.school_approve` (1), `transport.driver.view_own` (1). **250 of 284 routes carry NO permission key** — they are scope/auth-only.

### 2.4 ABAC usage
`campus:true` on `GET clients/:clientId/templates`, `POST templates/:templateId/versions/:version/approve`, `POST proofs/:proofId/review` (templates.controller). `delegated:'proof.approve'` on `POST school/proofs/bulk-sign-off`, `POST school/delegations` (school-proof.controller). `attendance.override` delegation enforced inside `attendance.service.canOverride`.

### 2.5 Service-level role gates (the real per-action authorization, where no route decorator exists)
| Service | Gate | Roles |
|---|---|---|
| `ops.service.ts` | `isProductionManager` / `role==='operator'` / `operator_id===sub` | production_manager, operator |
| `attendance.service.ts` | `SCHOOL_WIDE_ROLES` + `resolveMarkableClasses` (user_classes) | school_admin, super_principal, vice_principal, admin (school-wide); teacher (assigned classes) |
| `corrections.service.ts` | `SIGN_OFF_ROLES`, `RAISER_ROLES`, teacher class-scope | school_admin/vice_principal/super_principal/school_coordinator (sign-off); teacher (approve); student/parent/teacher (raise) |
| `reprint.service.ts` | `APPROVER_ROLES`, `isVendor`, `isClient`, scopePredicate | super_admin, main_vendor, vendor_admin, sub_vendor, production_manager (resolve/bill/release); client (school-approve) |
| `docs-wallet.service.ts` | `DOC_ISSUER_ROLES`, `REFUND_APPROVER_ROLES`, `REFUND_PROCESSOR_ROLES` | super_admin, main_vendor, vendor_admin, sub_vendor (issue); accountant, billing_clerk, super_admin, main_vendor (process refund) |
| `settlement.service.ts` | `assertVendor` | main_vendor, sub_vendor, super_admin |
| `approvals.service.ts` | `FINAL_ROLES` / `isSuper` / linked vendor | super_admin, main_vendor, vendor_admin |
| `finance.service.ts` | `user.vendor` + `assertClient` | main_vendor, vendor_admin (invoice/payment) |
| `transport.service.ts` | `roleHolds('transport.fix.report')`, `role==='driver'`, own-driver row | driver, school_admin |
| `design.service.ts` | `isPlatform` | super_admin |

---

## 3. Role × Action permission-gap table (backend)

Legend: CAN = current backend capability; REQ = matrix requirement. Severity H=High (blocks an operational duty or is a security over-grant), M=Medium, L=Low.
Status: `approved-to-repair` (matrix requires, no conflicting PRS) · `unresolved-conflict` (matrix conflicts with an approved PRS/owner decision) · `already-correct`.

### 3.1 Vendor — client/project create/edit (flagged)

| Role | Action | CAN | REQ | Gap | Evidence | Sev | Proposed repair | Status |
|---|---|---|---|---|---|---|---|---|
| Main Vendor | client.create / client.edit | **NO** | FULL (own clients) | No endpoint exists | `clients.controller.ts:13-16` (GET only); `vendor.controller.ts` (GET only); only `INSERT INTO clients` in `auth.service.ts:212` (signup) & `public.service.ts:119` (checkout) | H | Add vendor-scoped `POST /clients` + `PATCH /clients/:id` (owner_vendor_id asserted server-side) | approved-to-repair |
| Main Vendor | project.create / project.edit | **NO** | FULL (own projects) | No endpoint exists | no `INSERT INTO projects` in any vendor service (only `school-data.service.ts:592` createClass & `public.service.ts:129` checkout) | H | Add vendor-scoped `POST /projects` + `PATCH /projects/:id` | approved-to-repair |
| Sub Vendor (vendor_admin) | client.create / project.create | **NO** | OWN | Same missing endpoints | same as above | H | Same repair, sub-vendor scoped to own clients | approved-to-repair |

### 3.2 Principal / Teacher — student create/edit + attendance (flagged)

| Role | Action | CAN | REQ | Gap | Evidence | Sev | Proposed repair | Status |
|---|---|---|---|---|---|---|---|---|
| Principal (school_admin) | student.create / edit | YES | FULL (own school) | — | `POST/PATCH /school/students` scope=client, no key (`school-data.controller.ts:89-101`); service only checks `resolveClient` | — | none | already-correct |
| Principal | attendance.mark / correct / save | YES | FULL (own school) | — | `POST /attendance/bulk` (upsert = mark+correct) school-wide via `SCHOOL_WIDE_ROLES` (`attendance.service.ts:19,75-93`) | — | none | already-correct |
| Teacher | student.create / edit | YES (not class-scoped) | within assigned classes | **Over-broad**: `/school/students` has NO class check — a teacher can edit ANY school student, not only assigned classes | `school-data.service.ts:219-274` (no `user_classes` filter) | M | Gate PATCH `/school/students/:id` for `teacher` role to `user_classes` class scope | approved-to-repair |
| Teacher | attendance.mark / correct | YES | assigned classes | — | `resolveMarkableClasses` = user_classes for non-school-wide roles; unassigned → 403 (`attendance.service.ts:85-93,225-231`) | — | none | already-correct |
| **ANY client role** | student.create / edit | YES | ONLY school staff | **Over-grant (security)**: Student/Parent/Staff/Driver/Coordinator can create/edit students | `school-data.controller.ts:89-101` scope=client, NO role gate; `school-data.service.ts:174-274` only `resolveClient` | H | Gate `/school/students` writes to school-authority roles (school_admin/teacher/coordinator/super_principal/vice_principal) + class scope for teacher | approved-to-repair |
| Principal / Teacher | student.soft_delete | **NO** | Principal own-school; Teacher assigned-class | Route is vendor-scoped — school-side cannot reach it; no school-side student delete endpoint | `data/students.controller.ts:34-38` `@RequireScope('vendor')`; `school-data.controller.ts` has no student DELETE | M | Add client-scoped `DELETE /school/students/:id` gated by `student.soft_delete` + class/school scope | approved-to-repair |

### 3.3 Production Manager / Machine Operator (flagged)

| Role | Action | CAN | REQ | Gap | Evidence | Sev | Proposed repair | Status |
|---|---|---|---|---|---|---|---|---|
| Production Manager | queue / assign / dispatch | YES | FULL | — (assign/queue/ready via `isProductionManager`; dispatch via vendor scope) | `ops.service.ts:71-73,314-329,441-474` | — | none | already-correct |
| Production Manager | dispatch authority | YES but **any vendor user** can dispatch | PM/assigned dispatch role | **Over-grant**: `POST /ops/orders/:id/dispatch` has NO role check (vendor scope + readiness only) | `ops.service.ts:485-518` (no `isProductionManager` on dispatch) | M | Require production_manager (or assigned dispatch role) on `/ops/orders/:id/dispatch` | approved-to-repair |
| Machine Operator (operator) | job view (GET /ops/jobs) | YES | assigned jobs | — (read exists, commit 6008697) | `ops.service.ts:389-431` (role==='operator', own vendor scope) | — | none | already-correct |
| Machine Operator | job start / progress / complete | YES | assigned jobs | — (start/complete via `recordStageProgress`) | `ops.service.ts:340-365` (`operator_id===sub`) | — | none | already-correct |
| Machine Operator | role registered | **NO** | assigned jobs | `operator` role is code-only — NOT seeded in `roles` (any permission-key route → `NO_ROLE`) | `ops.service.ts:390`; no `('operator',...)` in any migration seed | M | Seed `operator` role + grant `production.*` keys | approved-to-repair |

### 3.4 Accountant — invoice/payment (flagged)

| Role | Action | CAN | REQ | Gap | Evidence | Sev | Proposed repair | Status |
|---|---|---|---|---|---|---|---|---|
| Accountant (school_accountant) | invoice.create / view / payment.record | **NO** | FULL (assigned financial/vendor scope) | Finance routes are vendor-scoped (`issueInvoice` requires `user.vendor`); school-side accountant has no reachable invoice/payment route | `finance.service.ts:38,57-58` (`if(!user?.vendor)`); `/client/invoices` & `/clients/:clientId/invoices` scope=vendor | H | Add client-scoped invoice/payment routes for school-side finance (accountant) | **unresolved-conflict** (C15 Accountant web-only / D-ACCOUNTANT-MOBILE 2026-12-03 — device vs role permission is owner-defined; see §4.1) |
| Accountant (vendor `accountant`, C70) | refund.process | YES | assigned financial scope | — | `docs-wallet.service.ts:97,527` (REFUND_PROCESSOR_ROLES) | — | none | already-correct (refund-only; role not seeded — see §1.2) |

### 3.5 Driver — trip start/end/mark (flagged)

| Role | Action | CAN | REQ | Gap | Evidence | Sev | Proposed repair | Status |
|---|---|---|---|---|---|---|---|---|
| Driver | GPS fix report | YES | own trip | — | `transport.service.ts:126-141` (`role==='driver'` + `transport.fix.report` + own row) | — | none | already-correct (backend-only; live GPS excluded) |
| Driver | trip.start / end / mark pickup-drop / trip status | **NO** | assigned trips | **No trip endpoint exists** — only locations/drivers/driver/me | `transport.service.ts` (no trip lifecycle); `driver.controller.ts` (incidents, recognition-cards only) | H | Add driver trip start/end/mark endpoints (own trip, audit) | **unresolved-conflict** (B3/C75 GPS privacy unapproved — `transport.service.ts:46-47` explicitly excludes the driver app + live GPS; see §4.2) |

### 3.6 Designer / Pre-Press (flagged)

| Role | Action | CAN | REQ | Gap | Evidence | Sev | Proposed repair | Status |
|---|---|---|---|---|---|---|---|---|
| Designer | design.create / edit / revision.publish | YES | assigned design projects | — | `designer` granted `design.create/revision.publish/batch.*/change.*/job.enqueue` (0032:29-44, 0033:20-28) | — | none | already-correct |
| Designer / Pre-Press | design.batch.list / change.list (reads) | YES | assigned projects | — | 0033 grants the two READ keys | — | none | already-correct |
| Pre-Press | design.instance.map / instance.proof.generate (verify mapping/data placement) | **NO** (vendor-side `designer` not granted client-scope keys) | verify mapping | instance-mapping/proof-generate keys are client-scope, granted only to school roles + production_manager | 0032:11-18 (vendor-side scope, client-scope keys intentionally NOT granted); 0029:39-40 | M | Owner ruling needed on whether Pre-Press verifies vendor-side (batch/change) or school-side (instance); documented design decision keeps instance cycle school-side | **unresolved-conflict** (0032 scope decision vs matrix §4.12 "verify mapping" — see §4.3) |

### 3.7 Student / Parent — correction / photo / reprint (flagged)

| Role | Action | CAN | REQ | Gap | Evidence | Sev | Proposed repair | Status |
|---|---|---|---|---|---|---|---|---|
| Student / Parent | correction.raise | YES | submit correction request | — | `corrections.service.ts:105-154` (`isClient` or super_admin) | — | none | already-correct |
| Student / Parent | reprint.request.create | YES | submit reprint request | — | `reprint.service.ts:424-466` (`isClient`/`isVendor`) | — | none | already-correct |
| Student / Parent | photo.upload / update | **NO** | own profile (where permitted) | Photos are vendor-scoped; no self-service own-photo upload | `photos.controller.ts` (`clients/:clientId/photos` scope=vendor); no student/parent photo route | M | Add own-student self-service photo upload (own client + own student scoped) | approved-to-repair |
| Student / Parent | attendance / fees / timetable / exams | **YES** (endpoints exist) | **EXCLUDED** (Student app scope) | Endpoints exposed for client roles despite matrix exclusion | `student.controller.ts` (`timetable`,`events`,`school-extras`); `parent.controller.ts` (`attendance`,`fees`) all scope=client | M | App-level exclusion per matrix; backend exposure is scope=client | **unresolved-conflict** (matrix §4.17 exclusion vs backend exposure — see §4.4) |
| Parent | child data view | YES | linked child only | **Over-broad**: parent routes scope=client, no per-child ownership filter visible | `parent.controller.ts` (transport/proofs/attendance/fees scope=client); `parent.service` resolves via `user.client` | M | Confirm `parent` scopes queries to linked child(ren) (parent→ward link), not whole school | approved-to-repair |

### 3.8 Cross-cutting over-grants / missing actions

| Role | Action | CAN | REQ | Gap | Evidence | Sev | Proposed repair | Status |
|---|---|---|---|---|---|---|---|---|
| **ANY client role** (Student/Parent/Staff/Driver) | school roster / reports / teachers / staff / proofs read | YES | authorized only | **Over-grant (privacy)**: `/school/students`, `/school/reports`, `/school/teachers`, `/school/staff`, `/school/proofs` are scope=client with NO permission key → Student/Parent can read the full school roster | `school-data.controller.ts:74-78,104-137,192-197` (scope=client, no `@RequirePermission`) | H | Add per-role permission keys (`student.view`, `report.view_scoped`, …) to school-read routes | approved-to-repair |
| Any client role | profile via `/school/profile` | NO for non-Principal | own profile | `report.view_scoped` is Principal-only → Teacher/Staff/Coordinator 403 on `/school/profile` (they have `/teacher/profile`, `/staff/me` fallbacks) | `school-data.controller.ts:65-68` (`@RequirePermission('report.view_scoped')`); 0032 grants only to school_admin | L | Scope `report.view_scoped` export only; `/school/profile` should be own-profile auth-only | approved-to-repair |
| Field Exec / Data Collector | student create / edit / status | **NO** (no role) | assigned collection | No `field_executive` role seeded; collection surface is vendor-scoped | §1.2; `data/students.controller.ts` vendor-scoped; no field_executive grant anywhere | H | Seed `field_executive` role + grant collection keys; add task-scoped collection routes | approved-to-repair |
| Photographer | photo capture / upload / replace / status | **NO** (no role) | assigned photo tasks | No `photographer` role seeded; photos module vendor-scoped | §1.2; `photos.controller.ts` vendor-scoped | H | Seed `photographer` role + grant photo keys; add assigned-task photo routes | approved-to-repair |
| Primary Owner vs Super Admin | owner-only governance | owner authority not separable | Owner-controlled | Single `super_admin` platform role serves both matrix roles; no owner-only guard | `scope.guard.ts:31` (`isPlatform` = super_admin only); no `owner` role | L | Document `super_admin` as owner-equivalent OR add a distinct owner role (architecture decision) | approved-to-repair |
| School Coordinator | proof/attendance/coordination | YES | assigned school | — | `school_coordinator` granted `coordination.view/student.view/student.edit/settings.view` (0012:46-47); sign-off via `SIGN_OFF_ROLES` | — | none | already-correct |

---

## 4. Unresolved conflicts (matrix vs approved PRS / owner decision) — do NOT repair without an owner ruling

### 4.1 Accountant device/platform policy — C15 + D-ACCOUNTANT-MOBILE (owner 3 Dec 2026)
Matrix §4.15: "Device/platform access policy is separate from role permissions." Migration 0030 (D-ACCOUNTANT-MOBILE) makes `school_accountant` a **mobile-app** school-side role served by client-scope routes with NO permission keys; the C15 owner note says Accountant is web-only. The matrix requires invoice/payment/ledger/report actions; the backend has no school-side finance write routes (all vendor-scoped). **Conflict: C15 web-only vs D-ACCOUNTANT-MOBILE vs matrix invoice/payment requirement.** Recorded, not repaired.

### 4.2 Driver GPS privacy gate — B3 / C75
`transport.service.ts:46-47`: "the driver MOBILE app and LIVE GPS activation (B3/C75 privacy unapproved) — backend-only build; the map/fix-poll stays honest-blocked." Matrix §4.16 requires trip start/end + GPS sharing "subject to approved privacy, consent, and device controls." **Conflict: live GPS/trip telemetry is privacy-gated (B3/C75 unapproved) while the matrix lists it.** Recorded, not repaired.

### 4.3 Pre-Press verification scope — migration 0032 scope decision
0032:11-18 keeps the design instance/mapping/proof-lock cycle school-side and grants the vendor-side `designer` only vendor-scope keys. Matrix §4.12 says Pre-Press "verify variable-field mapping and data placement." **Conflict: 0032 design decision (vendor-side designer, school-side instance cycle) vs matrix Pre-Press instance verification.** Recorded, not repaired.

### 4.4 Student app scope exclusion — matrix §4.17
Matrix §4.17: "The Student ID app scope excludes attendance, fees, timetable, homework, and exams unless separately approved." Backend exposes `student/timetable`, `student/events`, `student/school-extras`, `parent/attendance`, `parent/fees` as scope=client routes. **Conflict: matrix exclusion vs backend endpoint exposure.** Recorded, not repaired.

### 4.5 Proof-lock — C16
`design.proof.lock` is granted to `school_admin/super_principal/vice_principal` **and `production_manager`** (0029:37-40). Matrix §5 "Proof lock — Only designated role and approved workflow can lock." **Conflict: production_manager holding `design.proof.lock` (vendor-side locking a school proof) vs matrix designated-role-only lock.** Recorded, not repaired.

---

## 5. Summary (backend Phase A)

- **Roles inventoried:** 16 seeded + 6 referenced-but-unseeded (operator, accountant, billing_clerk, field_executive, sub_vendor, photographer) → covers all 18 matrix roles, with mapping: Primary Owner+Super Admin→`super_admin`; Sub Vendor→`vendor_admin`; Principal→`school_admin`; Designer+Pre-Press→`designer`; Accountant→`school_accountant`(+vendor `accountant`); Machine Operator→`operator` (unseeded); Field Exec / Photographer→**no role**.
- **Authorization mechanisms inventoried:** 4 global guards (Auth→Permissions→Scope→Abac), 3 scope kinds (client 111 / vendor 53 / platform 2), 34 permission keys enforced route-level, 250/284 routes auth/scope-only, service-level role gates in 10 modules.
- **Gap count (table §3):** **25 rows** — 20 `approved-to-repair`, 4 `unresolved-conflict` (Accountant, Driver, Pre-Press, Student-app-exclusion — plus proof-lock as a 5th conflict note), 13 `already-correct`.
- **Top gaps by severity (HIGH):** (1) Vendor client/project create missing endpoints; (2) school student create/edit over-grant (any client role); (3) school roster/report read over-grant (privacy); (4) Accountant invoice/payment unreachable (school-side); (5) Driver trip lifecycle missing; (6) Field Exec / Photographer no role.
- **Unresolved-conflict count:** **5** (Accountant C15, Driver B3/C75, Pre-Press 0032, Student-app-exclusion §4.17, Proof-lock C16).
- **Repair rule respected:** every proposed repair RELAXES a scope condition or ADDS an ABAC/role policy for an authorized role — none weaken tenant isolation, proof-lock, approval gates, privacy, or deletion. Over-grants are tightened (add role gates), never loosened.
- **No code, migration, DB, branch, or commit change was made** (read-only). This file is the Phase A baseline; implementation (Phase B) and tests (Phase D) are separate.
