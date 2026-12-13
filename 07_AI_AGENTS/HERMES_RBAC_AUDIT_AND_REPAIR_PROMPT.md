# Hermes Execution Prompt — EdumID RBAC Audit, Permission Repair & Verification

**Save as:** `D:\EDUMID\07_AI_AGENTS\HERMES_RBAC_AUDIT_AND_REPAIR_PROMPT.md`  
**Run from:** `D:\EDUMID`  
**Required reference:** `D:\EDUMID\05_USER_ROLES_PERMISSIONS.md`  
**Purpose:** Audit and repair EdumID role permissions so all approved user roles can perform their assigned operational duties without weakening security or approved workflows.

---

## 1. Mission

Execute a complete, evidence-based audit of EdumID Role-Based Access Control (RBAC), identify roles and actions incorrectly restricted to view-only, repair all clearly approved permission gaps, and verify the result through backend, frontend, and role-specific workflow tests.

The current concern is that permissions have been interpreted too conservatively and most roles have become view-only. This is not acceptable where the role is responsible for performing operational work.

**Do not stop after producing an audit.** Continue through implementation, testing, and reporting for all clearly authorized permission gaps. Stop only for a genuine blocker, destructive risk, unavailable dependency, or specific unresolved owner decision.

## 2. Mandatory reference files and precedence

Before any code change, inspect:

1. `D:\EDUMID\05_USER_ROLES_PERMISSIONS.md`
2. The authoritative EdumID PRS and approved requirements
3. Approved owner decisions and governance records
4. Approved role-specific prototypes and design artifacts
5. Existing role definitions, permission schema, and architecture decisions
6. Existing implementation reports, tests, and known issues
7. Repository instructions, including `AGENTS.md`, `.hermes.md`, and applicable skills/process instructions

Use the following interpretation:

- Approved owner decisions and explicit security/governance requirements remain authoritative.
- The PRS defines approved product requirements, role boundaries, and workflows.
- `05_USER_ROLES_PERMISSIONS.md` clarifies that roles must retain all operational permissions necessary for their approved duties and must not be made view-only by over-restrictive interpretation.
- Prototypes define UI/UX and interaction expectations; they do not override backend authorization or explicit security requirements.
- This prompt does not authorize Phase 1, change architecture, approve pending owner rulings, or authorize unapproved features.

If a genuine conflict exists, document the exact source, section, role, action, and conflict. Do not silently guess. Continue all unrelated, clearly authorized work.

## 3. Required engineering discipline

- Follow repository instructions and applicable development skills/processes.
- Use the existing RBAC architecture and conventions; do not create a parallel permission system without authorization.
- Follow test-driven development where applicable: add/adjust tests, implement, then verify.
- Use systematic debugging for permission failures.
- Inspect actual code and runtime behavior; do not infer completion from filenames, UI appearance, or prior status claims.
- Do not weaken tenant isolation, data ownership, approval gates, proof locks, privacy controls, or deletion safeguards.
- Do not use wildcard grants, broad bypasses, or frontend-only checks to make tests pass.
- Do not modify unrelated features or approved architecture.
- Preserve existing user data and migrations. Avoid destructive migrations or data changes without explicit authorization.
- Never claim a test passed unless it was actually executed and its result recorded.

## 4. Phase A — Baseline discovery and audit

### A1. Discover all roles

Build a definitive inventory of roles in:
- Backend models/enums/role tables
- Authentication and authorization middleware
- Permission/policy definitions
- Frontend route guards and navigation
- User creation and role assignment flows
- Mobile apps and web consoles
- Database seeders, fixtures, and tests

Compare implementation against the matrix. Include all known EdumID roles:

- Primary Owner
- Super Admin
- Main Vendor
- Sub Vendor
- Principal
- Teacher
- School Coordinator
- School Staff
- Field Executive / Data Collector
- Photographer
- Designer
- Pre-Press
- Production Manager
- Machine Operator
- Accountant
- Driver
- Student
- Parent

If additional approved roles exist, include them. Do not delete, rename, merge, or invent roles without authorization.

### A2. Build action-level inventory

For each role, inspect every module, page, route, API endpoint, action, button, and workflow.

Classify each action as:
- View
- Create
- Edit/update
- Submit
- Assign/manage
- Execute
- Approve
- Reject
- Soft-delete
- Permanent-delete
- Export
- Publish
- Override

Identify:
- Actions available in UI but denied by backend
- Actions allowed by backend but hidden in UI
- Actions missing from UI and backend
- Incorrect view-only roles
- Incorrectly broad permissions
- Cross-tenant or cross-scope access risks
- Workflow steps that cannot be completed due to permission gaps
- Buttons that do nothing or have no valid endpoint
- Permission checks that use the wrong role or scope

### A3. Create baseline report

Create:

`D:\EDUMID\ROLE_PERMISSION_GAP_AUDIT.md`

Include:
- Role
- Module/workflow
- Action
- Current permission behavior
- Required permission behavior
- Scope restriction
- Evidence (file, function, route, endpoint, policy, or test)
- Gap severity
- Proposed repair
- PRS/owner decision reference
- Status: approved to repair / unresolved / already correct

Do not merely label a role “restricted.” Identify the exact actions it can and cannot perform.

## 5. Phase B — Permission repair

Use `05_USER_ROLES_PERMISSIONS.md` as the role/action baseline.

For every clearly approved gap:

1. Repair backend permission definitions and policy checks.
2. Repair endpoint/API authorization and validation.
3. Repair frontend route access, controls, buttons, forms, and action menus.
4. Ensure users can complete the actual workflow, not just open its screen.
5. Ensure list/detail/edit views enforce the same data scope.
6. Ensure create, update, submit, and status transitions work end-to-end.
7. Ensure a denied approval does not block authorized creation, editing, or submission.
8. Ensure scoped users can operate within their assigned school/vendor/class/project/job.
9. Ensure permission-denied messages are clear and do not expose protected data.
10. Add regression tests for each repaired permission.

Do not grant an action simply because a role needs access to the page. Verify each action independently.

## 6. Phase C — Mandatory role behavior checks

Verify at minimum:

### Vendor
- Main Vendor can manage own clients, authorized projects, records, design/production workflows, and assigned financial operations.
- Sub Vendor can manage own clients/projects/records and cannot access another Sub Vendor's clients.
- Main Vendor's approved view-only access to Sub Vendor shared information does not accidentally grant edit rights over Sub Vendor-owned records.
- Reprint request creation and approval are separate permissions.

### Principal
- Principal can create/import/edit/verify authorized student data.
- Principal can manage classes, sections, and authorized school users.
- Principal can select authorized card projects/designs and use approved design assignment rules.
- Principal can preview, review, verify, and perform approved proof actions.
- Principal can view project/production/delivery status.
- Principal can submit reprint requests.
- Principal can perform approved attendance mark/correct/save actions.
- Principal can soft-delete students only within approved own-school scope.
- Principal cannot access other schools or bypass approved proof locks.

### Teacher
- Teacher can access assigned classes and students.
- Teacher can perform approved student data edit/verification/photo/status actions.
- Teacher can submit card data and correction requests through approved workflows.
- Teacher can view card status and submit reprint requests for assigned students.
- Teacher can mark/correct/save attendance directly under the approved self-service decision.
- Teacher's class boundary is enforced on every endpoint.
- Teacher cannot permanently delete students or access unassigned classes without authorization.

### School Coordinator / School Staff
- Coordinator can perform assigned school data and coordination workflows.
- Staff can update assigned fields/tasks and confirm card receipt/delivery.
- Staff can record authorized recipient name and delivery confirmation.
- Neither role is made view-only for its assigned operations.

### Field Executive / Photographer
- Collector can create/edit assigned collection data, upload information, and update task completion.
- Photographer can capture/upload/replace assigned photos and update photo status.
- Both are restricted to assigned schools/students/tasks.

### Designer / Pre-Press
- Designer can create/edit/duplicate/manage authorized design versions and variable layouts.
- Pre-Press can verify mapping, layout, data placement, and print readiness.
- Proof lock and approved change-request controls remain intact.
- Neither role is made view-only for its assigned design/pre-press work.

### Production Manager / Machine Operator
- Production Manager can manage assigned queues, jobs, priorities, operator assignments, production status, and dispatch workflow.
- Machine Operator can view assigned jobs, execute printing, update progress, complete jobs, and report print/machine issues.
- Operator cannot change approved designs or approve own design changes.

### Accountant
- Accountant can perform authorized invoice, billing, payment, ledger, reconciliation, and reporting actions.
- Financial deletion/adjustment remains controlled and audited.
- Accountant's role permissions are not confused with device/platform availability restrictions.

### Driver
- Driver can view assigned trips/routes, start/end trips, update trip status, mark pickup/drop-off, and report incidents.
- GPS/background tracking operates only within approved trip, privacy, consent, and device controls.
- Driver cannot edit unrelated student master records or access other drivers' trips.

### Student / Parent
- Student can view and verify own data, upload/update permitted photo, submit correction request, view ID-card status, and submit authorized reprint request.
- Parent can perform equivalent self-service actions for linked child/children only.
- Neither can edit school master records directly or access unrelated students.
- Student app exclusions for attendance, fees, timetable, homework, and exams remain in effect unless separately approved.

### Owner / Super Admin
- Primary Owner retains approved platform and governance authority, including appointment/removal of Super Admins.
- Super Admin has meaningful operational admin permissions within approved scope, not view-only access.
- Owner-only governance, permanent deletion, and override rules remain protected.
- Every sensitive admin action is auditable.

## 7. Phase D — Backend security and scope testing

For every role/action pair, test both allowed and denied behavior.

### Positive authorization tests
- Authorized user can perform the action in its permitted scope.
- Authorized user can complete the workflow through the API.
- Valid status transitions succeed.
- User can access assigned records and required related data.

### Negative authorization tests
- User cannot perform actions outside their role.
- User cannot access another tenant/vendor/school's records.
- Teacher cannot act on unassigned classes/students.
- Sub Vendor cannot access another Sub Vendor's clients.
- Student/Parent cannot access unrelated student profiles.
- Driver cannot access another driver's trips.
- Machine Operator cannot edit approved designs or approve own proof changes.
- Restricted user cannot permanently delete records.
- A manually altered URL/API request cannot bypass authorization.
- Hidden frontend controls do not serve as the sole protection.

Use the existing test framework and seeded test users. Do not use production credentials or real student data in tests.

## 8. Phase E — Frontend verification

For every role:
- Verify permitted navigation and routes appear.
- Verify required operational controls are present.
- Verify create/edit/submit/assign/execute actions work.
- Verify approval and restricted actions appear only for authorized roles.
- Verify forms validate and save through real backend endpoints.
- Verify status changes update the UI correctly.
- Verify unauthorized controls are hidden or disabled with an understandable reason.
- Verify direct URL navigation is protected.
- Verify frontend behavior matches backend permissions.
- Verify prototype fidelity for the relevant approved role screens.

Do not mark a page complete just because it renders. Test the actions on it.

## 9. Phase F — End-to-end workflow tests

Run the relevant workflows with role-specific test accounts, including:

1. School student data creation/import → edit → photo upload → verification → submit.
2. Teacher assigned-class student update → verification → card status check.
3. Principal project/design selection → rule assignment → preview → proof review/lock.
4. Proof change request after lock → authorized review → approved change before printing.
5. Vendor client/project management → production assignment → status tracking.
6. Production Manager job assignment → Machine Operator print execution → completion update.
7. Production dispatch → delivery → school receipt confirmation with recipient name.
8. Reprint request submission by eligible role → authorized review/approval → production workflow.
9. Accountant invoice creation/edit → payment record → financial report.
10. Driver assigned trip → start → pickup/drop updates → trip completion.
11. Student own-profile verification/correction request/status check.
12. Parent linked-child verification/correction request/status check.

Only test workflows supported by approved requirements and available implementation. Document missing dependencies or genuinely unresolved decisions.

## 10. Phase G — Verification and evidence

Run:
- Relevant unit tests
- RBAC/policy tests
- API integration tests
- Frontend role/route/action tests
- Tenant isolation tests
- End-to-end workflow tests
- Build, lint, type-check, and other repository-required checks

For each test, record:
- Exact command
- Date/time
- Result (PASS / FAIL / BLOCKED / NOT RUN)
- Test count
- Failure summary
- Evidence/log path

Do not:
- Claim unrun tests passed.
- Hide failures.
- weaken a test to make it pass without an approved requirement change.
- Treat a successful build as proof of correct RBAC.

## 11. Required output files

Create/update:

1. `ROLE_PERMISSION_GAP_AUDIT.md`
2. `ROLE_PERMISSION_IMPLEMENTATION_REPORT.md`
3. `ROLE_PERMISSION_BACKEND_TEST_REPORT.md`
4. `ROLE_PERMISSION_FRONTEND_TEST_REPORT.md`
5. `ROLE_PERMISSION_TENANT_ISOLATION_REPORT.md`
6. `ROLE_PERMISSION_E2E_TEST_REPORT.md`

Each report must include:
- Scope
- Files/modules inspected
- Roles/actions covered
- Changes made
- Tests actually run and their results
- Remaining gaps
- Exact unresolved PRS/owner decisions
- Evidence links/paths
- Commit hash if changes are committed

Follow the project's existing commit and review policy. Do not commit or push if the repository instructions or owner policy require review first.

## 12. Completion criteria

This task is complete only when:

- Every approved role is inventoried and mapped.
- All clearly authorized operational permission gaps are repaired.
- No role is accidentally view-only.
- Action-level permissions are implemented consistently.
- Backend authorization is verified.
- Frontend controls and routes match backend permissions.
- Tenant and assignment boundaries pass negative tests.
- Required operational workflows pass or have precise documented blockers.
- Existing approval, proof-lock, privacy, deletion, and governance safeguards remain intact.
- All required reports are created and evidence-based.
- Remaining unresolved issues are explicitly listed.

## 13. Progress reporting

Report progress using this format:

```text
RBAC AUDIT & REPAIR — Progress
Roles inventoried: X / Y
Role/action pairs audited: X / Y
Permission gaps found: X
Approved gaps repaired: X / Y
Backend tests: PASS X / FAIL Y / BLOCKED Z / NOT RUN N
Frontend tests: PASS X / FAIL Y / BLOCKED Z / NOT RUN N
Tenant isolation tests: PASS X / FAIL Y / BLOCKED Z / NOT RUN N
E2E workflows: PASS X / FAIL Y / BLOCKED Z / NOT RUN N
Reports completed: X / 6
Current blocker:
Next concrete task:
```

Do not report a percentage without a defined denominator and verifiable task inventory.

## Final instruction

**Read `05_USER_ROLES_PERMISSIONS.md`, audit the actual EdumID implementation, and then repair and verify all clearly approved operational permissions. Do not make most users view-only. Do not weaken security. Do not stop after the audit. Do not claim completion without test evidence.**
