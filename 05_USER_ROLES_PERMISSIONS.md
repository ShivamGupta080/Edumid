# EdumID Master User Role & Permission Matrix
**File:** `D:\EDUMID\05_USER_ROLES_PERMISSIONS.md`  
**Purpose:** Authoritative role-permission clarification for Hermes  
**Status:** Owner-provided authorization clarification; apply alongside approved PRS, owner decisions, architecture, and prototypes  
**Scope:** RBAC audit, permission-gap correction, frontend/backend authorization, and testing

---

## 1. Core authorization principles

EdumID is a multi-role operational platform. Roles must be able to perform the work assigned to them.

Hermes must not interpret the PRS as a blanket prohibition on operational permissions or make most users view-only simply because some actions require approval or are restricted.

1. Give every role the permissions necessary to perform its approved operational duties.
2. Apply permissions at the **action level**, not just at module or screen level.
3. A restriction on one action must not block unrelated authorized actions.
4. Distinguish **view, create, edit, submit, assign, execute, approve, reject, soft-delete, permanent-delete, export, publish, and override**.
5. Enforce permissions in the backend/API as well as the frontend.
6. Enforce school, vendor, tenant, class, project, job, and assignment boundaries.
7. Do not silently invent restrictions, remove workflows, or downgrade a role to view-only.
8. Do not bypass approved security controls, proof locks, approval gates, or owner decisions.
9. If a specific conflict exists between this matrix and an approved PRS/owner decision, document the exact conflict and preserve the approved decision. Do not use an isolated conflict to block all unrelated role permissions.
10. This file does **not** authorize Phase 1, change architecture decisions, or approve unresolved owner decisions.

## 2. Permission legend

- **FULL** — Manage records and actions within the role's authorized scope.
- **OPS** — Perform assigned operational actions and update work status.
- **OWN** — Manage own records or assigned work only.
- **REQ** — Submit a request; does not imply approval.
- **APR** — Approve only the specified workflow/action.
- **VIEW** — Read-only access.
- **SCOPED** — Permission applies only within the explicitly assigned school/vendor/project/class/job/record scope.
- **—** — No access unless separately authorized.

**Important:** FULL does not mean unrestricted platform-wide or cross-tenant access.

## 3. Master role matrix

| Role | Data / Records | Edit / Update | Assign / Manage | Approve | Delete | Operational Duties |
|---|---|---|---|---|---|---|
| Primary Owner | Platform-wide | FULL | FULL | Owner authority | Owner-controlled | Platform and business oversight |
| Super Admin | Platform/admin scope | FULL within authority | Admin scope | Approved admin scope | Controlled/audited | Platform administration |
| Main Vendor | Own clients/schools | FULL | Vendor scope | Vendor-level workflow | Scoped/controlled | Client, project, design, production coordination |
| Sub Vendor | Own clients/projects | FULL | Own scope | Approved own workflow | Own records only, controlled | Vendor operations |
| Principal | Own school | FULL | School scope | Approved school workflow | School student soft-delete | School, student, project, proof workflows |
| Teacher | Assigned classes/students | FULL within assigned scope | Assigned classes | Assigned duties only | Assigned-class soft-delete | Student data, verification, attendance |
| School Coordinator | Assigned school | FULL | Assigned school | Assigned duties | Scoped | School data and coordination |
| School Staff | Assigned records/tasks | OWN | Assigned tasks | — unless assigned | — | Receipt, delivery, assigned school operations |
| Field Executive / Data Collector | Assigned schools/tasks | FULL within assignment | Assigned collection tasks | — | Controlled | Data collection and completion |
| Photographer | Assigned students/tasks | FULL within assignment | Assigned photo tasks | — | Controlled | Photo capture, upload, correction |
| Designer | Assigned design projects | FULL | Design workflow | Only if explicitly assigned | Scoped | Design creation/editing, variable layout |
| Pre-Press | Assigned projects/designs | FULL within workflow | Pre-press workflow | Only if explicitly assigned | Scoped | Mapping verification, proof/pre-press readiness |
| Production Manager | Assigned production projects | FULL | Production staff/jobs/queues | Production readiness as authorized | Scoped | Production, assignment, dispatch |
| Machine Operator | Assigned jobs | OWN / OPS | — | — | — | Print execution and job status |
| Accountant | Assigned financial records | FULL | Financial workflow | Assigned financial approvals | Controlled/audited | Billing, payment, accounting, reports |
| Driver | Assigned trips/routes | OWN / OPS | Assigned trips | — | — | Trip, GPS, pickup/drop operations |
| Student | Own profile/data | OWN/self-service | — | — | — | Verification, photo, correction request, card status |
| Parent | Linked child only | OWN/self-service | — | — | — | Verification, photo, correction request, card status |

## 4. Role-specific permissions

### 4.1 Primary Owner

Allow:
- View platform-wide records, dashboards, and reports.
- Manage platform settings and approved architecture/governance decisions.
- Create, manage, appoint, and remove Super Admins.
- Manage vendors, schools, roles, and platform-level configuration.
- Access audit logs and security reports.
- Authorize owner-level exceptions and controlled permanent deletion.
- Review operational, production, financial, and system status.

Owner-level access must still be auditable. Do not create hidden or unaudited bypasses.

### 4.2 Super Admin

Allow within approved admin scope:
- View and manage schools, vendors, users, projects, and records.
- Create/edit user accounts and assign approved roles.
- Manage operational configuration and support workflows.
- Review reports, logs, and operational status.
- Perform authorized administrative corrections.
- Handle controlled deletion and support actions where approved.

Do not assume Super Admin is view-only. Do not assume every Super Admin can appoint/remove other Super Admins or bypass owner-only controls; honor the approved governance rules.

### 4.3 Main Vendor

Within its own vendor/client scope, allow:
- Create, view, and edit clients/schools.
- Manage authorized student data and projects.
- Import/export authorized data.
- Create and manage projects and project settings.
- Manage available designs, templates, and design workflow.
- Assign authorized staff/work.
- View project, proof, production, dispatch, and delivery status.
- Manage production priority within approved workflow.
- Submit reprint requests and perform vendor-level approvals only where explicitly authorized.
- Manage authorized invoices, payments, and vendor financial records.
- View shared Sub Vendor project/print-template information as approved.

Do not allow:
- Editing another vendor's or Sub Vendor's client data without explicit authorization.
- Unrestricted cross-tenant access.
- Platform-wide permanent deletion or owner-only overrides.

**Main Vendor is an operational role, not a view-only dashboard user.**

### 4.4 Sub Vendor

Within own clients/projects, allow:
- Create and manage own clients.
- Create/edit own projects and authorized student records.
- Import/export own authorized data.
- Manage own project designs and print templates where permitted.
- Assign own authorized staff/work.
- View production, dispatch, and delivery status.
- Submit reprint requests.
- Manage own financial records within granted accounting scope.

Deny:
- Access to other Sub Vendors' clients/data.
- Editing Main Vendor master data or shared templates unless authorized.
- Cross-tenant access or platform-wide permanent deletion.

**Sub Vendor is an operational role, not view-only.**

### 4.5 Principal

Within own school, allow:
- View, create, import, edit, verify, and update student records.
- Upload/update student photos and authorized documents.
- Manage classes and sections.
- Manage school teachers/staff and assignments within school scope.
- Coordinate student data collection and completion.
- Select authorized ID-card projects and available designs.
- Configure approved design assignment rules for the project.
- Preview student cards and identify missing/mismatched fields.
- Review and verify card data and proofs.
- Lock final proof only through the approved workflow.
- Submit proof change requests after lock.
- View project, printing, dispatch, and delivery status.
- Submit reprint requests.
- Mark, correct, and save attendance directly within authorized school scope, consistent with the approved self-service attendance decision.
- Soft-delete students within own school scope, subject to approved safeguards.

Deny:
- Permanent platform deletion.
- Editing other schools/vendors' records.
- Bypassing locked-proof/change-request or approved production workflows.

**Principal must not be view-only.**

### 4.6 Teacher

Within assigned classes/students and approved school scope, allow:
- View assigned classes and students.
- Create/edit/update authorized student information.
- Upload/update student photos where allowed.
- Verify student information and mark data complete/incomplete.
- Submit authorized card data for printing.
- View proofs and submit correction/change requests.
- View card production status.
- Submit reprint requests for assigned students.
- Mark, correct, and save attendance directly for assigned classes, consistent with the approved self-service attendance decision.
- Soft-delete students only within assigned class scope if the approved deletion rule grants this.

Deny:
- Permanent deletion.
- School-wide settings or unassigned classes unless separately authorized.
- Vendor financial/configuration controls.
- Approving vendor production or proof changes unless explicitly assigned.

**Teacher must not be view-only. Assigned scope is a boundary, not a reason to remove normal editing and operational actions.**

### 4.7 School Coordinator

Within assigned school, allow:
- Manage authorized student records and data updates.
- Coordinate teachers, staff, and data collection.
- Track incomplete records, missing photos, and verification status.
- View proofs and submit correction requests.
- Monitor printing, dispatch, and delivery.
- Submit reprint requests.
- Perform school operations assigned by the Principal.

Deny vendor/platform administration and other-school access unless explicitly authorized.

### 4.8 School Staff

Within assigned tasks, allow:
- View assigned students, records, and operational information.
- Update specifically assigned fields/statuses.
- Mark assigned collection or verification tasks complete.
- View ID-card status and dispatch details.
- Confirm delivery/receipt of cards.
- Record the name of the authorized receiving person.
- Update delivery/receipt confirmation and related notes.

Deny school-wide role administration, vendor production configuration, and permanent student deletion unless explicitly authorized.

### 4.9 Field Executive / Data Collector

Within assigned schools and collection tasks, allow:
- View assigned visits, schools, and collection work.
- Create student records during authorized collection.
- Collect and edit student information within assignment.
- Upload documents and photos where assigned.
- Track missing/incomplete information.
- Update collection status and mark tasks completed.
- Submit collected data for the next workflow stage.

Deny unassigned school access, vendor/platform settings, and permanent deletion.

### 4.10 Photographer

Within assigned students/tasks, allow:
- View assigned photo tasks and necessary student details.
- Capture/upload photos.
- Replace incorrect or unusable photos.
- Update photo status.
- Submit photos for verification.
- Mark assigned photo tasks complete.

Deny unrelated student-data editing, unassigned student access, and permanent deletion.

### 4.11 Designer

Within assigned design projects, allow:
- View and create designs.
- Edit, duplicate, and manage authorized design versions.
- Manage card dimensions, layout, and variable fields.
- Map fields to card elements where the design workflow permits.
- Preview variable-data cards.
- Check missing, mismatched, or overflowing fields.
- Save drafts and submit designs for review.
- Update designs through approved change workflow.

Deny bypassing a locked/approved proof, unauthorized publishing, or unrelated student-record administration.

### 4.12 Pre-Press

Within assigned projects/designs, allow:
- View and inspect assigned designs and print data.
- Verify variable-field mapping and data placement.
- Check missing/mismatched data, layout, dimensions, and print readiness.
- Prepare previews/proofs and pre-press outputs.
- Update pre-press status and report issues.
- Submit work for required review/approval.

Deny unauthorized changes to locked proofs, student master data, or approval gates.

### 4.13 Production Manager

Within assigned production projects, allow:
- View approved designs, proofs, and production-ready records.
- Check production readiness.
- Manage queues and production priorities.
- Assign jobs and Machine Operators.
- Track and update production status.
- Coordinate printing, quality checks, and job completion.
- Manage dispatch and assign delivery staff.
- Review reprint requests and approve only within assigned workflow.
- Submit or process proof-change requests through approved controls.

Deny:
- Bypassing proof lock or required approval.
- Unapproved design changes.
- Unrelated student-data edits or cross-tenant access.

**Production Manager is an operational role, not view-only.**

### 4.14 Machine Operator

Within assigned jobs, allow:
- View assigned production jobs, approved designs, print files, and instructions.
- Execute printing.
- Mark job/printing started, in progress, and completed.
- Update production progress.
- Report print/machine issues, failures, and quality concerns.
- Submit a reprint/failure reason for review.

Deny:
- Editing approved card designs or student master data.
- Approving own proof/design changes.
- Managing production queues or assigning other operators unless separately authorized.

### 4.15 Accountant

Within assigned financial/vendor scope, allow:
- View and create invoices.
- Edit authorized invoices and billing records.
- Record payments and update payment status.
- Manage authorized ledgers and financial entries.
- Generate and view financial reports.
- Export authorized financial data.
- Perform assigned reconciliation and accounting workflows.

Financial deletion/adjustment must be controlled and audited according to approved accounting rules.

Deny student-photo/design editing, production-job management, and role administration unless separately authorized.

**Accountant must have operational financial permissions. Device/platform access policy is separate from role permissions.**

### 4.16 Driver

Within assigned trips/routes, allow:
- View assigned trips, routes, and necessary transport student lists.
- Start/end trips and update trip status.
- Share GPS/background location during authorized trips, subject to approved privacy, consent, and device controls.
- Mark student pickup and drop-off.
- Report trip incidents or route issues.
- Update assigned transport attendance/telemetry.

Expose only necessary parent/student contact information. Deny student master-record, fee/account, unrelated trip, and other-driver data access unless separately authorized.

### 4.17 Student

For own profile only, allow:
- View own profile and student details.
- Upload/update own photo where permitted.
- Verify own information.
- Submit correction requests.
- Upload required identity proof.
- View ID-card proof/status and production/dispatch/delivery status.
- Submit a reprint request through the approved school workflow.

Deny direct editing of verified school master records and access to other students.

The Student ID app scope excludes attendance, fees, timetable, homework, and exams unless separately approved.

### 4.18 Parent

For linked child/children only, allow:
- View linked child's profile and ID-card details.
- Verify child information.
- Upload/update photo where permitted.
- Submit correction requests and required identity proof.
- View card proof/status, production, dispatch, and delivery status.
- Share card/status through approved sharing functions.
- Submit reprint requests through the approved school workflow.

Deny direct editing of school master records and access to unrelated students.

## 5. Cross-role workflow permissions

| Workflow / Action | Required access rule |
|---|---|
| Student data collection | Assigned collection roles can create, edit, upload, update status, and submit |
| Student correction | Authorized school users can edit within scope; Student/Parent can submit correction requests |
| Photo collection | Assigned Photographer/Collector can upload, replace, and update photo status |
| Data verification | Assigned Teacher/Principal/Coordinator and authorized workflow roles can verify |
| Attendance | Teacher/Principal can mark, correct, and save directly within scope under approved self-service decision |
| Card design | Designer can create/edit; Pre-Press can verify and prepare |
| Design assignment | Principal selects authorized design/project and configures approved rules |
| Proof review | Authorized school/vendor roles can view; designated roles perform verification/approval |
| Proof lock | Only designated role and approved workflow can lock |
| Locked proof correction | Change request and required review before printing; no silent bypass |
| Production | Production Manager assigns; Machine Operator executes and updates |
| Dispatch | Vendor/Production Manager/assigned dispatch role performs dispatch actions |
| Delivery | Assigned delivery staff/school staff can confirm delivery and capture recipient |
| Reprint | Eligible roles can submit requests; approval is a separate permission |
| Finance | Accountant and explicitly authorized vendor/admin roles manage assigned financial records |
| Student soft-delete | Teacher assigned-class scope; Principal own-school scope, as approved |
| Permanent deletion | Owner/Super Admin controlled, explicitly authorized, and audited |
| Export | Allowed only for authorized data and scope |
| Cross-tenant access | Denied unless a documented, approved permission explicitly grants it |

## 6. Action-level RBAC requirement

Do not grant only a broad module permission such as `student.view` where operational actions are required.

Use action-specific permissions. Examples:

### Principal / Teacher permission examples

```text
student.view
student.create
student.edit
student.import
student.export
student.verify
student.photo.upload
student.photo.update
student.status.update
student.soft_delete

class.view
class.create
class.edit
class.assign_teacher

project.view
project.select

design.view
design.select
design_rule.create
design_rule.edit
design.preview

proof.view
proof.verify
proof.lock
proof.change_request.create

attendance.view
attendance.mark
attendance.correct
attendance.save

reprint.view
reprint.request.create

delivery.view
delivery.confirm
```

These are illustrative permission names, not a demand to replace the existing permission naming convention. Reuse the project's established RBAC schema and naming where possible.

### Vendor permission examples

```text
client.view
client.create
client.edit

student.view
student.create
student.edit
student.import
student.export

project.view
project.create
project.edit
project.assign

design.view
design.create
design.edit
design.version.manage

production.view
production.priority.manage
production.assign
production.status.update

dispatch.view
dispatch.manage

reprint.view
reprint.request.create
reprint.approve   # only where approved

invoice.view
invoice.create
invoice.edit
payment.record
financial_report.view
```

### Production permission examples

```text
production.job.view_assigned
production.job.start
production.job.progress.update
production.job.complete
production.issue.report
production.reprint_reason.submit

production.queue.manage
production.operator.assign
production.dispatch.manage
production.readiness.approve
```

Assign only the actions appropriate to each production role.

## 7. Hermes execution procedure

Before modifying code:

1. Read the approved PRS, owner decisions, current role definitions, and relevant prototypes.
2. Inspect existing frontend routes, navigation, buttons, and role guards.
3. Inspect backend endpoints, middleware, policies, database scope, and tenant isolation.
4. Produce a role-by-role and action-by-action permission-gap audit.
5. Identify every role incorrectly made view-only or missing required operational actions.
6. Map this matrix to the existing RBAC implementation; do not create a parallel or conflicting permission system.
7. Implement clearly authorized missing permissions.
8. Keep approval, deletion, proof-lock, privacy, and tenant boundaries intact.
9. Test with real role-specific authenticated accounts.
10. Verify backend enforcement independently of frontend button visibility.
11. Report any exact unresolved PRS/owner conflict without silently guessing.

Do not stop all implementation because one individual permission requires an owner ruling. Continue with all clearly approved, non-conflicting permissions.

## 8. Prohibited mistakes

Hermes MUST NOT:
- Make Principal, Teacher, Main Vendor, Sub Vendor, Production Manager, Machine Operator, Accountant, Designer, Pre-Press, Field Executive, Photographer, School Coordinator, School Staff, Driver, Student, or Parent view-only where their operational/self-service actions are listed above.
- Block create/edit/update/submit/execute because a separate approval action is restricted.
- Treat role scope as a reason to remove normal actions within that scope.
- Use frontend-only authorization.
- Grant unrestricted cross-tenant access to solve a permission problem.
- Add wildcard permissions or unaudited overrides.
- Bypass approved proof locks, workflow gates, privacy controls, or permanent-deletion safeguards.
- Silently change approved architecture or authorize Phase 1 through this file.

## 9. Required audit and implementation deliverables

Produce or update these files in the EdumID project:

1. `ROLE_PERMISSION_GAP_AUDIT.md` — role/action matrix showing current permission, required permission, gap, evidence, and resolution.
2. `ROLE_PERMISSION_IMPLEMENTATION_REPORT.md` — code changes and permission mapping.
3. `ROLE_PERMISSION_BACKEND_TEST_REPORT.md` — backend authorization tests.
4. `ROLE_PERMISSION_FRONTEND_TEST_REPORT.md` — routes, controls, and buttons by role.
5. `ROLE_PERMISSION_TENANT_ISOLATION_REPORT.md` — positive and negative cross-scope tests.

Do not claim completion without evidence from code inspection and tests.

## 10. Acceptance criteria

- All approved EdumID roles are represented in the RBAC system.
- Each role can perform its authorized operational duties.
- No role is accidentally view-only.
- Unauthorized actions remain blocked.
- School/vendor/tenant/class/project/job boundaries are enforced.
- Backend and frontend permissions are consistent.
- Role-specific end-to-end workflows pass.
- Negative authorization tests pass.
- Proof locks, approval gates, privacy, and deletion safeguards remain intact.
- Gaps and unresolved conflicts are documented with exact evidence.
- Hermes reports verified results, not assumptions.

**Final directive:** Implement complete, action-level, scope-limited operational RBAC. Do not use over-restrictive permissions as a substitute for correct authorization design.
