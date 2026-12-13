# EdumID ID Card Tracking System — Hermes Implementation & Verification Specification

**Document type:** Standalone implementation specification  
**Product:** EdumID  
**Feature:** Student ID Card Tracking, Production Progress, Dispatch, Delivery, and School Receipt Confirmation  
**Purpose:** Give Hermes a precise implementation and audit target without authorizing unrelated scope or overriding existing governance.

---

## 1. Execution Instructions for Hermes

1. Read the EdumID repository governance and project source of truth before making changes, including `AGENTS.md`, `.hermes.md` (if present), the master knowledge folder, approved PRS, role/permission matrix, existing prototypes, design artifacts, API contracts, and current implementation reports.
2. Locate the existing ID Card Tracking prototype and approved workflow. **Implement the approved prototype faithfully, screen by screen. Do not invent a replacement UI or silently change navigation, layout, terminology, or user permissions.**
3. Treat this document as a feature-level specification. If it conflicts with an approved PRS, owner ruling, security policy, or existing source-of-truth document, stop at the conflict, document it, and request an owner decision. Do not silently override approved requirements.
4. Do not start an unauthorized project phase or expand into unrelated modules. This specification does not authorize Phase 1 or any other gated scope.
5. First audit current implementation and report: existing screens, APIs, tables, events, role access, tests, prototype gaps, and defects. Then implement only the approved gaps.
6. Use the repository's required engineering skills and workflows, including applicable planning, prototype/design fidelity, TDD, systematic debugging, code review, and verification-before-completion. If a required skill is unavailable, report that rather than pretending it was used.
7. Do not mark a feature complete based only on code written, a mock screen, a passing unit test, or a successful build. Verify end-to-end behavior against the acceptance criteria below.
8. Keep an auditable change log. Do not commit, deploy, or alter production data unless repository policy and explicit owner authorization permit it.

## 2. Feature Objective

Provide reliable student-level visibility into the full ID-card lifecycle, from data collection and verification through proof approval, production, dispatch, school delivery, and named receipt confirmation.

The system must separately track:
- **Student card status:** the lifecycle status of an individual student's card.
- **Production batch / print order status:** the status of a group of cards processed together.
- **Shipment / delivery status:** the physical movement and delivery of a batch or partial batch.
- **School receipt status:** whether the school has confirmed receiving the actual cards, and who confirmed receipt.

A shipment delivered to a school must not automatically mark every student card in the project as received. Partial shipments, pending cards, damaged cards, missing cards, and reprints must be represented accurately.

## 3. Core Lifecycle

Use existing approved status enums where they exist. Do not create duplicate or conflicting status systems. The following logical stages must be supported:

1. Data collection started
2. Data received
3. Data incomplete / correction required
4. Data verified
5. Photo pending / photo uploaded / photo verified
6. Card proof pending
7. Proof approved / proof correction requested
8. Ready for printing
9. Printing queued
10. Printing in progress
11. Printed / quality check pending
12. Quality check passed / failed
13. Packed / assigned to dispatch
14. Dispatched
15. In transit (if shipment tracking is available)
16. Delivered to school / awaiting receipt confirmation
17. School receipt confirmed
18. Exception states: correction requested, production hold, failed QC, delivery issue, missing card, damaged card, reprint requested, reprint approved, reprint in production, reprint dispatched, reprint received, cancelled (only where allowed by existing policy)

### Status transition rules

- A transition must be performed by an authorized role and must validate the current status.
- Invalid transitions must be rejected by the backend, not merely hidden in the UI.
- Each transition records actor, timestamp, prior status, new status, and any required note/reference.
- Corrections and reprints must preserve the original card's history. Do not erase prior production or delivery events.
- Reprint policy and authorization must follow the approved PRS/owner ruling. Do not assume every role can approve a reprint.
- Do not allow a user to mark a card received without the required receipt details and permission.
- Use idempotency or equivalent safeguards to prevent duplicate receipt or dispatch events on retries.

## 4. Student Tracking Card

The student list should reuse the approved prototype's card/list layout. Each row or card should show, where permitted and supported by the approved design:

- Student photograph or approved photo placeholder
- Student name
- Admission number / student identifier
- Class and section
- Project / school context
- Data completion state
- Photo state
- Proof / approval state
- Production state
- Dispatch / delivery state
- School receipt state
- Current overall tracking status
- Available role-authorized actions

Selecting a student opens the approved student detail view and tracking timeline.

### Sorting and filtering

Implement approved prototype controls. At minimum, support the following data filters if included in approved scope:
- School and project
- Class and section
- Data completeness
- Photo status
- Proof status
- Production status
- Dispatch status
- Delivery / receipt status
- Exception / reprint status

If the approved requirement is to prioritize incomplete records, sort incomplete records first, then by the approved completeness priority, and show completed records alphabetically. Do not introduce a new “priority” business field unless approved.

## 5. Student Timeline / Audit History

Each student card must show a chronological, auditable timeline. Events should include, when applicable:

- Data record created / first data received
- Data edited or corrected
- Photo added or replaced
- Data verified
- Proof generated
- Proof viewed / approved / correction requested
- Card released for printing
- Production started
- Printing completed
- Quality check passed / failed
- Packed or assigned to batch
- Dispatch created
- Shipment dispatched
- Shipment delivered to school
- Receipt confirmed by school
- Missing / damaged card reported
- Reprint requested / approved / rejected
- Reprint production and delivery events

Each event should store:
- Event ID
- Student/card ID
- Project ID and school/tenant ID
- Related batch, shipment, or reprint ID, when applicable
- Event type
- Previous and resulting status, when applicable
- Actor ID and actor role
- Server timestamp (store consistently, display in configured local timezone)
- Notes or reason, where required
- Source channel/device or request correlation ID, where available and approved

Timeline entries must not be editable or deletable by ordinary application users. Corrections should create a new event.

## 6. Batch, Shipment, and Partial Delivery Model

Use existing entities if present. Otherwise propose a schema before implementing, and align it with the approved PostgreSQL architecture.

The data model must support:
- A project containing many student cards
- A production batch containing a selected subset of cards
- A shipment containing one or more batches or selected card quantities, according to the approved business model
- Partial dispatch and partial delivery
- School receipt confirmation for received quantities/cards
- Outstanding cards remaining pending
- Exceptions and reconciliation between expected, printed, dispatched, delivered, and received quantities

### Reconciliation

For every batch/shipment, display counts where the approved UI supports them:
- Expected
- Printing queued
- Printing in progress
- Printed and QC passed
- Dispatched
- Delivered
- Receipt confirmed
- Outstanding
- Exception / damaged / missing

Backend validation must prevent confirmed receipt quantities from exceeding dispatched quantities, and prevent duplicate card assignment to incompatible active shipments. Handle split shipments and reprints through explicit relations rather than overwriting original records.

## 7. School Delivery and Receipt Confirmation

When cards reach the school, an authorized school role must confirm receipt.

Receipt confirmation should capture:
- School/project
- Shipment or delivery reference
- Confirmed cards or quantities, preferably student/card-level when feasible and required
- Recipient's name
- Recipient user ID when authenticated
- Recipient role
- Confirmation timestamp
- Optional remarks / discrepancy note
- Optional evidence attachment only if supported and approved by PRS
- Confirmation source (web/mobile) if supported

### Receipt behavior

- The recipient must be an authorized user for that school/project.
- If a named staff member receives on behalf of the school, capture the actual recipient name as well as the authenticated confirmer where they differ.
- Support partial receipt and discrepancy reporting.
- Cards not included in the confirmed receipt remain outstanding.
- Receipt confirmation should update the relevant card tracking view, shipment reconciliation, and dashboard through the backend's authoritative state.
- Notify relevant roles only through approved notification channels and existing notification policy.
- Never expose another school's student or shipment data.

## 8. Role-Based Access and Tenant Isolation

Read and apply the current EdumID role/permission matrix. Do not infer permissions from this document or turn view-only roles into editors.

Feature access must be checked at both API and UI levels:
- Super Admin / Owner: only the global access explicitly defined by current policy
- Vendor / Main Vendor: own authorized project/order tracking and production/dispatch actions only
- Sub Vendor: only assigned/owned clients and permitted project actions
- Principal: own school's student tracking, proof and school receipt actions allowed by PRS
- Teacher: assigned classes only; permitted student tracking and receipt actions only
- Production Manager: assigned production, QC, packing, and dispatch functions
- Machine Operator / PM staff: only assigned work and status actions
- Photographer / Data Collector: assigned data/photo collection and permitted correction actions
- Designer / Pre-Press: design and proof work only as authorized
- Accountant: financial access only; no tracking write permissions unless explicitly approved
- Student / Parent: only their own linked student/card tracking information, with guardian/student access rules from PRS

**Important:** These are role categories, not a replacement permission matrix. Hermes must map each action to the approved role permissions. Any missing or conflicting permission requires a documented decision; do not blanket-restrict necessary users or grant broad write access.

## 9. Backend/API Requirements

Inspect existing API conventions and reuse established routes, DTOs, authentication, tenancy, error handling, and pagination. Do not create duplicate endpoints where an equivalent approved endpoint exists.

Required capabilities:
- Fetch tracking list with server-side filters, sorting, and pagination
- Fetch one student's tracking summary and timeline
- Fetch project/school tracking KPIs
- Update lifecycle status through authorized transition commands
- Create and reconcile production batches
- Create and update shipment / dispatch records
- Confirm school receipt, including partial receipt and discrepancy
- Report missing or damaged cards
- Submit, review, and track reprint requests according to approved policy
- Fetch audit history and exception queues

API requirements:
- Authentication and role/tenant authorization on every protected route
- Server-side validation of status transitions and quantity reconciliation
- Consistent error response format
- Pagination and bounded query sizes
- Transactional writes for status plus audit event
- Duplicate request protection for dispatch and receipt actions
- No trusting client-provided tenant IDs or role claims without server validation
- Avoid returning unnecessary student/guardian PII
- Use the existing API contract and naming conventions; report any proposed new route before introducing it if the contract is not established

## 10. Database / Data Integrity

Use the approved PostgreSQL architecture and existing schema conventions.

Potential logical records (reuse existing entities where possible):
- Student / student-card record
- Project and school/tenant
- Card status history / tracking event
- Production batch and batch-card relation
- Quality-control record
- Shipment / dispatch
- Shipment-card relation
- School receipt confirmation / receipt-card relation
- Delivery discrepancy / exception
- Reprint request and reprint lifecycle

Data integrity expectations:
- Foreign keys and tenant-consistent relationships
- Valid status enums or constrained values
- Unique identifiers for card, batch, shipment, and event
- Transactional status updates and audit logging
- No destructive overwrite of previous shipment or reprint history
- Appropriate indexes for project, school, class, student, current status, batch, and shipment filters
- Migration scripts with rollback/repair plan consistent with repository practices
- No production migration or data modification without required authorization

## 11. UI / UX Fidelity

- Use the existing approved prototype and design artifacts as the visual source of truth.
- Keep the correct role-specific navigation and screen access.
- Reuse established EdumID components, typography, spacing, color tokens, forms, tables, status badges, and responsive behavior.
- Do not build a generic dashboard that merely resembles the prototype.
- Do not use static/mock data in a live workflow unless clearly labeled as sample/demo and permitted.
- Ensure loading, empty, error, permission-denied, offline/retry, and success states are designed and tested.
- Provide clear status labels and distinguish “Delivered to school” from “Receipt confirmed by school.”
- Keep controls disabled only when the action is genuinely unavailable under approved rules; explain why where the prototype supports it.
- Verify web and mobile layouts separately against their respective approved prototypes.

## 12. Notifications

Use only approved EdumID notification channels and templates.

Potential event notifications, subject to existing policy:
- Data correction needed
- Proof awaiting approval
- Printing started / completed
- Dispatch created
- Shipment delivered to school
- School receipt confirmed
- Missing/damaged discrepancy
- Reprint status change

Notifications must not disclose sensitive student information in SMS, push, or other channels beyond approved content. Prevent duplicate notifications on retries and preserve notification delivery status where the platform supports it.

## 13. Acceptance Tests

Hermes must create or update automated tests and perform appropriate end-to-end verification for the following.

### A. Student lifecycle
- A student record can progress through the permitted data, proof, production, and delivery stages.
- Incomplete data cannot be falsely marked verified or released for print.
- Invalid status transitions are rejected by the backend.
- Every successful transition creates an audit event with actor and timestamp.

### B. Partial shipment
- A subset of cards can be dispatched and delivered.
- Only cards in the confirmed shipment/receipt become received.
- Cards not dispatched remain outstanding.
- Counts reconcile across expected, printed, dispatched, delivered, and received.
- Duplicate receipt requests do not double-count cards.

### C. School receipt
- Authorized Principal/staff can confirm receipt within their tenant and approved scope.
- Unauthorized roles cannot confirm receipt.
- Actual recipient name and authenticated confirmer are captured correctly.
- Partial receipt and discrepancy remarks are supported where approved.
- “Delivered” and “Receipt confirmed” remain distinct states.

### D. Tenant and role security
- Principal A cannot view or modify School B data.
- Teacher sees only assigned classes.
- Vendor and Sub Vendor access is limited to approved assignments.
- Accountant and view-only roles cannot invoke unauthorized write APIs.
- UI hiding alone is not treated as authorization; direct API calls are tested.

### E. Reprint and exception handling
- Missing or damaged card can be recorded without erasing original history.
- Reprint request follows the approved requester and approver rules.
- Reprint production and delivery are separately tracked.
- Unauthorized reprint approval or production release is blocked.

### F. UI and build
- Web and mobile screens match approved prototypes and role flows.
- No dead buttons, placeholder actions, unexplained disabled controls, or mock-only success paths.
- Loading, empty, error, validation, and success states work.
- Build, static analysis, unit tests, integration tests, and E2E tests pass as applicable.
- Test results and any known failures are documented with evidence.

## 14. Required Hermes Deliverables

Before implementation:
1. Prototype/source-of-truth file paths and version identified
2. Existing feature inventory
3. Role/action permission map referencing the approved matrix
4. Existing API and database entity map
5. Gap list: implemented, incomplete, broken, missing, conflict, and blocked
6. Implementation plan limited to approved scope

After implementation:
1. Files changed and concise change summary
2. Screens verified against prototype, with evidence or screenshots where tooling permits
3. API endpoints and authorization checks verified
4. Database migrations and integrity checks
5. Test inventory with pass/fail and commands/results
6. End-to-end scenarios verified
7. Known issues and blockers
8. Confirmation that no unauthorized phase, deployment, or unrelated scope was started
9. Commit/deployment status, only if permitted and actually performed

## 15. Completion Gate

Do not report “complete” unless:
- Prototype fidelity has been checked
- Approved role permissions are enforced at API and UI
- Student, batch, shipment, partial delivery, and receipt states reconcile correctly
- Audit history is preserved
- Reprint and exception paths follow approved policy
- Automated tests and build checks are run and results reported
- End-to-end verification is supported by evidence
- Remaining failures, blockers, and unimplemented items are clearly listed

If any requirement is ambiguous or conflicts with approved EdumID documentation, stop that portion, provide the exact conflict and source references, and request an owner ruling. Continue only with non-conflicting authorized work.
