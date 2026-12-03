# EDUMID — MASTER PRS (FINAL DEVELOPER HANDOFF)

> SOURCE: `1794173441-EdumID-Final-Developer-Handoff-PRS.docx` (Final Developer Handoff PRS).
> Converted to Markdown for the EdumID agent knowledge base.

---

# EdumID – Final Developer Handoff PRS

Prepared for SHRI ENTERPRISES · Final edition, 3 November 2026 · Built from the PRS v1.0 draft (31 Oct 2026) and the owner's 87 approved decisions (1 Nov 2026)

## Start here: the document on one page

All 87 conflicts in the PRS draft now have an owner decision, so most of EdumID is ready to build; several items still need an input before their module starts.

### Where each part stands

| Status | What it covers | Where to look |
| --- | --- | --- |
| Ready to build | Every approved decision except the items below: roles, vendor onboarding, students, photos, proofs, orders, production, delivery, complaints, security, payments and commission | Part 3, then sections 4 and 5 |
| Developer must propose first | Database choice (C4), mobile framework (C5), AI retry limits and quality thresholds (C20, C29), backup feasibility and cost (C58) | Section 6 |
| Needs professional validation | GST invoicing and settlement design (C8, C50, C77–C79, C86), the retail subsidiary's registration (C67, C79), retention schedules (C33, C40, C64) | Section 6 |
| Needs a contract step | SOW amendment bringing physical printing and logistics into scope (C19, C32, C74) | Section 6 |
| Needs numbers set by Super Admin | Advance percentage, refund limits, commission maximums, wallet and credit limits, SLA timings | Section 6 |

### The ten rules that matter most
- The backend enforces tenant and role scope on every request; hiding buttons is never enough (sections 2.3, 5.6).
- Quote acceptance, Print Order confirmation, production release and printing start are four separate steps with separate permissions (C13, C18).
- Only the Production Manager starts printing and marks an order Ready for Dispatch (C13, C46).
- Processed photos are 1:1 square, originals are never altered, and only approved photos reach student records (C3, C20, C29).
- Soft delete keeps student data but erases the photo; only Super Admin deletes a student permanently (C6, C39).
- The Principal approves proofs by default, and every revised proof needs fresh approval (C36).
- Default terms are 50% advance before production and 50% balance before dispatch; only server-verified payments count (C82, C87).
- Every public eCommerce order goes to the Default Main Vendor retail subsidiary, which is the seller of record (C67, C79).
- Access tokens last 15 minutes; Principal, Teacher and School Staff stay signed in for 365 days; MFA is mandatory for Super Admin, Main Vendor and Vendor Admin (C60, C61).
- Every sensitive action is audited, and an issued invoice is never overwritten (C8, C59).

### Which part to read first

| If you are | Read first | Then |
| --- | --- | --- |
| A backend developer | Sections 2.3, 5.2, 5.6, then 3.1, 3.5, 3.9 | Sections 3.3, 3.7, 3.10, 3.11 |
| A frontend or mobile developer | Sections 5.1, 5.3, 5.7, then 3.2, 3.5 | Sections 3.6, 3.8 |
| QA | Section 8, then section 4 | The row in Part 3 for each test you write |
| Project manager | This page, sections 6 and 7 | Section 4 for scope changes |
| Owner or accountant | This page, section 6 | Sections 3.10 and 3.11 for money flow |

### How the tags in this document work

Every rule carries a decision number such as C36. Search for it here, and in the original ChatGPT review export for the options that were offered. Terms you may not know are explained in the glossary in section 10.

Part C (sections 13–25) carries the full module-level specification from the draft, corrected to the decisions: sign-up and sessions, every module, the Android app, the public site, the data model, the numbered business rules with their final standing, workflows with failure paths, the web API, validation, the print engine and the current-code gaps.

## 1. Purpose, precedence and how to read this document

This document is the single authoritative reference for developers, QA and project managers building EdumID. It merges the baseline requirements of the PRS v1.0 draft with the 89 decisions the owner approved while resolving conflicts in that draft.

Precedence rule. When two statements disagree, apply them in this order:
- An approved decision in Part 3 of this document.
- A requirement marked Confirmed in the PRS v1.0 draft that no approved decision touches.
- A requirement marked Recommended in the draft, only where nothing above contradicts it. Treat it as a default that can be changed, not as client-approved.
- Anything marked Pending. Developers must not guess; ask the owner.

Status labels used here

| Label | Meaning |
| --- | --- |
| Approved | Owner decision recorded in the 87-decision review. Implement as written. |
| Confirmed | Stated in the SOW, Web Flow, App Flow or client answers in the draft. |
| Recommended | Engineering guidance from the draft; not yet owner-approved. |
| Developer to recommend | Owner delegated the choice; the developer must submit a written comparison and get approval before building. |
| Needs validation | Depends on a legal, GST or accounting professional confirming the design before production. |

Two cautions. First, the draft describes both the current code and the desired behaviour; where it describes current code, that is a gap to close, not a requirement. Second, the SOW performance numbers are acceptance targets, not measured results.

Scope of this record. Part 3 records, for every decision, the question that was in conflict and the final rule. The full list of options that were offered for each conflict remains in the original review export (ChatGPT "EdumID Document-Review", 1 Nov 2026). The review thread labelled one reprint decision "Conflict 24" a second time; this register uses the heading numbers, so that decision appears once as C25.

## 2. Product summary

EdumID is a multi-tenant Variable Data Printing (VDP) platform for school ID cards, certificates, marksheets, lanyards, diaries, yearbooks and similar products. It connects public ordering and design with bulk back-office production, physical printing and delivery.

Success metric (SOW). Public orders must reach the correct vendor dashboard as production-ready projects with zero manual data re-entry. The handoff carries customer identity, selected product and configuration, design JSON, variable-data file and payment state.

### 2.1 Surfaces

| Surface | Address / platform | Users |
| --- | --- | --- |
| Public website and shared designer | www.edumid.com | Public guests, registered public users |
| Super Admin portal | admin.edumid.com | Super Admin, Admin staff |
| Vendor portal | vendor.edumid.com | Main Vendor, Sub Vendor, vendor staff, Production Manager |
| Client portal | client.edumid.com | School or company client users |
| Android app | Play Store | Principal, Teacher, Student, school Staff, vendor field staff, Sales Person, vendor admins (see C73) |

### 2.2 Hierarchy and ownership
- Super Admin → Main Vendor → Sub Vendor. A Sub Vendor cannot create further Sub Vendors. Production Managers sit beside this tree.
- Platform ownership: one Primary Owner plus multiple Super Admins (C1).
- Each client has one owning Vendor and a separate servicing Vendor (C53).
- Vendor codes are system-generated, start at mID1008, increase by one and are never reused. School codes are typed by the School Admin, normalised on the server and unique across all schools.
- Every campus is an independent school with its own School Code (C22).

ownership and visibility · 5 levels

A Main Vendor can view but not change its Sub Vendors' records. Super Admin assigns Production Managers, who see only the vendors they are assigned to.

### 2.3 Design principles that apply to every module
- Tenant isolation in the backend. Every query and mutation is scoped to the authenticated identity and its server-side relationships. Hiding buttons is never enough. Never trust client-supplied school, vendor or client IDs or headers.
- Visibility is not ownership. A Main Vendor may view Sub Vendor records for fulfilment but does not own or control them.
- Separate steps. Proof approval, quote acceptance, Print Order confirmation, production release and printing start are different steps with different permissions and audit records.
- Roles are permission bundles. Role plus tenant, client, project, class or assignment scope decides each action.
- History is preserved. Approved templates and printed data are versioned, not overwritten. Issued invoices are never silently overwritten.
- Separate state machines for Project, Quote, Print Order, Production Job and Student. Do not use one shared status field.

### 2.4 Technology (from the draft; database and mobile framework are open)

| Layer | Choice | Status |
| --- | --- | --- |
| Public frontend | Next.js 15, React, Tailwind CSS, Fabric.js 6 | Confirmed |
| Backend | Node.js with NestJS | Confirmed |
| Database | PostgreSQL, MongoDB or hybrid | Developer to recommend (C4) |
| Mobile | Flutter, Kotlin, React Native or other | Developer to recommend (C5) |
| Queue | Redis with BullMQ | Approved for AI photo jobs (C20) |
| File storage | AWS S3 or DigitalOcean Spaces, private by default, signed temporary URLs | Confirmed |
| PDF | Puppeteer cluster (16 workers) with PDF-lib, asynchronous render jobs | Confirmed |
| AI | InsightFace buffalo_l (faces); Rembg u2net and u2net_human (background) with automatic failover; self-hosted | Confirmed |
| Payments | Razorpay with server-verified webhooks | Confirmed |
| Messaging | WhatsApp Business API, SMTP or SendGrid or SES, Twilio or MSG91, FCM | Credentials from client |
| Hosting | Hostinger KVM2 VPS, Cloudflare | Confirmed |

## 3. Approved decision register (89 decisions)

Each row gives the decision number, the topic that was in conflict, and the final rule. Where a later decision replaced an earlier one, the replaced decision is named.

### 3.1 Accounts, vendors and roles (C1–C2, C11–C16, C22–C23, C28, C90)

In plain words: who can sign up, who approves them, and who can see or change whose data. The platform has one owner, several Super Admins, vendors beneath them, and schools that belong to exactly one vendor.

Developers must:
- Build vendor sign-up as two stages: the linked Main Vendor approves, then Super Admin assigns the final role. The applicant has no access until both are done.
- Resolve role and tenant on the server; never trust a role, school or vendor ID sent by the client.
- Make Main Vendor access to Sub Vendor data view-only, with edit or delete only through Super Admin.
- Build school roles as Principal, Teacher and Staff, with Principal-defined custom Staff roles that can never exceed Principal authority.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C1 | Super Admin structure | One Primary Owner with ultimate ownership, plus multiple Super Admins. Only the Primary Owner appoints or removes Super Admins. Super Admins manage platform operations within their authorised scope. |
| C2 | Vendor registration role | New applicants enter as Pending Sub Vendor Applicants. A valid Vendor Code links the applicant to that Main Vendor. No code routes to the configurable Default Vendor queue. The linked Main Vendor can approve; Super Admin can override. Super Admin assigns the final role (Main Vendor or Sub Vendor). Pending applicants have no access to protected data. Entering a code does not make someone an active Sub Vendor. See also C41, C52. |
| C11 | Main Vendor access to Sub Vendor data | Previously confirmed and kept: Main Vendor views Sub Vendor project data within its permitted scope, view-only; edit or delete needs Super Admin approval. Sub Vendors cannot see the Main Vendor's direct clients or other Sub Vendors' data. |
| C12 | Production Manager assignment | Previously confirmed and kept: assignment is at vendor level, covering all that vendor's projects, with optional narrowing. Super Admin and authorised Main Vendors assign within their scope. See C47. |
| C13 | Who releases and who starts printing | Combined A + C. Vendor or authorised Vendor Admin releases the order to production. Production Manager verifies files, quantities and specifications, and moves the batch to Queued for Print. Only the Production Manager starts printing. Print Operators assist but cannot independently start a print job. All actions are audited. |
| C14 | Vendor field executives | Vendor-side role, limited to assigned schools and projects. Collects student details and photos and corrects data during collection, subject to field permissions. No proof approval, payment management, order changes or access to other vendors' clients. No permanent student deletion. All submissions and changes are logged. |
| C15 | Staff roles and platform access | Field Photographer / Data Collector: mobile only. Designer / Pre-Press: web only. Production Manager / Machine Operator: web or tablet. Accountant / Billing Clerk: web and mobile (mobile subject to an approved design prototype). Full matrix in C73. **Amended by D-ACCOUNTANT-MOBILE (owner, 3 Dec 2026)** — previously "web only"; web console remains supported, mobile permitted after an approved prototype. |
| C16 | Attendance | Class Teacher marks daily attendance for assigned classes. Subject Teacher marks only assigned subject periods when period-wise attendance is enabled. Principal views school-wide attendance and performs audited overrides. Unassigned Teachers have no roster or attendance access. Override records timestamp, previous value, new value and reason. Restated as C34. |
| C22 | School branches | Every campus is an independent school with its own School Code, separate students, teachers, attendance, projects and administration. No parent organisation, no shared student database, no automatic cross-campus access, no consolidated billing by default. |
| C23 | School-side roles | Principal, Vice Principal (C88), School Coordinator (C89), Teacher and Staff. All other functions (accounts, office, transport, security) are configured under Staff. Principal can create custom Staff roles and assign modules and permissions. Custom roles cannot gain Principal authority or bypass platform or vendor permissions. Vice Principal and School Coordinator are campus-scoped and subordinate to the Principal; neither exceeds Principal, vendor or platform permissions. **Amended by D-020 (owner, 26 Nov 2026)** — previously "Only Principal, Teacher and Staff"; Vice Principal + School Coordinator added (recorded as ADR-005). **Formal §26 change-control update logged in §11 change log.** |
| C28 | Student-data visibility | Principal: all school students. Vice Principal (C88): all students of their campus, for delegated duties, no bulk export without Principal/audit. School Coordinator (C89): coordination-scope identifiers only (class/section, vendor, order, log references), no sensitive fields by default. Teacher: assigned classes only. Accountant: minimum identifiers for billing only. Office Staff: only when the Principal grants it. Transport Staff: transport-related fields only. Other Staff: none by default. Vendor and Sub Vendor ownership boundaries stay. Server-side enforcement is mandatory; exports and bulk downloads need explicit permission and audit. |
| C88 | Vice Principal role (D-020) | A campus-scoped **deputy to the Principal**. May be delegated by the Principal to: approve/reject design proofs (C36) on the Principal's behalf, oversee and override attendance (C16, audited), triage and progress school-level complaints (C37/C44), and coordinate delivery receipt (C26). May **not**: permanently delete students (C6), transfer vendor ownership (C53), deactivate the school (C63), suspend the Principal or a Super Admin (C66), or approve reprints beyond limits the Principal sets. Every delegated action is audited and attributable to the Vice Principal. Cannot exceed Principal, vendor or platform permissions. Appointment/change follows an audited handover (§19.2). |
| C89 | School Coordinator role (D-020) | A campus-scoped **operational coordination** role. Coordinates across classes/sections, vendors and activity logs; edit-scope only within what the Principal grants. May **not**: approve proofs as final sign-off, permanently delete records, override attendance beyond correction requests, or exercise any Principal authority. Cannot exceed Principal, vendor or platform permissions; all actions audited. Configured and assigned by the Principal (C23). |
| C90 | Access control — RBAC, ABAC and custom roles | **Role-Based (RBAC):** every user's permissions derive from their role (C23/C88/C89). **Attribute-Based (ABAC):** a role grant applies only when its attribute conditions hold — campus scope (ADR-004), class/section scope (C28), session cap (C61), step-up re-auth (C59), audit-all (C59, mandatory). **Effective access = role grant ∩ attribute conditions**; a condition narrows, never widens, a grant. Enforcement is server-side; the UI is configuration only. **Per-user exceptions:** the Principal may override a single user's permissions/conditions without changing the whole role; every exception is audited (C59). **Custom roles (C23):** the Principal may define named custom **Staff-tier** roles and assign modules/permissions, but a custom role can **never gain Principal authority** — soft-delete (C6), permanent delete, manage-users (C62/C66) and access-policy edit are excluded. **Platform side (§14.15):** an Admin may build custom roles for own-scope staff but cannot grant more than their own permissions (**BR-012**); the four core roles (Super Admin, Admin, Vendor, Sub Vendor) are fixed and non-editable. |

### 3.2 Student data, deletion and photos (C3, C6–C7, C20, C24, C29)

In plain words: how a student record is edited, locked and deleted, and how photos move through AI processing before they appear on a card.

Developers must:
- Store every processed photo as a 1:1 square and keep the original untouched in separate storage.
- Implement the five edit stages: collection, Verify & Lock, proof changes by request, order lock, production lock.
- Run AI in a queue, one photo at a time, and send uncertain results to Needs Review instead of applying them.
- Make Teacher edits obey Form Settings and field-level permissions, with Admission Number protected.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C3 | Photo crop ratio | All processed student photos are 1:1 square, for uploaded and camera-captured photos. Original files may be retained separately; the processed output is square. |
| C6 | Student deletion (revised) | Teacher soft-deletes within assigned classes; Principal soft-deletes any student in the school; Sub Vendor and Main Vendor soft-delete within authorised scope. Soft delete keeps student data, attendance and order history but permanently deletes the student's photo. Only Super Admin permanently deletes a student, platform-wide. Deleted students do not appear in active class lists, counts or new print batches. All deletions are audited. This replaced the first version of C6, which let vendors delete permanently. See C39. |
| C7 | Student editing and locking | Staged: Data Collection is editable; Teacher Verify & Lock stops normal editing; during proof generation and approval, changes need a change request and a revised proof; Print Order confirmation locks quantities, products and billing terms; once production starts, changes only through the controlled correction or reprint workflow. |
| C20 | AI photo processing architecture | Asynchronous processing with Redis and BullMQ. Uploads never wait for AI. Jobs run in the background, preferably in scheduled off-peak hours. Statuses: Queued, Processing, Success, Failed, Needs Review. Originals untouched. Failed photos retry individually without stopping the batch. Processed photos need review before being applied to student records. Retry limits and quality thresholds are for the developer to recommend. |
| C24 | Teacher editing | Teachers add students only to assigned classes and edit only fields allowed by Form Settings and field-level permissions. Admission Number is protected from Teacher editing. Teachers can soft-delete only within assigned classes. Verify & Lock ends ordinary editing; later corrections use the change-request workflow. All changes audited. |
| C29 | Photo failures and manual review | Originals are never overwritten or deleted during processing. Each photo is processed independently with a recorded failure reason. Uncertain results, poor crops, no face or multiple faces go to Needs Review. Authorised users can manually correct, crop or replace photos. Failed or unapproved results never reach final student records. Attempts, corrections and approvals are recorded. |

### 3.3 Quote, proof, order, production and delivery (C8–C10, C13, C17–C18, C25–C26, C30)

In plain words: how an approved design becomes a paid order, gets printed, and reaches the school. Each hand-off is a separate step with its own owner, so nobody can skip ahead.

Developers must:
- Keep quote acceptance, Print Order confirmation, production release and printing start as four distinct actions, each audited.
- Track the Print Order status line and the production stages as two separate state machines.
- Close an order only after every quantity is delivered and every discrepancy resolved.
- Generate advance, final, partial and credit-note invoices at the triggers in C8, never overwriting an issued invoice.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C8 | Invoice timing | Advance, Final, Partial invoices and Credit Notes. Advance: when an advance is required and the Print Order is confirmed. Final: when the complete batch is packed and ready for dispatch. Partial: when an approved partial batch is ready for dispatch. Credit Note: when an adjustment or refund is approved. Issued invoices are never silently overwritten; keep history, audit logs and links between invoices, Print Orders, payments and deliveries. GST treatment needs accountant validation. See C81, C86. |
| C9 | Proof approval authority | First decision: multiple authorised school users may approve. Replaced by C36. |
| C10 | Production workflow and statuses | Print Order lifecycle: Draft → Awaiting Confirmation → Confirmed → In Production → Partially Dispatched or Dispatched → Delivered → Closed. Exception statuses: Cancelled and On Hold. Production stages are tracked separately with timestamps, responsible staff and remarks; stages a product does not need can be skipped. |
| C17 | Notifications | All 14 categories approved (listed in section 5.7), with configurable channels, role permissions and user preferences. |
| C18 | Quote acceptance and Print Order | Vendor sends the quote. An authorised school representative accepts or rejects. Acceptance locks pricing. Vendor generates and verifies the Print Order, then confirms it after checking products, quantities, configuration and billing terms. Payment eligibility is checked. Eligible orders go to the Production Manager. Quote acceptance alone never creates or releases a Print Order. |
| C25 | Reprint approval | Student request: Student → Teacher review → Principal final approval. Teacher request: Teacher → Principal. Principal may initiate and approve school-side requests. Vendor requests follow applicable school approval rules. Printing starts only after approval and production release. Reprints do not increase student count but do increase production quantity. Reason, requester, approver and charges are recorded. Production-defect replacements may be free. |
| C26 | Delivery acknowledgement | Multi-level: Production Manager records dispatch, courier and tracking; Vendor updates delivery status on confirmation; Principal confirms full or partial receipt; Teachers confirm student-wise distribution for their classes; missing, damaged or misprinted cards are reported and create linked complaints or replacement requests. The order closes only when all quantities are accounted for and discrepancies resolved. |
| C30 | Public eCommerce order routing | First decision: central Pending Assignment queue with Super Admin assigning Main Vendors. Replaced by C67 for public orders. |

### 3.4 Scope, platform and performance (C4–C5, C19, C21)

In plain words: platform-wide choices and targets. Two technology choices are deliberately left to the developer, and physical printing is now part of EdumID's own operations.

Developers must:
- Send the owner a written database comparison (C4) and mobile framework comparison (C5) before building the affected parts.
- Plan for tracking real printing, finishing and courier operations inside the software, not treating them as external.
- Build a repeatable performance test for 10,000-record PDFs and 50,000 cards a day, with a documented environment.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C4 | Database architecture | Developer's choice. The developer must submit a written comparison of MongoDB, PostgreSQL or a hybrid covering performance, workload, tenant isolation, backup and recovery, maintenance cost, Node.js and Flutter integration, and hosting cost. No database is approved until the owner approves the recommendation. |
| C5 | Android technology | Developer's choice. The developer compares Flutter, Kotlin, React Native or alternatives (Android and iOS compatibility, camera and photo processing, background services and notifications, performance, cost, scalability) and submits a recommendation for approval. No framework is approved yet. |
| C19 | Physical printing and logistics | EdumID manages physical printing and logistics as an operational service. The operating model (facilities, staff, courier arrangements, responsibility) is specified separately. See C32, C74. |
| C21 | Performance targets | About 50,000 ID cards per day. PDF generation under 8 seconds for 10,000 records with a documented test environment and output specification. PageSpeed above 90 on agreed key pages. Bulk upload and AI processing asynchronous; users keep working meanwhile; single photo or PDF failures never stop a batch. Load tests cover concurrent users, simultaneous projects, database load, queue processing and PDF generation. Results documented before acceptance. |

### 3.5 Photos, deletion and offline collection (C33, C39–C40, C42–C43, C68)

In plain words: what happens to a student's photo when the student is removed, and how phones collect data when there is no signal.

Developers must:
- On soft delete, erase the active photo, processed versions, thumbnails, caches and storage references, and make sure restore or sync can never bring them back.
- Give every offline record a unique ID, queue failed uploads, and show Pending, Syncing, Synced or Failed.
- Flag sync conflicts for review; never overwrite server data silently.
- Block rooted Android devices at login and while the app runs.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C33 | Photo retention and deletion | Original uploaded photos stay unchanged during normal AI processing. Processed photos are stored separately and applied only after approval. Active profile photos follow role-based access. After student soft deletion, the profile photo and its processed derivatives are permanently deleted; other student data is retained. Backups and temporary copies follow a documented secure-deletion and backup-expiry policy. |
| C39 | Main Vendor deletion over Sub Vendor records | The Sub Vendor owns its student records. A Main Vendor cannot soft-delete a Sub Vendor's students; it may request deletion, and Super Admin approves or performs it. A Main Vendor may soft-delete students of its own direct clients within its authorised scope. All requests, approvals and actions are audited. |
| C40 | Permanent photo deletion and backups | Delete the active photo and all processed derivatives, AI outputs, temporary files, thumbnails and cached copies. Remove photo references from records and storage indexes. Backups expire or are securely deleted on a documented schedule. Keep non-photo student data and required audit records. A deleted photo must never return through restore or synchronisation. |
| C42 | Rooted Android devices | Detect rooted devices at login and during operation. Block login and protected features with a clear message that rooted devices are unsupported. Apply equivalent checks to tampered environments where technically supported. Log security events without exposing detection details. No normal-user bypass. |
| C43 | Offline data collection | Field Executives and authorised Teachers collect permitted data offline. Details and photos are stored securely on the device. Each offline record gets a unique ID to prevent duplicates on sync. Upload is automatic or manual when connectivity returns. Sync conflicts are flagged for review, never silently overwritten. Failed uploads stay queued. Users see Pending, Syncing, Synced and Failed. Local data is removed securely after server confirmation, subject to retention rules. |
| C68 | Offline synchronisation | Records and photos are kept in encrypted local storage. Unique IDs prevent duplicates. Sync starts automatically on reconnect, failed uploads retry automatically, manual sync is available, conflicting changes are flagged, and server data is never silently overwritten. Temporary local copies are removed securely after confirmation. Data stays protected if the app closes or the device is lost. |

### 3.6 Proof approval, roles and onboarding (C32, C34–C36, C41, C52–C54)

In plain words: who approves proofs, how new vendors are admitted, and how clients and staff are owned and created.

Developers must:
- Make the Principal the default proof approver with a delegation option; record user, role, timestamp and proof version on every approval.
- Keep Vendor Field Executive and School Staff as two unrelated roles with separate permissions.
- Store an owning Vendor and a servicing Vendor on every client; only Super Admin can transfer ownership.
- Let only Super Admin set the Default Vendor, and apply a change to new registrations only.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C32 | Physical printing scope | Physical printing and logistics are officially inside EdumID's operational scope. The SOW and PRS must be updated. Facilities, staffing, courier arrangements and responsibility allocation are specified separately. See C74. |
| C34 | Attendance permissions | Same rules as C16: Class Teacher daily, Subject Teacher per period when enabled, Principal read access plus exceptional corrections and unlocks, every override recorded with timestamp, previous state, new state and reason, unassigned Teachers blocked. |
| C35 | Field Executive and Staff separation | Vendor Field Executive is a vendor-side mobile role restricted to assigned schools and projects. School Staff is a separate school-side role created and managed by the Principal with configurable permissions. Field Executives do not automatically receive School Staff permissions. |
| C36 | Proof approval authority (final) | The Principal is the default final school-wide approver and may delegate final approval to selected school users. Teachers verify student information and review proofs for their own classes but cannot approve the complete school proof unless delegated. Every approval records user, role, timestamp and proof version. Every revised proof needs fresh approval. This replaced C9. |
| C41 | Vendor approval and activation | Applicant submits; the system validates the Vendor Code; the linked Main Vendor approves or rejects; Super Admin assigns the final role; the account activates only after approval and role assignment. Super Admin can override. No protected access before activation. |
| C52 | Default Vendor management | Only Super Admin configures or changes the Default Vendor. Applicants without a valid code enter its pending queue. A change affects only new registrations; existing applicants stay with their original Default Vendor until Super Admin reassigns them, with audit. Existing projects and data do not transfer automatically. |
| C53 | Client ownership and servicing Vendor | Each client has one recorded owning Vendor and a separate servicing Vendor. Ownership transfer needs Super Admin approval. All ownership and servicing changes are audited. Main Vendor and Sub Vendor visibility limits are unchanged. |
| C54 | Vendor staff accounts | Super Admin creates and manages internal EdumID staff and Admin accounts. A Main Vendor creates and manages its own Vendor staff. A Sub Vendor is a single-user account in the initial release; multi-user Sub Vendor access can be added later with explicit permission. Vendor staff are limited to their Vendor's data and modules. All changes audited. |

### 3.7 Production, dispatch and reprints (C31, C38, C45–C47, C57)

In plain words: what happens on the factory floor, who may move a job forward, and who pays when something has to be redone.

Developers must:
- Require a recorded QC disposition (Rework, Reprint, Scrap or Hold) for every failure, with evidence and quantity.
- Let operators update only the stages they are assigned, and let only an authorised Production Manager mark Ready for Dispatch.
- Apply the reprint cost table in C38, and hold charges until responsibility is established.
- Revoke a Production Manager's access immediately on removal and force transfer of their active jobs.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C31 | QC failure disposition | The Production Manager or an authorised QC Inspector records the failure with reason, affected quantity, evidence and responsible stage. The disposition must be Rework, Reprint, Scrap or Hold. The Production Manager authorises operational rework; reprint cost and billing follow the reprint policy (C38). Failed quantities cannot be marked completed or dispatched. Every QC decision and quantity adjustment is audited. |
| C38 | Reprint charges | Printing or production defect: free replacement for the school. EdumID, Vendor or Sub Vendor mistake: the responsible operational party. School or Teacher data error after proof approval: the school. Lost or damaged card, changed photo or duplicate request: school or student. Courier damage or loss: EdumID or the logistics party responsible. Responsibility unclear: hold for investigation and do not finalise charges. Record reason, quantity, requester and approver; include free replacements in reports; track customer billing separately from internal cost liability. |
| C45 | Finishing-stage permissions | The Production Manager assigns operators to each stage (lamination, cutting, assembly, packing). Operators start and complete only their allocated stages and record start time, completion time, quantity, remarks and wastage. The Production Manager monitors all stages for the assigned vendor, verifies completion and handles exceptions. Unassigned operators cannot update stages. All actions audited. |
| C46 | Final dispatch authority | The Production Manager verifies QC approval, packed quantity and dispatch documents. Only an authorised Production Manager marks an order Ready for Dispatch. Authorised dispatch staff record courier, tracking number, dispatch date and parcel details. The Vendor receives notifications and can monitor tracking. Partial dispatch records dispatched and pending quantities separately. Failed, held or unapproved quantities cannot be dispatched. |
| C47 | Production Manager assignment | Super Admin can assign or remove Production Managers for any vendor. An authorised Main Vendor can do so within its hierarchy. Access lasts only while the assignment is active; removal or reassignment revokes access immediately. History, QC records and audit logs stay intact. Active jobs must be transferred to another authorised Production Manager. Every assignment, removal and transfer is audited. |
| C57 | Reprint pricing | Super Admin sets platform default rates and pricing rules. A Main Vendor sets its own rates within Super Admin limits. A Sub Vendor uses its Main Vendor's approved rates. The school must be told the charge and reason before confirming a billable reprint. Verified production defects and operational mistakes are not charged to the school. Approvals, rate changes and adjustments are audited. |

### 3.8 Complaints, task visibility and notification channels (C37, C44, C51, C55–C56)

In plain words: how problems are raised, tracked and closed, what schools can see of vendor work, and how people are notified.

Developers must:
- Build complaint categories with configurable response and resolution deadlines, reminders and automatic escalation.
- Show schools milestones and their own pending actions only; keep vendor tasks, staff assignments and notes hidden by backend rules.
- Send in-app notifications for every event, and email, SMS or WhatsApp by event type and user preference.
- Allow complaint reopening for 7 days after resolution, then require Super Admin approval.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C37 | Complaint resolution and closure | Any authorised user raises complaints within their access scope. Complaints are assigned to the responsible Vendor, Sub Vendor or operational department. Assigned staff investigate, update progress and submit resolutions. The complainant or an authorised school representative confirms resolution. The Principal closes school-level complaints; Super Admin can override or close escalated platform-wide complaints. All actions, evidence, remarks and status changes audited. |
| C44 | Complaint SLA | Each category has configurable response and resolution deadlines. Priorities: Critical, High, Medium, Low. Reminders go out before deadlines. Overdue complaints escalate automatically to the responsible Vendor Manager or Super Admin. SLA timers pause only for formally recorded reasons such as awaiting customer information. Reports show response time, resolution time, overdue status and escalation history. |
| C51 | Client visibility of internal tasks | The Principal and authorised school users see project milestones, progress and pending actions that need them. Internal Vendor tasks, staff assignments, discussions and confidential notes stay hidden. Main Vendor and Sub Vendor see internal tasks per permissions; Super Admin sees everything. The backend enforces this. |
| C55 | Notification channels | In-app is mandatory for all supported events. Email covers approvals, proofs, quotes, invoices, payments, complaints and account events. SMS covers OTPs, critical security alerts, urgent approvals and delivery updates. WhatsApp is optional, subject to integration and user consent. Support user preferences, role permissions, delivery logs and configurable retries. |
| C56 | Complaint reopening | Default window is 7 calendar days after resolution. The complainant or an authorised school representative can request reopening in that period; after 7 days Super Admin approval is required. Original history and SLA records stay intact. Reopening reason, requester, timestamp and decision are recorded and assigned teams are notified. |

### 3.9 Security, sessions and account lifecycle (C58–C66)

In plain words: how the system stays safe, recoverable and under control, and what happens when a school or user must be paused or removed.

Developers must:
- Meet backup targets of RPO 15 minutes and RTO 4 hours, with monthly restore tests.
- Issue 15-minute access tokens with rotating refresh tokens, and revoke sessions on password change, suspension or role change.
- Enforce MFA by role and keep every suspension, deactivation and deletion audited with a recorded reason.
- Keep suspension (temporary, restorable) and deactivation (Super Admin only, data preserved) as separate flows.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C58 | Backup and disaster recovery | Full backup daily, incremental backups more often. RPO maximum 15 minutes; RTO within 4 hours. Daily backups kept 30 days, monthly backups 12 months. Backups are encrypted, off-site and in a separate location or account. Restore tests monthly. The plan covers the database, student photos, PDFs, designs and production records. Backup access is restricted and audited. The developer validates feasibility and cost before building. |
| C59 | Security and encryption | HTTPS/TLS for all traffic. Encryption at rest for sensitive database fields and stored files. Strong password hashing, never reversible encryption. Secure token generation, storage, expiry and revocation. Keys and secrets kept apart from source code and database records. Backend-enforced role permissions and vendor/school isolation. Audit logging for sensitive operations. Security testing before launch and periodically after. |
| C60 | Multi-factor authentication | Mandatory for Super Admins, Main Vendors and Vendor Admins. Optional or configurable for Sub Vendors and other vendor staff. Available to Principals and school administrators. Methods: authenticator apps and email OTP; SMS OTP may be added. Recovery codes or authorised recovery are required. Enrolment, changes, failed attempts and recovery are audited. Trusted devices have configurable expiry and revocation. |
| C61 | Login sessions | A 365-day persistent login applies only to Principal, Teacher and School Staff. Parent, Student, Main Vendor and Sub Vendor have separate policies. Access token lasts 15 minutes and refreshes automatically in the background; refresh tokens are stored securely and rotated. Password change, account suspension, role change, security incident or manual logout revokes the session. |
| C62 | Inactive accounts | Principal, Teacher and Staff accounts stay active after long periods without login. Inactivity alone never triggers logout or deactivation. Super Admin or an authorised Principal can deactivate accounts; deactivation removes access immediately; reactivation needs authorised approval. All actions audited. |
| C63 | School account deactivation | Only Super Admin can permanently deactivate a school account; the Principal can request it. Deactivation blocks login for Principal, Teachers and Staff immediately. Student records, photos, attendance, ID-card projects, invoices and production history are preserved. Pending transactions and obligations stay accessible to Super Admin. Reactivation needs Super Admin approval. |
| C64 | School data retention and deletion | Deactivated school data is preserved until an authorised deletion decision. Super Admin can start permanent school-data deletion with explicit confirmation and a recorded reason. Financial and legally required audit records are kept as the law requires. Student personal data, photos and documents follow the retention and privacy policy. Backups and temporary copies follow secure-deletion and expiry rules. Every request, approval and completed deletion audited. |
| C65 | School suspension | Super Admin can suspend a school account temporarily without deleting data. Suspension blocks login immediately and can be lifted without full reactivation. Permanent deactivation (C63) stays a separate process. Record reason, start date, optional expiry and restoration history. Suspended users see an account-status message. |
| C66 | Suspending individual school users | Super Admin can suspend any Principal, Teacher or Staff account. A Principal can suspend or deactivate Teachers and Staff in their own school but not another Principal or a Super Admin. Teachers cannot suspend anyone. Suspension revokes sessions and access immediately. Every suspension, reason, approval and restoration audited. |

### 3.10 Public eCommerce, payments and money flow (C48–C50, C67, C69–C70, C76–C80)

In plain words: how a public customer's order is routed and paid for, and who owns the money and the invoice at each step.

Developers must:
- Route every public order to the Default Main Vendor retail subsidiary and invoice it under that subsidiary's own name and GSTIN.
- Mark a payment Successful only after server-side gateway verification; ignore duplicate callbacks.
- Block production until the verified advance, and dispatch until the balance, unless an authorised exception is recorded.
- Keep separate ledgers for customer payments, Vendor collections, Sub Vendor payables, fees, commissions and refunds.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C48 | eCommerce payment and assignment sequence | Customer orders; the order is assigned; the Main Vendor reviews availability, pricing and delivery terms; the customer pays the required payment or advance; payment is verified before production eligibility; the Main Vendor may route eligible orders to an authorised Sub Vendor. Unpaid or payment-pending orders never enter production. Assignment is now governed by C67. |
| C49 | Payment failure, refunds, cancellation | Failed payments never confirm orders. Duplicate payments are recorded separately and flagged for reconciliation. Customers may request cancellation before production starts, per the cancellation policy; afterwards, eligibility follows the approved terms. Refunds need authorised financial approval. Partial refunds and credit notes are supported. Every payment, refund, reversal and cancellation is audited. Gateway confirmations are verified server-side, never trusted from the frontend. |
| C50 | Final invoice and GST configuration | Super Admin configures company GSTIN, legal name, address and tax settings. Main and Sub Vendors maintain their own business and GST details. GST rates and HSN/SAC codes are configurable by product or service. Support CGST plus SGST for intra-state and IGST for inter-state. Invoice numbers follow configurable financial-year rules. Credit and debit notes reference the original invoice. GST calculation, rounding and summaries are server-side. Accountant validation is required before production deployment. |
| C67 | Public eCommerce routing (custom rule) | All public eCommerce orders go automatically to EdumID's own Default Main Vendor, the retail subsidiary. It fulfils 100% of public orders; other Main Vendors do not receive them through automatic routing. Payment verification stays mandatory before production. All assignments, processing and fulfilment actions audited. This replaced the earlier Pending Assignment queue (C30) for public orders. |
| C69 | Advance and partial payments | Super Admin sets the default advance percentage. Main Vendors set their own within Super Admin limits; Sub Vendors follow their Main Vendor's terms. Production cannot start until the required advance is received and verified. Remaining payments can be instalments or collected before dispatch. Outstanding balances are calculated automatically. Credit-based exceptions need authorised approval. |
| C70 | Refund and credit-note authority | Super Admin approves refunds of any amount. A Main Vendor approves refunds for its direct clients within Super Admin limits. A Sub Vendor submits refund requests to its Main Vendor. An Accountant prepares and processes approved refunds but cannot approve their own requests. Reasons include cancellation, duplicate payment, overpayment, defective service and undelivered orders. Credit notes reference the original invoice; online refunds need gateway verification. Record requester, approver, amount, reason, transaction reference and status. |
| C76 | Client wallet and credit | Each client has a separate wallet ledger. Top-ups come from online payments, authorised manual entries and approved advance or excess payments, each with a transaction reference and verification status. Approved orders and invoices can deduct from the wallet. Super Admin sets platform wallet and credit policy; Main Vendors set client limits within it; Sub Vendors follow their Main Vendor. Orders above available balance and permitted credit are blocked from production until paid or authorised. The wallet is an accounting ledger, not withdrawable cash. |
| C77 | Vendor settlement and withdrawal | Super Admin defines settlement rules and minimum payout thresholds. Each Vendor has a separate settlement ledger. Platform fees, commissions, refunds and adjustments are deducted before settlement; only verified, eligible funds are payable. Main Vendors request withdrawals; Sub Vendors request through their Main Vendor. Super Admin approves platform-level settlements and can hold disputed amounts. Reports show gross collections, deductions, net payable and history. Needs professional validation. |
| C78 | Seller of record and invoice issuer | EdumID invoices Vendors for platform services and charges. Main Vendors issue customer invoices when they are the seller. Sub Vendors issue them only when independently the seller of record. Every transaction names the actual seller, buyer, GSTIN and taxes. No invoice is issued in another party's legal name. Commissions and service fees are invoiced separately. Each legal seller has its own numbering, tax calculation and credit notes. Needs validation. |
| C79 | Public eCommerce seller | The Default Main Vendor retail subsidiary is seller of record for 100% of public orders, invoices under its own legal name and GSTIN, and handles pricing, tax invoices, refunds and sales obligations. EdumID records order, payment and fulfilment activity. Platform fees and inter-company charges are recorded separately with their own invoices. Other vendors do not invoice customers for these orders. Needs validation against the subsidiary's actual registration. |
| C80 | Payment collection and money flow | Public eCommerce payments are collected by the Default Main Vendor through its gateway account. Main Vendors collect from their own direct clients. Sub Vendors collect directly only when independently the seller. When a Main Vendor sells and a Sub Vendor fulfils, the Main Vendor collects and settles the Sub Vendor's agreed amount. EdumID collects its own fees and commissions separately. Separate ledgers: customer payments, Vendor collections, Sub Vendor payables, platform fees, commissions, refunds, adjustments. Money collected for a Vendor is not EdumID revenue. All collections reconcile against gateway references, invoices and orders. |

### 3.11 Commission, finance documents, reporting and release scope (C71–C75, C81–C87)

In plain words: who earns commission, which financial documents exist, how reports and period closing work, and what is in the first release versus later.

Developers must:
- Attribute each order to a Sales Person at creation and calculate commission excluding GST, cancellations and refunds, payable after delivery and verified payment.
- Generate six distinct document types, each with a unique number, and never let a quotation, proforma or receipt stand in for a tax invoice.
- Make closed periods read-only and handle corrections through adjustment entries only.
- Build Phase 1 features first and leave Phase 2 items (GPS, ERP integrations, white-label domains) for later without removing them from the design.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C71 | Commission and payout | Super Admin defines platform commission rules and maximum rates. Main Vendors configure Sales Person commissions within limits, as a percentage or a fixed amount per product. Commission excludes GST, cancelled items and refunded amounts, and becomes payable after delivery and verified customer payment. Refunds reverse or adjust commission. Super Admin approves platform payouts; Main Vendors approve their Sales Persons' payouts within limits. Reports cover Sales Person earnings, Vendor commissions, pending payouts and completed settlements. |
| C72 | Sales Person eligibility | Every Sales Person is linked to a specific Main Vendor or authorised Sub Vendor. Commission is earned only on orders attributed to that person; attribution is recorded when the order is created or assigned. Unattributed orders earn none. Reassigned orders keep their original attribution unless an authorised change is approved with a reason and audit history. Main Vendors see their own Sales Persons' records; Super Admin sees all. |
| C73 | Staff role and device matrix | Field Photographer / Data Collector: mobile only. Designer / Pre-Press: web only. Production Manager and Machine Operator: web or tablet. Accountant / Billing Clerk: web and mobile (mobile subject to an approved design prototype). Sales Person, Main Vendor Admin and Sub Vendor Admin: mobile and web. Super Admin controls platform access by role. The backend enforces it; unauthorised logins are blocked and logged. School-side roles keep their own access rules. **Amended by D-ACCOUNTANT-MOBILE (owner, 3 Dec 2026)** — previously "web only"; web console remains supported. |
| C74 | SOW amendment | The SOW must be formally amended to include physical printing and logistics: printing, lamination, cutting, assembly, packing, dispatch and delivery coordination. Staffing, machinery, materials, courier arrangements, costs, timelines and acceptance criteria are documented. The amendment takes effect only after both parties approve it. |
| C75 | Release scope | Phase 1 is the full ID-card business workflow (see section 7) **plus bus tracking and live GPS (amended by D-018, owner 22 Nov 2026)**. Phase 2 is expansion: advanced school-management analytics, advanced parent and student features, white-label domains and automation, external ERP and third-party integrations, expanded offline. Phase 2 features are not cancelled. **Live GPS activation remains subject to legal/privacy approval (B3)**. |
| C81 | Financial documents | Quotation (commercial offer), Proforma Invoice (payment request after acceptance), Tax Invoice (official sales invoice under the seller's GST rules), Payment Receipt (verified advance, partial or final payment), Credit Note (approved refund or reduction), Payment Link (collection of a specified amount). Every document has a unique number and issue date, names its legal issuer and customer, and keeps its history. Quotations, proformas and receipts are never substitutes for tax invoices. Credit notes reference the original invoice. |
| C82 | Default payment terms | 50% advance before production and 50% balance before dispatch. Super Admin controls platform defaults; Main Vendors set terms within limits; Sub Vendors follow their Main Vendor. Individual quotations may set other terms. Credit or deferred-payment exceptions need authorised approval. The system calculates advance, balance and outstanding amounts. Production and dispatch stay blocked until their payment conditions are met or an authorised exception is recorded. |
| C83 | Vendor expenses and profit | Main and Sub Vendors record business expenses (materials, labour, electricity, machinery maintenance, courier, packaging, other), each with amount, date, category, description and supporting document. Expenses are visible only to that Vendor and authorised Super Admins; a Main Vendor cannot see a Sub Vendor's internal expenses. Expenses do not automatically change invoices, commissions or settlements. Profit reports show revenue, direct costs, operating expenses, commissions and net profit separately. Entries and edits audited. |
| C84 | Vendor financial reports | Sales, Collection, Expense, Commission, Settlement and Profit reports. A Main Vendor sees its own reports and permitted Sub Vendor commercial transactions but not Sub Vendor internal expenses. A Sub Vendor sees only its own. Super Admin has platform-wide access. Filters by date, order, product, client and Vendor. GST collected is kept distinct from revenue. Exports are permission-controlled and audited. |
| C85 | Period closing | Periods are financial year and month. Super Admin closes platform periods; Main Vendors close their own; Sub Vendors can close theirs if their Main Vendor enables it. Closed periods are read-only for ordinary users. Corrections are adjustment entries, never deletion or silent editing, each recording original transaction, reason, amount, requester, approver and timestamp. Reconciliation reports flag unmatched payments, gateway transactions, invoices, refunds and settlements. Reopening needs approval and audit. |
| C86 | GST tax invoice timing | Tax invoices follow the applicable GST time-of-supply rules: for goods, the legally applicable dispatch, removal or delivery event; for services, the service invoicing rules. Advance payments get the required receipt voucher or equivalent. Partial dispatches can carry separate invoices where legally required. A legally due tax invoice is never delayed until delivery acknowledgement. Corrections use credit notes, debit notes or revised documents. GST settings are kept per legal seller. Needs GST professional validation. |
| C87 | Gateway failure and reconciliation | Payment statuses: Initiated, Pending, Successful, Failed, Cancelled. Only server-verified gateway confirmation marks a payment Successful. Duplicate callbacks cannot create duplicate payments or wallet credits. Failed or abandoned payments stay unpaid. Pending payments are reconciled periodically and missing successful payments flagged. Refunds and reversals are tracked separately. Discrepancies alert authorised Accountants and Super Admins. All gateway events and adjustments audited. |

## 4. Where the PRS v1.0 draft is superseded

These draft statements are replaced by approved decisions. Developers must follow the right-hand column.

| Topic | PRS v1.0 draft said | Apply instead |
| --- | --- | --- |
| Super Admin model | One sole owner and multiple Super Admins, unresolved | Primary Owner plus multiple Super Admins; only the Primary Owner appoints them (C1) |
| Vendor sign-up | Default Sub Vendor, or Super Admin assigns role; Main Vendor approval unclear | Pending Sub Vendor Applicant; linked Main Vendor approves; Super Admin assigns the final role (C2, C41) |
| Photo ratio | 1:1, 35 × 45 mm and 50 × 50 mm all appear | 1:1 square for processed photos (C3) |
| Database | PostgreSQL recommended, MongoDB for logs only | Open; developer comparison required (C4) |
| Mobile framework | Flutter recommended, not confirmed | Open; developer comparison required (C5) |
| Student deletion | Soft delete with restore; Principal only in some places | Role-based soft delete that erases the photo; Super Admin alone deletes permanently (C6, C39) |
| Edit lock | Verify & Lock versus proof approval unclear | Staged locking (C7) |
| Invoice trigger | Dispatch, configurable | Advance, Final (packed and ready to dispatch), Partial, Credit Note; GST point per law (C8, C86) |
| Proof approver | Client or Principal | Principal by default, delegable (C36) |
| Printing start | Vendor releases, Production Manager starts | Same, and only the Production Manager starts printing (C13) |
| Production stages | Three different stage lists | Print Order lifecycle plus separate stage tracking (C10) |
| Out of scope | Physical printing and logistics out of scope | In scope as an operational service; SOW amendment required (C19, C74) |
| Public order routing | By product, geography and capacity; exception queue | All public orders to the Default Main Vendor retail subsidiary (C67) |
| Session policy | 60-minute access token, 90-day refresh | 15-minute access token; 365-day login for Principal, Teacher, School Staff (C61) |
| Staff creation | Sub Vendor creation pending | Sub Vendor is single-user at launch (C54) |
| Backup and recovery | Undefined | RPO 15 minutes, RTO 4 hours, defined retention (C58) |
| Reprint pricing, complaint SLA, offline sync, notification channels | Pending | Approved (C57, C44, C43 and C68, C55) |

## 5. Consolidated build requirements

### 5.1 Access and device summary

| Role | Platform | Scope |
| --- | --- | --- |
| Super Admin / Admin staff | Web | Whole platform; MFA mandatory; Admin permissions cannot exceed the granting user's |
| Main Vendor / Vendor Admin | Web and mobile | Own data, view-only Sub Vendor data, own staff; MFA mandatory |
| Sub Vendor | Web and mobile | Own clients and projects only; single user at launch |
| Production Manager / Machine Operator | Web or tablet | Assigned vendors only; no finance or margin visibility |
| Designer, Accountant | Web | Assigned projects or billing only |
| Field Photographer / Data Collector, Sales Person | Mobile (Sales Person also web) | Assigned schools and projects |
| Principal, Teacher, School Staff | Web and mobile | Own school; Teachers see assigned classes only |
| Student, Parent | Mobile | Own record only |
| Public registered user, guest | Web | Own orders and saved designs |

### 5.2 State machines (keep them separate)

| Entity | States |
| --- | --- |
| Project | Draft → Data Collection → Design → Proof Sent → Proof Rework (on rejection) → Proof Approved → Ready for Print Order |
| Quote | Draft → Sent → Viewed → Accepted, Rejected or Expired → Revised → Converted |
| Print Order | Draft → Awaiting Confirmation → Confirmed → In Production → Partially Dispatched or Dispatched → Delivered → Closed; exceptions Cancelled, On Hold |
| Production job | Queued for Print → Printing → QC → Lamination → Cutting → Assembly → Packing → Ready for Dispatch → Dispatched → Delivered, with Rework, Reprint, Scrap or Hold from QC; stages a product does not need are skipped |
| Student record | Incomplete → Ready to Verify → Verified and Locked → in proof and print stages → Delivered; Inactive (soft deleted) removes the photo |
| Payment | Initiated → Pending → Successful, Failed or Cancelled |

### 5.3 End-to-end commercial flow
- A school is added as a client (owner and servicing Vendor recorded) and a project is created.
- Student data and photos are collected (import, field capture, Teacher capture); photos go through the asynchronous AI queue and Needs Review.
- The Teacher verifies and locks class data.
- The Vendor sends a quote; an authorised school representative accepts it, which locks pricing.
- The design is built and the proof is sent; the Principal (or delegate) approves or requests changes.
- The Vendor generates, verifies and confirms the Print Order; payment eligibility (default 50% advance) is checked.
- The Vendor releases the order; the Production Manager verifies, queues and starts printing.
- Printing, QC, finishing, packing and Ready for Dispatch follow, with audited stage records.
- Dispatch is recorded with courier and tracking; invoices follow C8 and C86; the balance is collected before dispatch.
- The Principal confirms receipt, Teachers confirm distribution, discrepancies become complaints or reprints, and the order closes when every quantity is accounted for.

quote to closed order · 12 steps, 1 payment gate

Read the first row left to right, the second right to left, and so on. A proof change sends the project back to step 4 for a fresh approval, and a QC failure returns to step 8 as Rework, Reprint, Scrap or Hold.

### 5.4 Photo and AI rules
- Intake: bulk ZIP or folder, single upload, Teacher camera capture. Match by Admission Number, then Roll Number within the selected class; ambiguous matches go to review.
- Filename convention: schoolcode_admissionno_FULLNAME_date.jpg.
- Processing: InsightFace face detection and crop, Rembg background removal with failover, queued through BullMQ; output is 1:1 square; originals are never altered.
- Needs Review covers uncertain results, poor crops, missing faces and multiple faces. Only approved results reach student records.
- Retry limits, automatic retry intervals and numeric quality thresholds are developer recommendations tuned on real school photos.

### 5.5 Finance model in one view
- Legal sellers: Default Main Vendor retail subsidiary for public orders; Main Vendors for their direct clients; Sub Vendors only when independently the seller. EdumID invoices Vendors for platform fees and commission separately.
- Default terms 50/50; production gated on verified advance, dispatch gated on balance, with audited exceptions.
- Separate ledgers for customer payments, Vendor collections, Sub Vendor payables, platform fees, commissions, refunds and wallets.
- Server-verified gateway confirmations only; idempotent webhooks; periodic reconciliation.
- Period closing with adjustment entries; every financial change audited.

### 5.6 Security baseline
- Backend-enforced tenant scope and permissions on every endpoint, with negative tests using cross-tenant IDs.
- TLS everywhere, encryption at rest, hashed passwords, rotating tokens, secrets outside code.
- MFA by role (C60), rooted-device blocking (C42), audit log for every sensitive action, private file storage with signed URLs.
- Demo accounts and token-less sessions removed from production.

### 5.7 Notification categories (C17)
- Vendor registration, approval and rejection.
- Project assignment and task assignment.
- Student data collection errors and incomplete records.
- Photo upload, processing and review.
- Proof sent, approved and changes requested.
- Quote sent, accepted and rejected.
- Print Order confirmation and production release.
- Production started, QC failure and QC approval.
- Reprint request, approval and rejection.
- Dispatch, tracking and delivery acknowledgement.
- Invoice generation, payment due and payment received.
- Complaint creation, assignment and resolution.
- Task deadlines, overdue tasks and blockers.
- Security alerts and important account changes.

Channels follow C55: in-app always; email, SMS and optional WhatsApp per event, with preferences, delivery logs and retries.

## 6. Open items and validation gates

Nothing below may be guessed. Each item needs the named input before the related module is built.

| Item | What is needed | Owner |
| --- | --- | --- |
| Database architecture (C4) | Written comparison of MongoDB, PostgreSQL and a hybrid, then owner approval | Developer, then owner |
| Mobile framework (C5) | Written comparison of Flutter, Kotlin, React Native and alternatives, then owner approval | Developer, then owner |
| GST and accounting (C8, C50, C77–C79, C86) | Validation of invoice timing, tax treatment, seller-of-record arrangement and settlement flow by a qualified GST professional or accountant | Owner with accountant |
| Physical printing and logistics (C19, C32, C74) | Formal SOW addendum covering facilities, staff, machinery, materials, couriers, costs, timelines and acceptance criteria, approved by both parties | Owner and developer |
| Retail subsidiary (C67, C79) | Confirmation that the subsidiary's actual legal registration and GSTIN support being seller of record for all public orders | Owner with legal and GST advice |
| AI technical settings (C20, C29) | Retry limits, retry intervals and numeric quality thresholds, tuned on real school photos | Developer |
| Backup feasibility (C58) | Infrastructure feasibility and cost for RPO 15 minutes, RTO 4 hours and the retention schedule | Developer |
| Performance benchmark (C21) | Test environment, hardware, worker count, card complexity, DPI, output quality and measurement method (median and p95, cold and warm) | Developer and owner |
| Print specification | Bleed, crop marks, ICC profile, PDF/X profile and imposition confirmed with the printing team | Printing team |
| Retention schedules (C33, C40, C64) | Documented backup-expiry and personal-data retention periods | Owner with legal advice |
| Other configurable limits | Default advance percentage limits, refund limits, commission maximums, wallet and credit limits, SLA timings by category | Super Admin configuration |
| Client-side dependencies | Current database schema and sample data, teacher data-entry links, brand assets, Play Store account, VPS and domains, Razorpay keys, WhatsApp credentials, courier or Shiprocket details, the 4K reference screencast | SHRI ENTERPRISES |

## 7. Release scope and build order

### 7.1 Release scope (C75)

Phase 1 – ID-card business workflow
- Vendor and Sub Vendor hierarchy, onboarding and permissions.
- Client and school management.
- Projects and student Excel or CSV import.
- Photo upload, matching and AI processing.
- Design, proof review and approval.
- Print Orders and confirmation.
- Physical printing, production, QC, finishing, packing and dispatch.
- Delivery acknowledgement.
- Quotations, invoices, payments and commission.
- Complaints, dashboards, notifications and audit logs.
- Bus tracking and live GPS (release scope per D-018; live GPS activation remains subject to legal/privacy approval B3).

Phase 2 – Expansion (kept in the product vision, not cancelled)
- Advanced school-management analytics.
- Advanced parent and student features.
- White-label domains and advanced automation.
- External ERP and third-party integrations.
- Expanded offline capabilities.

### 7.2 Suggested build order inside Phase 1

The draft's order puts blockers first. Keep it, adjusted for the approved decisions.

| Step | Scope |
| --- | --- |
| 0. Decisions and architecture | Close section 6 items for database and mobile framework; approve role matrix, state machines, session policy and performance test profile; audit the existing Flutter repository |
| 1. Identity and tenancy | Sign-up, OTP and email verification, approval flow (C2, C41), vendor and client accounts, role builder, backend scoping, MFA, session revocation, audit events |
| 2. Project and data | Client and project persistence, import, mapping, validation, duplicates, form settings, roster, soft delete (C6), import history |
| 3. Photos, design, proofs | Bulk matching, Teacher capture, AI queue and Needs Review (C20, C29), templates, groups, versions, proof send and review (C36) |
| 4. Order and production | Quote, Print Order (C18), release and printing start (C13), production stages, QC (C31), reprints, finishing, dispatch, delivery acknowledgement (C26) |
| 5. Finance and service | Invoices and GST (C8, C50, C86), wallet and credit, payments and webhooks, refunds, commission, settlement, complaints and SLA, tasks, notifications |
| 6. Mobile | Principal, Teacher, Student and Staff separation, field capture with offline sync, attendance, approvals, student ID features |
| 7. Public commerce and scale | Catalogue, checkout, shared designer, public-to-internal handoff to the retail subsidiary (C67), PDF and 50,000-record benchmarks |
| 8. Hardening and launch | Security audit, backup restore test, device and browser tests, migration, documentation, training, deployment, 90-day support |

SOW deliverables: public website, vendor and admin panel, shared designer library, Android app on Play Store, digital vCard system, teacher web-link module, Git repository, deployment and DNS, 3–4 hours of recorded training, technical documentation, role-specific user manuals (PDF) and 90 days of support.

## 8. Acceptance criteria

### 8.1 Phase acceptance (SOW)
- Code review passed; documented and free of console errors.
- Performance benchmarks met: PageSpeed above 90; PDF generation under 8 seconds for 10,000 records, measured against the documented test environment.
- Cross-browser tests on the last two versions of Chrome, Firefox, Safari and Edge; mobile checks on iPhone 12, Galaxy S21 and iPad.
- Security audit passed, with no SQL injection or XSS.
- Client sign-off on functional requirements.

### 8.2 Scenario tests tied to the decisions

| Area | The system must |
| --- | --- |
| Tenancy | Return no data when any endpoint receives another tenant's client, project or student ID; Sub Vendors never see parent or sibling data |
| Sign-up | Keep applicants without access until Main Vendor approval and Super Admin role assignment; reject invalid or suspended vendor codes without falling back to another tenant |
| Production authority | Allow only the Production Manager to start printing and mark Ready for Dispatch; block unreleased or unpaid orders |
| Deletion | Soft delete removes the photo and derivatives but keeps data; only Super Admin deletes permanently; a Main Vendor's delete of a Sub Vendor student becomes a request |
| Photos | Produce 1:1 output, never alter originals, route no-face and multi-face results to Needs Review, retry single failures without stopping a batch |
| Locking | Block ordinary edits after Verify & Lock; require a change request and revised proof afterwards |
| Proof | Require fresh approval for every revised proof version; record user, role, timestamp and version |
| Payments | Never mark Successful without server-verified confirmation; ignore duplicate callbacks; block production without the verified advance and dispatch without the balance |
| Invoices | Never overwrite an issued invoice; link invoices to Print Orders, payments and deliveries; credit notes reference the original invoice |
| Sessions and MFA | Expire access tokens at 15 minutes, keep school-side logins 365 days, revoke on password change or suspension, enforce mandatory MFA roles |
| Offline | Prevent duplicate records on sync, flag conflicts, never overwrite server data silently |
| Rooted devices | Block login and protected features |
| Recovery | Restore from backup within RTO 4 hours and RPO 15 minutes in a monthly test |
| Delivery | Keep orders open until every quantity is accounted for and discrepancies are resolved |

## 9. Who can do what: quick permission reference

This table restates the approved decisions by action. A cell that says "not granted" means no approved decision gives that role the action, so developers must not add it.

| Action | Who can do it | Limits |
| --- | --- | --- |
| Approve a vendor application | Linked Main Vendor; Super Admin (override) | Super Admin alone assigns the final role (Main or Sub Vendor) (C2, C41) |
| Appoint or remove a Super Admin | Primary Owner | No Super Admin can transfer ownership alone (C1) |
| Set the Default Vendor | Super Admin | Affects new registrations only (C52) |
| Transfer client ownership | Super Admin | Audited (C53) |
| Create vendor staff | Main Vendor (own staff); Super Admin (internal staff and Admins) | Sub Vendor is single-user at launch (C54) |
| Soft-delete a student | Teacher (assigned classes); Principal (any student in the school); Sub Vendor and Main Vendor (own scope) | Photo is erased; Main Vendor cannot soft-delete a Sub Vendor's students and must request it (C6, C39) |
| Permanently delete a student | Super Admin only | Platform-wide, audited (C6) |
| Edit student data | Authorised users before Verify & Lock; Teacher in assigned classes | Admission Number is protected; later changes by change request (C7, C24) |
| Approve a proof | Principal; delegates chosen by the Principal | Teachers review their own classes but cannot approve the full proof unless delegated (C36) |
| Send a quote | Vendor or Sub Vendor | Acceptance is a separate step (C18) |
| Accept or reject a quote | Authorised school representative | Locks pricing; does not create a Print Order (C18) |
| Confirm a Print Order | Vendor or Sub Vendor | After checking products, quantities, configuration and billing terms (C18) |
| Release an order to production | Vendor or authorised Vendor Admin | Payment eligibility must pass first (C13, C18) |
| Queue and start printing | Production Manager only | Print Operators assist but cannot start a job (C13) |
| Run lamination, cutting, assembly, packing | Operators assigned to that stage by the Production Manager | Unassigned operators cannot update stages (C45) |
| Record a QC failure and disposition | Production Manager or authorised QC Inspector | Rework, Reprint, Scrap or Hold (C31) |
| Mark Ready for Dispatch | Authorised Production Manager | Only QC-approved, packed quantities (C46) |
| Record courier and tracking | Authorised dispatch staff | Partial dispatch tracked separately (C46) |
| Confirm receipt at school | Principal | Full or partial (C26) |
| Confirm card distribution | Teacher | Own classes (C26) |
| Approve a reprint (school side) | Principal | Student requests go through the Teacher first (C25) |
| Approve a refund | Super Admin (any amount); Main Vendor (own direct clients, within limits) | Sub Vendor submits a request; Accountant processes but cannot approve their own (C70) |
| Close a complaint | Principal (school-level); Super Admin (escalated) | Complainant confirms resolution first (C37) |
| Reopen a complaint | Complainant or school representative within 7 days; Super Admin afterwards | History and SLA kept (C56) |
| Suspend a school | Super Admin | Data preserved, restorable (C65) |
| Permanently deactivate a school | Super Admin | Principal can only request it (C63) |
| Suspend a school user | Super Admin (any); Principal (Teachers and Staff in own school) | Principal cannot suspend another Principal or a Super Admin (C66) |
| Assign a Production Manager | Super Admin; authorised Main Vendor within its hierarchy | Removal revokes access at once (C47) |
| Set reprint rates | Super Admin (defaults); Main Vendor within limits | Sub Vendor uses its Main Vendor's rates (C57) |
| View Sub Vendor billing and margins | Main Vendor (commercial figures only); Super Admin | Never Sub Vendor internal expenses (C27, C83) |
| Close a financial period | Super Admin; Main Vendor (own); Sub Vendor if its Main Vendor enables it | Corrections only by adjustment entries (C85) |
| Approve payouts | Super Admin (platform); Main Vendor (own Sales Persons, within limits) | Only verified, eligible funds (C71, C77) |

## 10. Glossary in plain words

| Term | Meaning |
| --- | --- |
| Tenant | One isolated owner of data, such as a vendor or a school; users of one tenant never see another's records |
| Primary Owner | The single top account that appoints and removes Super Admins |
| Main Vendor | A franchise or vendor that owns clients and may have Sub Vendors under it |
| Sub Vendor | A vendor under a Main Vendor with its own clients; sees only its own data |
| Default Vendor | The vendor that receives sign-ups with no vendor code; set by Super Admin |
| Default Main Vendor (retail subsidiary) | EdumID's own vendor that fulfils and invoices all public eCommerce orders |
| Production Manager | The person who verifies, queues and starts printing and controls the factory stages |
| Project | The data, design and proof work for one school's order; not yet a paid order |
| Quote | The commercial offer; acceptance locks the price |
| Proof | The design preview the school approves before printing |
| Print Order | The official order that authorises production, with confirmed quantities and billing terms |
| Verify & Lock | The Teacher's action that ends ordinary editing of class data |
| Soft delete | Hiding a student from active work while keeping their data; here the photo is erased |
| Needs Review | The state for photos the AI could not process with confidence; a person must decide |
| Seller of record | The legal entity named on the invoice and responsible for its GST |
| Proforma invoice | A payment request issued after quote acceptance; not a tax invoice |
| Credit note | A document that reduces or reverses a previous invoice |
| Wallet ledger | A client's balance record inside EdumID; it is accounting, not cash that can be withdrawn |
| MFA | A second sign-in check such as an authenticator app or email code |
| RPO | The most data, in time, that may be lost in a disaster (15 minutes here) |
| RTO | The longest time allowed to restore service (4 hours here) |
| Idempotent | Safe to repeat: a duplicate payment callback or upload creates no second record |
| Audit log | The permanent record of who did what, when, and the old and new values |

## 11. Developer build checklist by module

Tick items off as they are built and tested. Each item names the decision it comes from.

Identity and tenancy
- ☐ Two-stage vendor sign-up with OTP and email verification, Main Vendor approval and Super Admin role assignment (C2, C41)
- ☐ Server-side tenant scoping on every endpoint, with cross-tenant negative tests (C59)
- ☐ Role builder with Admin permissions capped at the granting user's own (section 4.4 of the draft)
- ☐ MFA by role, 15-minute tokens, 365-day school-side sessions, revocation rules (C60, C61)
- ☐ Suspension and deactivation flows for users and schools (C62–C66)

Clients, projects and students
- ☐ Client with owning and servicing Vendor (C53)
- ☐ Excel and CSV import with mapping, validation, duplicate handling and history
- ☐ Five-stage edit locking and change-request flow (C7)
- ☐ Role-based soft delete that erases photos; Super Admin permanent delete (C6, C39)
- ☐ Field-level Teacher permissions and server-side student-data projections by role (C24, C28)

Photos and AI
- ☐ Bulk matching by Admission Number then Roll Number, with ambiguous matches flagged
- ☐ BullMQ queue with off-peak scheduling and per-photo status (C20)
- ☐ 1:1 square output, originals preserved, Needs Review gate (C3, C29)
- ☐ Photo and derivative erasure on soft delete, with backup expiry rules (C33, C40)

Design, proof and order
- ☐ Template versions, groups and proof versions with fresh approval per version (C36)
- ☐ Quote flow with price lock on acceptance (C18)
- ☐ Print Order creation, confirmation and amendment, kept separate from quotes (C18)
- ☐ Print Order status line separate from production stages (C10)

Production and delivery
- ☐ Release to production, queue, and Production-Manager-only print start (C13)
- ☐ Stage assignment and operator records for lamination, cutting, assembly, packing (C45)
- ☐ QC failure disposition and quantity tracking (C31)
- ☐ Ready for Dispatch, courier and tracking, partial dispatch (C46)
- ☐ Multi-level delivery acknowledgement and order closure (C26)
- ☐ Reprint workflow, pricing and cost-liability table (C25, C38, C57)

Finance
- ☐ Six financial document types with unique numbering per legal seller (C81, C78)
- ☐ Advance, final, partial invoices and credit notes at the right triggers (C8, C86)
- ☐ Razorpay integration with server-verified, idempotent webhooks and reconciliation (C87)
- ☐ 50/50 default terms with production and dispatch gates (C69, C82)
- ☐ Wallet ledger, credit limits, refunds, settlement and commission (C70–C77)
- ☐ Vendor expense records and the six vendor reports (C83, C84)
- ☐ Period closing and adjustment entries (C85)

Mobile and notifications
- ☐ Role-scoped screens for Principal, Teacher, Student, Staff and Field Executive (C35, C73)
- ☐ Offline capture with encrypted storage and conflict flagging (C43, C68)
- ☐ Rooted-device blocking (C42)
- ☐ All 14 notification categories with channel preferences, logs and retries (C17, C55)

Public site and operations
- ☐ Public checkout that creates the project and order in the retail subsidiary's dashboard with no re-entry (C67)
- ☐ Daily full and frequent incremental backups, monthly restore test (C58)
- ☐ PDF and 50,000-record performance benchmark with a documented environment (C21)

## 12. Mistakes to avoid

Each of these would break an approved decision.
- Do not create a Print Order when a quote is accepted, or release it to production when the Print Order is confirmed (C18, C13).
- Do not let a Vendor, Print Operator or Main Vendor start printing; only the Production Manager can (C13).
- Do not treat an entered Vendor Code as an active Sub Vendor; the applicant stays pending until approved and assigned a role (C2).
- Do not read the role, school or vendor from a header or form field sent by the client (section 2.3).
- Do not give a Main Vendor edit or delete rights over a Sub Vendor's students or projects (C11, C39).
- Do not keep a student's photo after a soft delete, including thumbnails, caches and AI outputs (C6, C40).
- Do not apply an AI-processed photo to a student record before it is approved (C20, C29).
- Do not store processed photos in 35 × 45 mm or 50 × 50 mm formats; the standard output is 1:1 (C3).
- Do not mark a payment Successful from the browser; only a server-verified gateway confirmation counts (C87).
- Do not delay a legally due tax invoice until the school acknowledges delivery (C86).
- Do not overwrite an issued invoice, edit a closed period, or delete a financial entry; use credit notes or adjustment entries (C8, C85).
- Do not show schools internal vendor tasks, staff assignments or notes (C51).
- Do not route public orders to any vendor other than the Default Main Vendor retail subsidiary (C67).
- Do not assume a database or mobile framework before the owner approves the developer's comparison (C4, C5).

# Part C – Baseline specification, corrected to the approved decisions

Parts 1–12 give the decisions and a summary. This part carries the module-level detail of the PRS v1.0 draft that developers need to build: sign-up and sessions, each module, the Android app, the public site, the data model, the numbered business rules, workflows with failure paths, the web API, validation, the print engine and the current-code gaps.

How to read it. Each rule keeps the status it had in the draft (Confirmed, Recommended, Pending). Where an approved decision changed a draft rule, the rule is written in its final form with the decision number, and the old wording is not repeated. Section 4 lists every such change. A rule marked Recommended is still a proposal until the owner accepts it.

Scope note. The draft listed physical printing and logistics as out of scope; C19 and C74 reverse that. Still out of scope: direct printer-hardware integration, bulk SMS or email marketing automation, custom Windows or Mac desktop software, and a full academic school ERP (attendance, notices and similar functions exist only to support ID and identity workflows; anything beyond that needs a change request).

## 13. Identity, sign-up and sessions

### 13.1 Sign-up paths (Confirmed)

There are two separate sign-up forms. A generic sign-up must never create a student account.

| Path | Where | Required fields | Result |
| --- | --- | --- | --- |
| Vendor applicant | Vendor sign-up | Name, email, mobile, password, company name, optional vendor code | Pending Sub Vendor Applicant, routed to the Main Vendor in the code, or to the Default Vendor if the code is blank (C2, C41) |
| School Admin | Landing page | Name, email, mobile, password, school name, unique school code | Pending; created as a Client under the Default Vendor |

Additional legal fields (address, GSTIN, PAN, contact person) are still Pending (question Q32).

### 13.2 Verification and approval
- Mobile OTP and email verification are both required at sign-up (Confirmed).
- Pending applicants cannot reach any protected module or business data. A status-only page (application status, correct details, support contact) is Recommended.
- An invalid, unknown or inactive vendor code fails with an error and never falls back to another tenant (Recommended).
- The Default Vendor is controlled only by Super Admin; a change affects new registrations only (C52).
- Clients created by a parent vendor through Add Client are self-approved; credentials go to the client by email and SMS (Confirmed).
- After approval the user signs in on web and mobile where their role allows.

### 13.3 Codes (Confirmed)
- Vendor code: system-generated, unique, used for login, starting at mID1008 and increasing by one for each new vendor or Sub Vendor; never reused, even after deactivation.
- School code: typed by the School Admin, unique across all schools. The backend normalises case and spacing and enforces a database uniqueness constraint.
- Both codes are validated on the server for every relevant request, not only at login.

### 13.4 Login credentials

| Role | Credentials |
| --- | --- |
| Main Vendor, Sub Vendor, vendor staff | Email or mobile + password + vendor code |
| Principal, Teacher, Student, school staff | Phone or email + password + school code |
| Super Admin | Email or mobile + password, plus email or OTP verification on every sign-in, and MFA (C60) |

The role is resolved by the backend, never trusted from a client role selector.

### 13.5 Session policy (final)

| Setting | Value |
| --- | --- |
| Access token | 15 minutes, refreshed in the background (C61) |
| Refresh token | Rotating and stored securely |
| Persistent login | 365 days for Principal, Teacher and School Staff only (C61) |
| Other roles | Parent, Student, Main Vendor and Sub Vendor have separate policies that no decision has set yet; the developer proposes values and the owner approves them |
| MFA | Mandatory for Super Admin, Main Vendor and Vendor Admin; optional for Sub Vendor and staff; available to Principals (C60) |
| Revocation | Logout, password change, account disabled, role change, suspension or security incident revokes the refresh token and rechecks authorisation on every request |
| OTP | Expires, single use, retry and resend limits |

Forgot-password with OTP must work end to end for vendor staff, vendors, and Principals or company admins. Demo accounts that create token-less sessions must be removed from production.

## 14. Module requirements

### 14.1 Client and school management
- Vendors add clients, edit client details and upload logo and profile documents. They cannot delete a client or its projects (Confirmed).
- Editable by Main Vendor and Sub Vendor (own clients only): school name, contact person, mobile, email, address, state, district, city, PIN, logo and documents.
- Protected: school code and vendor code, client login and password, verification status and ownership. No direct password or verification override.
- Deletion is a request with a reason that Super Admin approves; it is blocked while linked projects, photos, orders, invoices or payments exist (Recommended).
- Each client has an owning Vendor and a separate servicing Vendor (C53). Each campus is an independent school with its own School Code (C22).
- Adding a client creates a real client login; credentials go by email and SMS (Confirmed).
- One Principal is the school's primary admin. Changing the Principal is a verified, audited handover that removes the old role (Recommended).
- Principals can edit basic school details and upload signature and logo until printing starts; afterwards they are locked (Confirmed).

### 14.2 Projects and data import
- A Project is the container for one client's printing engagement: records, files, groups, templates, photos, proofs, orders, production, invoices, complaints and delivery evidence.
- Upload Data is only a shortcut into the Project Data workflow: select vendor, client and project, then Excel or CSV, column mapping, validation, student records (Confirmed).
- Import detects columns instantly, validates data types, lets users map columns to variable fields by dropdown, and reports duplicates, missing fields and format errors.
- Duplicates are matched on school plus Admission Number, never on name alone; each duplicate is classified update, skip or conflict under a policy the user chooses (Recommended).
- Each import is stored as a batch: file hash, uploader, mapping profile, accepted and rejected counts and an error file. Re-uploading the same file warns instead of creating duplicates (Recommended).
- Projects of 50,000+ records must not crash the browser: use paging, chunking and background jobs, never render all cards at once.
- Small public orders use a single-record entry form with instant photo preview.

### 14.3 Students, forms and corrections

Fields (visibility and required status set by Form Settings): admission number, name, class and section, parent phone, gender, DOB, blood group, parent details, email, address, Aadhaar, session, RFID, boarding type, vehicle number, house, religion or caste, transport mode, custom fields and photo. Sensitive fields are collected only where the school has a defined purpose.

Form Settings (renamed from Project Data & Column Mapping) let the vendor or School Admin switch fields on or off per project and add custom fields.

| Action | Vendor / Sub Vendor | Principal | Teacher | Student |
| --- | --- | --- | --- | --- |
| Add student | Yes, authorised schools | Yes | Yes, assigned classes, form-driven | No |
| Edit fields | Yes, until Verify & Lock | Yes, until Verify & Lock | Only fields Form Settings allow, never Admission Number (C24) | Correction request only |
| Soft delete | Yes, own scope; a Main Vendor cannot do it for Sub Vendor students (C39) | Yes, any student in the school | Yes, assigned classes | No |
| Permanent delete | No | No | No | No (Super Admin only, C6) |
| Excel import | Yes | Yes | No | No |

- Admission Number is unique across the school and cannot be edited by a Teacher. A wrong one is fixed by deactivating the record and adding the student again (Confirmed).
- Verify & Lock is the Teacher action that confirms the data and ends ordinary editing (C7). After it, changes during proof need a change request and a revised proof; after Print Order confirmation, quantities and products lock; once production starts, fixes go through the correction or reprint workflow.
- Soft delete keeps data, attendance, previous orders and audit records, erases the photo and derivatives (C6, C33), removes the student from active counts, class lists and new print batches, and allows reactivation. The draft allowed it only while the project is in Draft or Data Collection and blocked it once In Production or Completed; no decision changed that limit.
- Teacher scope: a Teacher sees only students in assigned classes. With no assignment the API returns an empty list and the app shows "No classes assigned. Contact School Administrator." Never fall back to the full roster (Confirmed).
- Correction flow: Student or parent submits, the assigned Class Teacher endorses, the Principal signs off, and the record updates through PUT /api/corrections/:id. A Teacher's own correction goes straight to the Principal. The second, non-persisting Teacher approval screen is removed (Confirmed).

### 14.4 Photos and AI Photo Studio
- Intake: bulk ZIP or folder, one-by-one from a student profile, and Teacher camera capture; all attach the photo to the right student and project.
- Matching: Admission Number first, then Roll Number within the selected class, always inside the selected school and project. A key that matches two students is applied to neither and flagged (Confirmed, Recommended).
- Filename convention: schoolcode_admissionno_FULLNAME_date.jpg (for example 144_212_SHANVI_GUPTA_2026-10-03 at 10.34.37 AM.jpg).
- Match results show Matched, Unmatched and Duplicate. Applying matched photos runs as a server-side upload job that writes the photo URL to the record and stores originals untouched.
- AI Photo Studio (vendors and Sub Vendors): face detection and auto-crop, background removal to white or solid colour, beautification and cropping, using InsightFace buffalo_l and Rembg u2net / u2net_human with automatic failover through BullMQ. Output is 1:1 square (C3).
- Queue: asynchronous on Redis and BullMQ, preferably off-peak; uploads never wait for AI; statuses queued, processing, success, failed, needs review (C20).
- A failing image never stops the batch. Keep the original, record the reason, allow manual retry. Uncertain, no-face and multi-face results go to Needs Review and are never applied unapproved (C29).
- Quality checks warn on low resolution, no face, multiple faces, bad crop bounds or orientation; numeric thresholds are tuned on real school photos.
- Photo tools: reset to original, rename using any Excel field, bulk ZIP download. Review approval or rejection is saved with actor and time (the current code does not save it).
- Teacher camera: real on-device capture with an aspect-locked 1:1 cropper, multipart upload to /api/students/upload-profile-photo, background sync. Offline capture uses an encrypted local queue and an idempotency key (C43, C68).

### 14.5 Designer, templates and groups

One shared Fabric.js 6 designer serves the public site and internal staff (Confirmed, SOW); permissions and visible tools differ by user type.
- Canvas: presets 85.6 × 54 mm, A4, A5, custom; 3 mm bleed and safe-zone guides; trim marks; front and back; layers panel with reorder, lock, hide, rename.
- Objects: text, images, shapes, lines, polygons, stars, custom SVG, 500+ SVG clipart, Code128, DataMatrix and QR codes, variable fields.
- Text: 500+ Google Fonts, Hindi and regional Unicode fonts, auto-fit, word wrap with auto size, letter and line spacing, curved, vertical and path text.
- Images and style: upload, URL drag, Unsplash or Pixabay search, 50+ preset masks and custom SVG masks; solid, gradient, image and pattern backgrounds; shadow, blur, opacity, stroke, corner radius; smart guides, distribute, align.
- Workflow: unlimited undo and redo, zoom and pan with pinch, works on phones, exports design JSON, PNG and PDF preview.
- Variables: drag Name, Photo, Roll No, Class, Blood Group, QR and other fields to create placeholders with live preview. "Generate Sample Proof" renders the first records instantly (the SOW says 9 in one place and 10 in another; confirm the number).
- Templates: 250+ for public users; public users need login to save; internal staff auto-save.
- Card layouts, placeholders, margins, bleed and 300 DPI are configured by Main Vendor, Sub Vendor or Super Admin; the Principal only selects an assigned template and reviews proofs (Confirmed).
- A project can have several designs; groups inside a project can each use a different template (for example Class 10A and 10B), and assignment can change at any time with group-wise preview and proofs (Confirmed).
- Versioning: approved template versions are immutable. A material change (logo, layout, background, font, colour, text position) creates a new version, regenerates proofs and needs fresh approval; changes after printing starts put the affected production on hold (Recommended).
- The digital vCard designer supports editable fields and variable data.

### 14.6 Proof, review and approval
- A proof is a watermarked digital sample (for example a PDF of 5–10 student cards) pushed to the client portal and app (Confirmed).
- The Principal, or a user the Principal delegates to, can Approve Proof (confirmation dialog; binding sign-off with timestamp, actor, role and version) or Request Changes (C36).
- Request Changes needs category tags (Typo, Incorrect Photo Matched, Low Image Resolution, Color or Logo Mismatch, Bleed or Cut Issue) and a required remarks box; an on-card comment pin is Recommended.
- Rejection moves the project to Proof Rework, alerts the vendor or pre-press designer with the comments, and alerts client staff such as teachers. A revised proof is issued as v2, v3 and so on, and each needs fresh approval.
- Where client approval is not required, the Main Vendor, Sub Vendor or Super Admin can use Bypass Client Approval, recorded with user, timestamp and justification.
- Replace /api/print-jobs/:id/approve with POST /api/proofs/:projectId/review accepting status APPROVED or CHANGES_REQUESTED, tags and remarks.

### 14.7 Quotes and Print Orders

Quote. Created by Super Admin, Main Vendor or Sub Vendor for their own clients; the school representative accepts or rejects. Production Managers and Teachers cannot create quotes.
- Contents: client details and GSTIN, quote number, issue and validity dates, line items (size, quantity, unit price, discount), additional charges (photography, data collection, design, photo editing, transport, packaging), CGST, SGST or IGST, totals, advance and balance, payment terms, terms and conditions.
- Statuses: Draft, Sent, Viewed, Accepted, Rejected, Expired, Revised, Converted. Accepted quotes lock unit pricing; changes create a revised version.
- Downloadable branded PDF, share by WhatsApp, email or link, digital accept or reject with timestamp and approver details.

Print Order.
- An approved proof moves the project to Ready for Print Order; it never creates an order on its own. The Vendor or Sub Vendor confirms quantities and billing terms, then triggers Generate Print Order (C18).
- Wizard: Details, Product, Config, Images and Quantity, Review. Confirmation creates a durable order with a configuration snapshot.
- Statuses: Draft, Awaiting Confirmation, Confirmed, In Production, Partially Dispatched or Dispatched, Delivered, Closed, plus Cancelled and On Hold (C10).
- Visibility: Super Admin sees all; a Main Vendor sees its own orders with full control and Sub Vendor orders view-only for tracking; a Sub Vendor sees its own; a client sees its own school's orders; a Production Manager sees assigned orders only.
- Payment gate: default 50% advance before production and 50% before dispatch, with audited exceptions (C69, C82).
- After production starts, changes happen only through a change request that creates a new order version; the original is never overwritten, and completed production cannot be modified (Recommended).
- A project can have many Print Orders (new admissions, missed students, replacements, accessories), each with its own number, production, payment and delivery tracking (Recommended).

### 14.8 Production, QC, reprint and rework

Flow: Confirmed order, Queued for Print, Printing, QC, Lamination, Cutting, Assembly, Packing, Ready for Dispatch, Dispatched, Delivered. Stages a product does not need are skipped (C10).

| Step | Who | Rule |
| --- | --- | --- |
| Release to production | Vendor or authorised Vendor Admin | Only after payment eligibility passes (C13) |
| Verify and queue | Production Manager | Checks files, quantities and specifications (C13) |
| Start printing | Production Manager only | Print Operators assist but cannot start a job (C13) |
| QC | QC Inspector or Production Manager | Sub Vendors and clients cannot perform QC |
| Lamination, cutting, assembly, packing | Operators the Production Manager assigns | Each step records person, start, end, quantity, wastage and remarks (C45) |
| Ready for Dispatch | Authorised Production Manager | Only QC-approved, packed quantities (C46) |
| Dispatch | Authorised dispatch staff | Courier or driver, tracking reference, package count and quantity sent (C46) |

- QC failure: failed cards get a failure code (misaligned crop, colour bleeding, print streak, lamination bubble and others) and evidence. The batch splits: passing cards continue and failed cards create a linked Reprint Sub-Batch. Each failure needs a disposition of Rework, Reprint, Scrap or Hold (C31). Failed QC can be retested.
- Rework versus reprint: rework corrects existing production before release; reprint makes replacement or extra copies. Track them separately for cost, waste and billing.
- Reprint approval: the Production Manager for internal printing defects; the chain in 14.9 for data, photo or physical-damage reprints.
- Production managers see product specifications (thickness, dimensions, lamination, orientation) read-only. They cannot change approved data or designs or authorise extra quantity.

### 14.9 Reprints, dispatch and delivery

Reprint request chain (C25):

| Requester | Approval chain |
| --- | --- |
| Student | Teacher approves or rejects, Principal gives final approval, then the vendor reprints |
| Teacher | Principal approves or rejects, then the vendor reprints |
| Principal | Principal may initiate and approve school-side requests; the vendor reprints |

- A mandatory reason is required: lost card, damaged badge, spelling or data error, printing defect, photo changed, duplicate requested.
- Teacher requests are limited to students in assigned classes and enforced in the backend.
- Reprints add billable card quantity and never change the student count. Each has a unique reference linked to the original student and project. Charges follow C38 and C57; the invoice shows the original order, reason, count and unit price.
- A request for a card that has not been printed yet is redirected to correcting the record. The same card requested twice is flagged as a duplicate.

Dispatch and delivery (C26, C46):
- Ready for Dispatch and Dispatched are set only by authorised Production Manager and dispatch staff. Shiprocket or courier tracking appears in the app.
- Delivered is set automatically by courier API, manually by the Vendor or dispatch lead with proof, or by the Production Manager for direct delivery with receiver name and a signature or photo. Delivered can only follow Dispatched.
- The Principal sees Acknowledge Delivery with an option to report shortage or transit damage (INTACT or DAMAGED_OR_SHORTAGE). Teachers mark class-wise cards received or flag missing, broken or misprinted cards, which opens a dispute.
- Partial delivery and multiple attempts are supported, with delivered and pending quantities. An order is not fully delivered or closed while quantities remain pending.
- Notify the Production Manager on QC failure and on reprint requests and decisions, not on dispatches they record themselves.

### 14.10 Complaints
- Raised by the Principal, authorised school staff and teachers, Main Vendor, Sub Vendor or Production Manager. Fields: auto number (for example CMP-2026-00125), client, project and order, category, description, attachments, priority (Low, Medium, High, Critical), timestamp.
- Categories: printing defect, student data error, photo issue, design issue, quantity issue, delivery issue, payment issue, technical issue, other.
- Status flow: Submitted, Under Review, Assigned, In Progress, Awaiting Client Response, Resolved, Closed.
- Routing: the Super Admin support desk gets platform and production complaints; Main Vendor support gets complaints from its direct and Sub Vendor clients; a Sub Vendor gets its own clients' complaints. Every complaint always has an assignee.
- Resolution: Production Manager for print defects, Vendor for data and client issues, Super Admin for system bugs and disputes. The complainant confirms; the Principal closes school-level complaints (C37).
- SLA, reminders and automatic escalation follow C44; reopening is allowed for 7 days, then needs Super Admin approval (C56).
- Credit notes can be issued against verified QC rejections, shortages and damage.

### 14.11 Finance
- Required: quotations, invoices, payments, partial payments, vendor dues, refunds and a ledger. Lifecycle: Quote, Approval, Invoice, Payment, Receipt, then Paid, Pending, Overdue or Refunded.
- Online payments: Razorpay for cards, UPI, net banking and wallets, with test and production modes, webhook confirmation and failed-payment retry. Verify webhook signatures, use idempotency, reconcile amount and currency, and never treat the browser success redirect as proof of payment (C87).
- Offline payments: NEFT, RTGS, cheque or cash entries with receipt upload (image or PDF), verified by vendor or admin.
- Terms: 50% advance before production and 50% before dispatch by default; Super Admin sets limits, Main Vendor works within them, Sub Vendor follows its Main Vendor (C69, C82).
- GST invoices: sequential, auto-generated, GST-compliant, with the document types in C81 and the triggers in C8 and C86. Place of supply, HSN or SAC and series rules need accountant validation (C50).
- Refunds: credit notes, wallet adjustments or gateway reversal, authorised as in C70.
- Wallet and credit: manual top-up with receipt, Razorpay top-up, internal top-up for clients, transaction history with filters, credit limit with automatic blocking and overdue alerts (C76).
- Visibility: the client sees its own invoices, receipts, dues and payment links; a Sub Vendor sees its own billing; a Main Vendor sees its own data and the commercial margins and billing values of Sub Vendor jobs but not Sub Vendor internal costs (C27, C83). Separate ledgers apply (C80).
- Commission: automatic calculation for public and internal orders, percentage or flat rate per product, payout tracking and reports, under C71 and C72.

### 14.12 Project tasks
- Server-backed, not browser storage. A task has name, description, assignee, due date, priority and status Pending, In Progress, Completed.
- Super Admin, Main Vendor and Sub Vendor create tasks within their projects. Creators and Production Managers assign them; a Main Vendor can assign tasks to Sub Vendors (for example collect missing photos). Vendor staff, field photographers and floor operators can receive tasks.
- Clients see only high-level milestones such as Data Verified, In Production, Dispatched (C51).
- Notifications in-app and by email on assignment, 72 hours before the deadline, and when overdue.

### 14.13 Staff management
- Super Admin creates internal Admin staff; a Main Vendor creates its functional staff (Designers, Data Clerks, Field Operators, Accountants); a Sub Vendor is single-user at launch (C54).
- Access by channel follows C73: field photographers and data collectors mobile only; designers, pre-press and accountants web only; production floor operators web or tablet.
- Each staff member sees only the screens for their role (photographers see only camera and photo upload).
- School Staff on mobile are separate from Teachers and must not use the Teacher model: gate security (QR or barcode scanner logging timestamped entry and exit, showing photo, admission number, enrolment status and guardian details; visitor and gate passes), transport staff (route manifest, tap-to-board, one-tap guardian call, assigned route only), office clerks (review corrections, capture or replace photos, verify delivery receipt), and a digital staff ID with QR, notifications and assigned tasks for all.

### 14.14 Reports

| Report | Content | Visible to |
| --- | --- | --- |
| Vendor | Projects handled, active Sub Vendors, order volume, turnaround | Super Admin; Main Vendor (own plus aggregated Sub Vendor) |
| Client | Onboarded schools, data completion, pending approvals | Super Admin; vendors for their clients |
| Project | Stage turnaround, bottlenecks | Super Admin, vendors |
| Photo processing | Background removals, face-detection success, manual crop adjustments | Super Admin, vendors |
| Production | Utilisation, daily throughput, batch turnaround | Super Admin, Production Manager |
| Print Order | Impressions, card types, pending versus completed | Super Admin, vendors |
| QC | Rejection rate by failure code, reprint frequency, operator errors | Super Admin, Production Manager, Sub Vendor (own) |
| Dispatch and delivery | Transit times, on-time percentage, pending deliveries | Super Admin, Production Manager, vendors |
| Finance | Revenue, receivables, GST summary, margins | Super Admin; vendors per ownership rules |

The six vendor financial reports in C84 (Sales, Collection, Expense, Commission, Settlement, Profit) sit inside the Finance report. Reports need real, tenant-scoped backend endpoints; the browser-cache reports in the current code are replaced. A Main Vendor never sees platform infrastructure logs.

### 14.15 Settings and role management
- Role Management becomes a working role builder that creates roles and assigns module and action permissions (currently display-only). The four core roles are fixed; an Admin cannot grant more than their own permissions.
- System Settings persist on the server, with secrets stored securely and changes limited to authorised roles. Groups: company information (legal entity, address, GSTIN, support contacts), branding (logo, favicon, login banner, white label), email (SMTP, SendGrid or SES), SMS and WhatsApp credentials (Twilio, MSG91), payment gateway, and security settings including password policy.

### 14.16 Notifications
- Build durable notification events in the database first, then deliver through FCM push, email, SMS and WhatsApp asynchronously. A delivery failure never rolls back the business change. Keep an in-app inbox and per-user channel preferences (C55).
- Retry failed sends with backoff, record provider status per channel, deduplicate repeated events, and let SMS fall back to WhatsApp.
- The events below map to the 14 approved categories in section 5.7.

| Event | Recipients | Channels |
| --- | --- | --- |
| Application received, approved, rejected | Applicant | Email, SMS |
| Client credentials created | Client user | Email, SMS |
| Proof sent | Principal | Push, email, WhatsApp |
| Proof approved | Vendor, designer | Push, email |
| Changes requested | Vendor, designer, school teachers and staff | Push, email |
| Quote sent, accepted, rejected, expired | Principal, vendor | Email, WhatsApp |
| Print Order confirmed | Vendor, Production Manager, client | Push, email |
| Payment received | Payer, vendor | Email, WhatsApp, SMS |
| Payment failed | Payer | Email, SMS |
| QC failure | Production Manager | Push, in-app |
| Reprint requested, approved, rejected | Requester, Production Manager, vendor | Push, in-app |
| Dispatched | Vendor, client | Push, email, WhatsApp |
| Delivery tomorrow | Client | WhatsApp, SMS |
| Delivery acknowledged or disputed | Vendor, Super Admin | Push, email |
| Correction submitted, endorsed, resolved | Student, teacher, Principal | Push, in-app |
| Attendance not submitted, absentee alert | Principal, parents | Push, SMS |
| Task assigned, due in 72 hours, overdue | Assignee | In-app, email |
| Complaint created, assigned, resolved, reopened | Parties involved | App, email, WhatsApp |
| Wallet credit limit reached or overdue | Vendor accountant, client | Email, in-app |
| Public order could not be handled | Super Admin | Email, in-app |

WhatsApp is optional and needs user consent (C55). WhatsApp templates in the SOW: proof ready, payment received, dispatched, delivery tomorrow.

## 15. Android app

### 15.1 Scope and rules
- Roles: Principal (school admin), Teacher, Student or Parent, and School Staff. Admin, Super Admin, Main Vendor, Sub Vendor and production workflows are not in the app. Vendor Field Executives use the mobile app as a separate vendor-side role limited to assigned schools (C35).
- Login by phone or email, password and school code, plus an OTP screen. Material You design, dark and light mode, 60 fps target. Rooted devices are blocked (C42).
- After login the token role decides the home route; a route outside the role redirects to the user's own home.
- Every API call carries tenant context, but the server derives access from the authenticated identity. Headers such as x-school-code and x-client-id are hints only.
- Settings persist: theme and biometric toggle on the device; notification channels and default language sync through PUT /api/auth/profile.
- Distribution: Google Play listing, APK for direct install if needed, automatic update mechanism.
- The mobile framework is not yet chosen (C5).

### 15.2 Routes

| Role | Routes | Purpose |
| --- | --- | --- |
| All | /, /login, /signup, /verify-otp | Splash, session restore, authentication, OTP; signup is for School Admin only |
| Principal | /principal, /projects, /data, /attendance, /proof-approval, /order-progress, /delivery-ack, /reprint-requests, /complaints | KPI dashboard, projects, roster, attendance monitor with override, proof review, production summary, delivery sign-off, reprint approval, complaints |
| Teacher | /teacher, /students, /attendance, /corrections, /reprint-requests | Class summary, scoped roster, attendance, endorse corrections, class-scoped reprints |
| Student | /student, /id-card, /qr-verify, /vcard, /reprint-requests | Identity overview, digital ID with watermarked PDF and share, signed verification link, vCard download, reprint request |
| Staff | /staff, /gate-scanner, /bus-manifest | Profile and staff ID, entry and exit scanner, route boarding checklist |

### 15.3 API contract (mobile)

| Area | Endpoint | Roles | Notes |
| --- | --- | --- | --- |
| Auth | POST /api/auth/login, /signup, /verify-otp; GET and PUT /api/auth/profile | All | Token carries role and school scope; signup creates a pending account |
| School | GET /api/principal/dashboard | Principal | Active projects, pending proofs, delivery alerts, attendance trends |
| Roster | GET, POST, PUT, DELETE /api/principal/members | Principal | DELETE is soft only (C6) |
| Classes | /api/principal/classes | Principal | Class and section structure |
| Assignment | GET, POST, DELETE /api/teacher-assignments | Principal | Assign and revoke teachers |
| Projects | GET /api/client/projects and /:id/production-summary | Principal | Server-aggregated stage counts: Queued, Printing, Finishing, Dispatched, Delivered |
| Proofs | GET /api/proofs/:projectId; POST /api/proofs/:projectId/review | Principal | Review body: status, remarks, tags |
| Teacher | GET /api/teacher/dashboard, /api/teacher/students | Teacher | Students returns [] when unassigned |
| Photos | POST /api/students/upload-profile-photo | Teacher, Staff, Principal | Cropped 1:1 multipart image linked to the student |
| Attendance | GET, POST /api/attendance/bulk; GET /api/attendance/summary | Teacher, Principal, Student | Server rejects marks outside assigned classes; Principal override is audited (C16) |
| Requests | GET, POST, PUT /api/corrections, /api/reprints | Student, Teacher, Principal | Two-tier correction flow, class-scoped reprints |
| Student ID | GET /api/student/id-card, /id-card/pdf, /vcard; GET /api/verify-card/:signedToken | Student, Principal, public | Verification endpoint is public and read-only |
| Staff | POST /api/staff/gate-scan; GET, POST /api/staff/bus-manifest/:routeId | Staff | Dedicated staff endpoints, not mapped through Teacher |
| Commercial | GET, POST /api/client/quotes/:id/accept; GET /api/client/invoices; POST /api/client/payments/initiate; POST /api/client/delivery/acknowledge; GET, POST, PUT /api/client/complaints | Principal (complaints also Teacher, Student) | Quote acceptance locks pricing |
| Common | GET, POST /api/notices; GET /api/notifications | All | Announcements and in-app inbox |

### 15.4 Student identity features (mandatory for release)
- QR verification: the QR holds an HMAC-signed token (opaque or signed claims with expiry and revocation), never a raw database ID. The public page is read-only and shows enrolment status, name, admission number, photo and academic year; the exact public fields need privacy approval. Rate-limit the endpoint.
- PDF download: front and back with an institution seal and a dynamic watermark such as "Digital Copy - For Verification Only".
- Share: native share sheet with a time-limited verification link.
- vCard (.vcf): institution contact, emergency helpline and essential student identification; whether parent phone is included needs privacy review.
- Teacher and Staff views expose only identification and emergency fields. National ID numbers, income, fee balances and vendor margins are removed by server-side DTO projections (C28).

## 16. Public eCommerce website
- Stack: Next.js 15, React, Tailwind CSS, Fabric.js 6; mobile-first; PageSpeed above 90.
- Homepage: 5-slide hero with countdown offers, six category cards (ID Cards, Certificates, Marksheets, Diaries, Lanyards, Yearbooks), trust indicators, floating WhatsApp button, live chat (Tawk.to or Crisp), testimonials, four-step How It Works, Instagram feed. Trust claims such as customer counts must be backed by real data before launch.
- Listing pages: filters (quantity range, material, finishing, shape, add-ons), grid or list, lazy loading, price-starts-at with a bulk calculator, sorting by price, newest, most popular, best selling.
- Product page: gallery with 10+ mockup angles and video, specification table, live price calculator updating in under 200 ms, add-ons with price impact, 250+ template gallery, Use This Template opening the designer preloaded, reviews with schema markup.
- Other pages: About, FAQ, Contact with file attachment, Privacy, Terms, Return and Refund; SEO meta tags, structured data, sitemap, Google Analytics 4, Facebook Pixel.
- Checkout: guests can order without login and track by a signed token; registered users get saved designs, order history, address book, reorder and shipment tracking. Guest order recovery is Pending.
- Payments: Razorpay as in 14.11. The retail subsidiary is the seller of record (C79).
- Handoff to the internal system: after the verified payment, a public order creates the customer identity, payment state, product and configuration, design JSON and variable data, and an internal project and Print Order in the Default Main Vendor's dashboard, using an idempotent job (C67). No manual re-entry is the success metric.
- Shipping integrations are optional: DTDC, Shiprocket, Delhivery.

## 17. Data model

The draft's data dictionary is a proposed engineering design. Developers may rename tables and fields but must preserve every rule here. All tables carry id (UUID), created_at, updated_at and created_by; removable business records carry deleted_at; tenant-owned tables carry owner_vendor_id and school-owned tables carry client_id; row-level scoping uses those columns.

| Group | Entities and key fields |
| --- | --- |
| Identity and tenancy | vendors (vendor_code, type main or sub, parent_vendor_id, status pending, active, suspended or rejected, default flag, gstin); users (principal_type, email, mobile, password_hash, role_id, vendor_id, client_id, status, verified timestamps); roles, permissions, role_permissions; otp_challenges (purpose, code_hash, expires_at, attempts, resend_count); sessions (refresh_token_hash, device, revoked_at); pm_assignments (pm_user_id, vendor_id, optional client and project, assigned_by, removed_at); audit_events (append only: actor, role, action, entity, before, after, reason, ip) |
| Clients and students | clients (school_code, owner_vendor_id, status, locked_at); client_transfer_requests; projects; classes; teacher_assignments (class or subject teacher); students (admission_no, class_id, roll_no, profile fields, custom_fields JSON, photo_asset_id, status, verified_at); form_settings; import_batches (file_hash, mapping_profile, row counts, error file, idempotency_key); photo_assets (original_url, processed_url, source, match_key, review_status, ai_status, ai_error, version); attendance (period, status, marked_by, overridden_by, override_reason) |
| Design to production | templates and template_versions (approved versions immutable); project_groups; proofs and proof_reviews (tags, remarks, pin_data); products; quotes and quote_items; print_orders (order_no, version, status, render_manifest_url); production_jobs and production_stage_events; qc_records (failure_code, failed_qty, evidence, disposition); reprint_requests (billable, approvals); correction_requests; deliveries (courier, awb, qty_sent, qty_delivered, ack_status) |
| Finance, service, system | invoices (invoice_no, taxes, status); payments (gateway_event_id unique for idempotent webhooks); wallets and wallet_ledger (append only); credit_notes; commissions; complaints (ticket_no, assignee_id, sla_due_at); tasks; notifications; system_settings (secrets encrypted); public_orders (config, design_json, payment_status, internal_order_id, idempotency_key) |

Additions the approved decisions require (the draft dictionary does not yet have them):
- clients.servicing_vendor_id next to owner_vendor_id (C53); vendor_applications with linked Main Vendor, requested and final role, and approval history (C2, C41).
- Primary Owner flag on one platform user (C1); MFA enrolment, recovery codes and trusted devices (C60); persistent-login flag and token rotation records (C61).
- Student soft-delete reason, actor and timestamp, plus a photo-erasure log that includes backup expiry (C6, C33, C40).
- qc_records.disposition and cost-liability fields; reprint_requests with charge responsibility and rate source (C31, C38, C57).
- Print Order status values from C10; separate quote acceptance record that locks pricing (C18).
- Delivery acknowledgement at several levels: Production Manager dispatch, vendor status, Principal receipt, Teacher distribution (C26).
- complaints.priority, response and resolution deadlines, escalation history and reopen window (C44, C56).
- Document types and per-seller numbering and GST settings; payment status values Initiated, Pending, Successful, Failed, Cancelled (C81, C78, C87).
- Separate ledgers: customer payments, vendor collections, Sub Vendor payables, platform fees, commissions, refunds, wallets; settlement requests; financial periods and adjustment entries (C80, C77, C85).
- sales_person attribution on orders and commission eligibility rules (C71, C72).
- Offline record IDs and sync status for mobile collection (C43, C68).

## 18. Business rules catalogue

Each rule has a stable ID so tickets and test cases can refer to it. The last column shows the rule's final standing after the 89 decisions: Active means it stands as written in the draft; Changed or Replaced names the decision that altered it, and the rule is stated in its final form.

### 18.1 Tenancy and access

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-001 | A Sub Vendor cannot create a Sub Vendor. | Active |
| BR-002 | A client has exactly one owning vendor at any time; a separate servicing Vendor is recorded. | Changed (C53) |
| BR-003 | Only Super Admin can transfer a client to another vendor. | Active |
| BR-004 | A Sub Vendor can never read its parent's direct clients or sibling Sub Vendors' data. | Active |
| BR-005 | A Main Vendor views Sub Vendor clients and projects but cannot edit or delete them without Super Admin approval. | Active (C11) |
| BR-006 | Access to a module does not grant create, edit, delete or approve actions in it. | Active |
| BR-007 | A Main Vendor cannot create a client inside a Sub Vendor's profile. | Active |
| BR-008 | Suspending a vendor disables login and changes, keeps data and ownership, and is audited. | Active |
| BR-009 | A Production Manager with no vendor assignment sees no vendor data. | Active |
| BR-010 | Removing a Production Manager assignment revokes access on the next request. | Active; active jobs must be transferred (C47) |
| BR-011 | Admin and Super Admin cannot use the mobile app. | Active |
| BR-012 | An Admin cannot grant permissions beyond their own. | Active |
| BR-013 | No user can promote themselves to Super Admin; only the Primary Owner appoints Super Admins. | Changed (C1) |
| BR-014 | Authorisation is checked on the server for every request, even when the client sends a valid-looking ID. | Active |

### 18.2 Registration and authentication

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-020 | Public sign-up never grants an active role; it creates a pending account. | Active (C2) |
| BR-021 | Mobile OTP and email verification are both required to complete sign-up. | Active |
| BR-022 | Pending users cannot open protected modules. | Active |
| BR-023 | Vendor code is system-generated, unique, starts at mID1008, increments and is never reused. | Active |
| BR-024 | School code is typed by the school, unique, normalised for case and spaces. | Active |
| BR-025 | An unknown or inactive vendor code at sign-up produces an error, not a fallback. | Active |
| BR-026 | A blank vendor code routes the applicant to the Default Vendor. | Active (C52) |
| BR-027 | Super Admin sign-in needs email or OTP verification each time. | Active, plus mandatory MFA (C60) |
| BR-028 | Access tokens last 60 minutes; refresh tokens expire after 90 days of inactivity. | Replaced: 15-minute tokens, 365-day login for school-side roles (C61) |
| BR-029 | Password change, disable or role change revokes sessions. | Active; suspension and incidents also revoke (C61, C66) |
| BR-030 | OTP expires, works once, and has retry and resend limits. | Active |
| BR-031 | A client added by its parent vendor needs no further approval; credentials go by email and SMS. | Active |

### 18.3 Student data

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-040 | Admission Number is unique within a school. | Active |
| BR-041 | A Teacher cannot edit Admission Number; a wrong one is fixed by deactivating and re-adding. | Active (C24) |
| BR-042 | Students are never hard deleted by any role. | Changed: only Super Admin permanently deletes (C6) |
| BR-043 | Soft delete is allowed only while the project is in Draft or Data Collection. | Active; soft delete also erases the photo (C6, C33) |
| BR-044 | After printing starts, the record cannot be edited; a fix is a reprint request. | Changed: staged locking (C7) |
| BR-045 | Photos stay editable until the Teacher sends the record to print and it is printed. | Changed: edits end at Verify & Lock; later photo changes use the change-request flow (C7) |
| BR-046 | An unassigned Teacher sees an empty roster. | Active |
| BR-047 | Teachers add students only in assigned classes and as Form Settings allow. | Active (C24) |
| BR-048 | Duplicates are matched on school and Admission Number, never name alone. | Active |
| BR-049 | Teacher and Staff screens never show national ID, income, fee balance or vendor margin data. | Active (C28) |
| BR-050 | Teacher reprint requests apply only to students of assigned classes. | Active |

### 18.4 Photos

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-060 | Matching tries Admission Number first, then Roll Number inside the chosen class. | Active |
| BR-061 | A photo key that matches two students is applied to neither and flagged. | Active |
| BR-062 | Originals are never overwritten. | Active (C33) |
| BR-063 | One failed image never stops a batch. | Active (C20) |
| BR-064 | Uploads never wait for AI; processing runs on the queue, preferably off-peak. | Active (C20) |
| BR-065 | Photo review decisions are stored with actor and time. | Active (C29) |
| BR-066 | Camera captures sync once even if retried, using an idempotency key. | Active (C43, C68) |
| BR-067 | Processed photos are 1:1 square. | New (C3) |

### 18.5 Proof, order, production

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-070 | Rejecting a proof needs at least one tag and remarks. | Active |
| BR-071 | Proof approval does not create a Print Order. | Active (C18) |
| BR-072 | Production never starts without a confirmed Print Order, released to production and started by the Production Manager. | Active (C13) |
| BR-073 | Approved template versions are immutable; a material change needs a new version and fresh approval. | Active |
| BR-074 | A project can have many Print Orders, each tracked separately. | Active |
| BR-075 | A confirmed order is never silently edited; changes create a new version. | Active |
| BR-076 | Only a QC Inspector or Production Manager can perform QC. | Active |
| BR-077 | Failed QC cards form a linked Reprint Sub-Batch; passing cards continue. | Active; disposition required (C31) |
| BR-078 | Each production stage stores actor, start, end and remarks. | Active (C45) |
| BR-079 | Delivered requires an earlier Dispatched state. | Active |
| BR-080 | A Production Manager marks Delivered only for direct delivery, with receiver name and signature or photo. | Active |
| BR-081 | A reprint adds billable cards and never changes the student count. | Active |
| BR-082 | A Production Manager cannot change approved data or designs or authorise extra quantity. | Active |
| BR-083 | Only the Production Manager starts printing; Print Operators cannot. | New (C13) |
| BR-084 | Proof approval authority defaults to the Principal and may be delegated; every revision needs fresh approval. | New (C36) |

### 18.6 Finance and service

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-090 | Payment is confirmed only by a verified gateway webhook, never by the browser redirect. | Active (C87) |
| BR-091 | The same webhook event must not credit money twice. | Active (C87) |
| BR-092 | Partial payments are supported; default is 50% advance and 50% before dispatch. | Resolved (C82) |
| BR-093 | Reaching the wallet credit limit blocks new orders automatically. | Active (C76) |
| BR-094 | A Main Vendor sees Sub Vendor billing values and margins, not Sub Vendor overhead costs. | Active (C27, C83) |
| BR-095 | A client never sees vendor margins or another client's ledger. | Active |
| BR-096 | Every complaint has a unique number and an assignee. | Active |
| BR-097 | Master catalogue items are only soft deleted. | Active |
| BR-098 | Clients see milestones, not internal tasks. | Active (C51) |
| BR-099 | Task notifications fire on assignment, 72 hours before the due date, and when overdue. | Active |

## 19. Workflows with failure paths

Each workflow lists the happy path, then the failure and edge cases developers must handle. Rule IDs refer to section 18.

### 19.1 Vendor applicant sign-up and approval
- The applicant enters name, email, mobile, password, company name and an optional vendor code.
- The system validates formats, checks email and mobile are unused, and checks any vendor code (exists, active, allowed to have Sub Vendors).
- The system creates the user and vendor as Pending and sends an email verification link and a mobile OTP.
- The applicant completes both verifications; the account stays pending.
- The linked Main Vendor (or the Default Vendor's queue) reviews it; Super Admin can override and assigns the final role and parent (C2, C41).
- On approval the system generates the next mID vendor code, activates the account and sends credentials by email and SMS. On rejection the applicant receives the reason.

Failure paths: unknown or inactive code blocks with a clear error (BR-025); expired, wrong or over-limit OTP locks attempts for a period and offers a restart; unverified email keeps the application out of the ready queue; a Default Vendor change does not move existing applicants (C52); a pending applicant who logs in sees only the status page.

### 19.2 School Admin sign-up

The school enters name, email, mobile, password, school name and a school code; the system normalises and checks the code, runs the same verification, and creates a Client under the Default Vendor as Pending. After approval the Principal logs in with the school code. Failure paths: duplicate school code returns an error without suggestions; the school cannot choose or change its vendor; a later Principal change follows the audited handover.

### 19.3 Vendor adds a client

The vendor enters school or company name, contact person, mobile, email, address, state, district, city, PIN, GSTIN, delivery mode and client type. The system generates a unique school code unless the vendor's own passes uniqueness, creates the client owned by that vendor, self-approves it and creates the Principal login. Credentials go to the client by email and SMS; the vendor never sees the password. Failure paths: duplicate code, invalid GSTIN format, email or mobile already used by another client user (link only after Super Admin review), a Main Vendor trying to create a client under a Sub Vendor.

### 19.4 Student data import
- From Dashboard, Upload Data, the user picks vendor, client and project; inside a project they start at Project Data.
- The system hashes the file and warns if it was already imported to this project, detects columns and types, and shows a preview.
- The user maps columns by dropdown (saved mapping profiles can be reused).
- The system validates every row: required fields, formats, duplicates inside the file and against existing students.
- The user chooses update, skip or mark conflict for duplicates and confirms.
- The system creates or updates students in a batch and records accepted and rejected counts with a downloadable error file.

Failure paths: 50,000+ rows run in chunks as a background job with progress; a mid-file failure marks the batch partial and an identical idempotency key re-run creates no duplicates; wrong header row can be chosen before mapping; an unmapped required field blocks confirmation; importing into a project already locked for production is blocked.

### 19.5 Bulk photo matching and AI processing

The user uploads a ZIP or folder; files match by Admission Number then Roll Number within the class; results show Matched, Unmatched and Duplicate; the user fixes unmatched items and applies matched photos; AI jobs for face detection, crop to 1:1 and background removal run through the queue; each photo shows queued, processing, success, failed or needs review; the user approves, rejects or reprocesses and the decision is saved; approved results replace the active photo while the original stays recoverable. Failure paths: one photo matching two students is applied to neither; a corrupt image fails alone with a reason; no face or multiple faces go to needs review; low resolution raises a warning.

### 19.6 Teacher camera capture

The Teacher opens an assigned student, taps Capture, frames the photo in the 1:1 locked cropper, confirms, and the app checks resolution and size locally, then uploads with an idempotency key (offline captures wait in an encrypted local queue as Pending upload). When back online it syncs once, the server attaches the photo and triggers the AI pipeline. Failure paths: a student outside the Teacher's classes is rejected; a student already in printing blocks the upload and suggests a reprint request; repeat uploads return the existing result.

### 19.7 Design, proof and approval

The vendor or designer selects or builds a template, binds variable fields to data columns, sets bleed and DPI, assigns it to groups and generates the sample proof (version 1). The Principal or delegate approves or requests changes. Failure paths: a template changed after approval creates a new version and returns the project to proof; approving an older version is refused with a note that a newer one exists; proof generation failures list the failing records; where approval is not required the vendor uses Bypass with justification.

### 19.8 Quote to confirmed Print Order

The vendor sends the quote; the school representative accepts (pricing locks); the vendor generates, verifies and confirms the Print Order; payment eligibility is checked; the Production Manager receives it. Failure paths: an expired quote cannot be accepted; a quantity different from the quote forces a revised quote; reaching the wallet credit limit blocks the order; a second open order for the same students warns but does not block, since several orders per project are allowed.

### 19.9 Production and QC

The Production Manager verifies and queues, starts printing, records QC and the finishing stages, and marks Ready for Dispatch. Failure paths: a design or data issue found in QC sets a hold flag and notifies the vendor (the Production Manager cannot change approved data); repeated failures increment an attempt count; an operator updating a stage not assigned to them is blocked.

### 19.10 Correction and reprint

Corrections follow student or parent, Class Teacher endorsement, Principal sign-off. Reprints follow the chain in 14.9. Failure paths: a student outside assigned classes is rejected; a reprint for a card not yet printed suggests correcting the record; a defect reprint after delivery is free under policy (C38); the same card requested twice is flagged.

### 19.11 Dispatch and delivery

The Production Manager records dispatch with courier, tracking, package count and quantity; delivery is confirmed by courier API, vendor proof or Production Manager direct-delivery evidence; the Principal acknowledges receipt and Teachers confirm distribution (C26). Failure paths: partial delivery stays open until the full quantity is delivered; a failed attempt records the reason and allows another; a courier API outage allows manual update; marking Delivered before Dispatched is refused.

### 19.12 Public order to internal project

A customer designs a card, enters data or uploads a file, picks options and pays through Razorpay or checks out as a guest. After the verified webhook, the system creates a public_orders record with an idempotency key, routes it to the Default Main Vendor retail subsidiary (C67), creates the customer as a client, the project with design JSON and data, and the Print Order linked to the payment. The vendor sees a production-ready project with no re-entry; the customer gets email and SMS confirmation and tracking. Failure paths: a webhook that arrives twice is handled once; a webhook before the browser redirect is handled normally; payment failure lets the customer retry; invalid design JSON holds the order with an alert and customer contact; if the retail subsidiary is misconfigured or inactive, the order goes to a Super Admin exception queue.

### 19.13 Payment webhook handling

Razorpay posts an event; the system verifies the signature and stores the raw event reference; looks up the event ID and returns success without action if it was processed; checks order, amount and currency (mismatch is flagged for review and the order is not marked paid); on success records the payment, updates the invoice and wallet ledger and sends the notification. Out-of-order events, such as a refund before capture, are queued and applied in the correct order.

## 20. Web API design (proposed)

The mobile endpoints in section 15.3 stay as documented. The web API below is proposed engineering design; developers may change names but must keep the rules.

### 20.1 Conventions

| Topic | Rule |
| --- | --- |
| Base path and versioning | /api/v1 for new web endpoints |
| Authentication | Bearer access token; role and tenant read from the verified token and server relationships |
| Authorisation | Every handler checks permission key, tenant scope and assignment scope before touching data; unauthorised collections return an empty list, never another tenant's rows |
| Pagination | page and page_size or cursor; default 50, maximum 200; large lists never returned in one response |
| Idempotency | Idempotency-Key header on imports, order creation, photo upload, reprint creation, payments and status transitions; replays return the first result |
| Errors | JSON with code, message, field errors and request ID; no database details exposed |
| Concurrency | Optimistic locking with a version field on orders, quotes and templates |
| Long jobs | Return 202 with a job ID; poll or receive a push on completion |
| Files | Pre-signed upload URLs for large files; downloads through short-lived signed URLs, each audited |

### 20.2 Endpoint groups

| Group | Endpoints | Key rules |
| --- | --- | --- |
| Auth | POST /auth/signup/vendor, /auth/signup/school, /auth/login, /auth/verify-otp, /auth/refresh, /auth/logout, /auth/forgot-password, /auth/reset-password | Pending accounts get a restricted token; MFA by role (C60) |
| Applications | GET /applications, POST /applications/:id/approve, /reject | Linked Main Vendor and Super Admin; approval sets role and parent and generates the vendor code (C41) |
| Vendors | GET, POST /vendors, PATCH /vendors/:id, POST /vendors/:id/suspend, /reactivate | Sub Vendor creation limited to own tree |
| Staff and Production Managers | POST /staff, POST /pm-assignments, DELETE /pm-assignments/:id | Audited; effect immediate (C47) |
| Roles | GET, POST, PATCH /roles, GET /permissions | Cannot exceed the creator's permissions |
| Clients | GET, POST /clients, PATCH /clients/:id, POST /clients/:id/deletion-request, /transfer-request | No direct delete; transfer needs Super Admin (C53) |
| Projects | GET, POST /projects, PATCH /projects/:id, GET /projects/:id/summary | Sub Vendor projects view-only for the Main Vendor |
| Import | POST /projects/:id/imports, GET /imports/:id, POST /imports/:id/confirm, GET /imports/:id/errors | 202 with job ID for large files |
| Students | GET, POST /students, PATCH /students/:id, POST /students/:id/verify, /deactivate, /reactivate | Permanent delete is a Super Admin-only action (C6); Admission Number read-only for Teachers |
| Form settings | GET, PUT /clients/:id/form-settings | Controls field visibility and required flags |
| Photos | POST /projects/:id/photos/match, /photos/apply, /photos/ai-jobs, GET /photos/ai-jobs/:id, POST /photos/:id/review, /photos/:id/reset | Originals never overwritten; output 1:1 |
| Templates | GET, POST /templates, POST /templates/:id/versions, POST /groups/:id/assign-template | Approved versions immutable |
| Proofs | POST /projects/:id/proofs, GET /proofs/:id, POST /proofs/:id/review, POST /projects/:id/approval-bypass | Tags and remarks required for changes; bypass needs justification |
| Products | GET, POST /products, PATCH /products/:id | Soft delete only |
| Quotes | GET, POST /quotes, POST /quotes/:id/send, /accept, /reject, /revise, GET /quotes/:id/pdf | Accept locks pricing (C18) |
| Print Orders | GET, POST /orders, POST /orders/:id/confirm, /cancel, /change-requests, GET /orders/:id/manifest | Confirm checks the guards in C13 and C18 |
| Production | GET /production/queue, POST /jobs/:id/start, /stage, /qc, /dispatch, GET /jobs/:id/events | Production Manager only to start and to mark Ready for Dispatch |
| Reprints and corrections | GET, POST /reprints, /corrections, POST /reprints/:id/decision | Chain per C25; class scoping enforced |
| Delivery | POST /orders/:id/deliveries, POST /deliveries/:id/confirm, /acknowledge, /dispute | Multi-level acknowledgement (C26) |
| Complaints | GET, POST /complaints, POST /complaints/:id/assign, /resolve, /reopen, /close | SLA due date from priority (C44) |
| Finance | GET /invoices, POST /payments/offline, /payments/online/initiate, /webhooks/razorpay, /refunds, GET /wallet, POST /wallet/topups, GET /ledger | Webhook verifies signature and is idempotent (C87) |
| Tasks | GET, POST /tasks, PATCH /tasks/:id | Server persisted |
| Reports | GET /reports/:type | Tenant-scoped server aggregation |
| Settings | GET, PUT /settings/:scope | Secrets write-only |
| Notifications | GET /notifications, POST /notifications/:id/read, PUT /notification-preferences | In-app inbox plus channel preferences |
| Public | GET /public/products, /public/templates, POST /public/orders, GET /public/orders/:token | Guest tracking uses a signed token, not a guessable ID |

## 21. Validation rules

These are recommended defaults, configurable where marked. All validation runs on the server; the UI repeats it only for convenience.

| Field or input | Rule |
| --- | --- |
| Mobile number | Required for registration; Indian 10-digit mobile with optional +91; unique per account type |
| Email | Standard format; verified before activation; case-insensitive uniqueness |
| Password | Minimum 8 characters with upper case, lower case, digit and symbol; policy configurable; never logged or returned |
| School code | 3–20 letters and digits, one case, trimmed, unique |
| Vendor code | Generated only; entered at sign-up only to select a parent |
| Admission Number | Required, trimmed, unique within the school, compared case-insensitively; immutable for Teachers |
| Student name | Required; Unicode for Hindi and regional names; maximum length set by the card template |
| DOB | Valid date, not in the future, plausible for the school type |
| Blood group | One of A+, A−, B+, B−, AB+, AB−, O+, O− |
| GSTIN | 15 characters in GST format; optional unless the client is billed with GST |
| PIN code | 6 digits |
| Aadhaar and other sensitive fields | Only if enabled in Form Settings; stored securely; never shown to Teachers or Staff unless allowed (C28) |
| Excel or CSV | .xlsx, .xls, .csv; maximum size configurable; header row selectable; empty files rejected |
| Photo file | JPG, PNG or WebP; maximum size configurable; checked for corruption, orientation and resolution; 300 DPI equivalent minimum for print images |
| Photo ZIP | Files named by the convention in 14.4 or matched by a selected column; folder depth and file count limits configurable |
| Quantity | Positive integer; cannot exceed eligible student records unless the order type is accessories or replacements |
| Proof rejection | At least one tag and non-empty remarks |
| Reprint reason | One of: lost, damaged, incorrect details, printing defect, photo changed, duplicate requested |
| Dispatch | Courier or driver, tracking reference, package count and quantity sent are all required |
| Delivery by Production Manager | Receiver name and a signature or photo |
| Payment amount | Positive; never above the invoice balance for partial payments |
| Dates and times | Stored in UTC, shown in the user's local time (India Standard Time by default) |

Error responses name the field and the fix, never blame the user, and never reveal whether an email or mobile number exists during login or password recovery.

## 22. Print engine specification

Inputs: the approved template version (design JSON, bleed, DPI, canvas size); student records for the selected groups with photo versions as frozen in the render manifest; print settings (output type, crop marks, colour bars, ICC profile, imposition such as 8-up or 10-up, page ordering).

Processing:
- Create a render job record with ID, order, parameters and status.
- Validate: required fields, photo resolution, fonts embedded or embeddable, template version approved. List failures per record; the user fixes or excludes them.
- Split records into chunks across the worker pool (SOW: 16 Puppeteer workers).
- Render each chunk from HTML to PDF, persisting progress after each chunk and retrying a failed chunk without restarting the job.
- Assemble chunks in deterministic order and apply bookmarks, crop marks, colour bars and the ICC profile.
- Store the result in private storage with a checksum and write the checksum into the render manifest.
- Notify the requester and offer a resumable download.

At Print Order confirmation, freeze a render manifest of record IDs, field values, photo versions, template version and output checksum so reprint disputes can be resolved.

| Output | Use |
| --- | --- |
| Single PDF with bookmarks | Complete project archive |
| Class-wise or group-wise PDFs | Batch printing by class |
| Individual PDFs | Digital delivery to recipients |
| Print-ready PDF | Bleed (3 mm), crop marks, colour bars and embedded ICC profile for the press |
| Watermarked sample PDF | Proof sent to the school |

Quality controls: CMYK accuracy through the embedded profile; minimum 300 DPI image check with warnings; fonts embedded; barcode and QR validation with variable data resolving correctly; a pre-flight report listing missing photos, overflow text, low-resolution images and font substitution. When a job is resumed or regenerated it must begin from the page where the last generated file ended (SOW); define how this works at chunk boundaries before building. The exact PDF/X profile and imposition are still pending the printing team.

Performance test profile. The 10,000-cards-in-8-seconds target is meaningful only with a fixed profile, so record these before measuring:

| Item | To define |
| --- | --- |
| Server | CPU count and type, RAM, disk, worker count |
| Software | Browser engine, Node and PDF library versions |
| Card design | Front and back, layers, fonts, photo size and format, barcode count |
| Output | DPI, compression, imposition, ICC profile, crop marks |
| Procedure | Cold and warm runs, repetitions, includes file assembly and storage write |
| Reporting | Median and p95 times, memory peak, failure count |

Test the Hostinger KVM2 VPS named in the SOW early. If it cannot meet the target, agree a different target or hardware before commitment.

## 23. Current-code gaps to close

These defects and missing pieces were reported in the Web and App documents; each maps to a requirement above.

| # | Gap | Fix |
| --- | --- | --- |
| 1 | Web sign-up creates a student SchoolUser | Separate vendor and school sign-up with pending approval (13.1) |
| 2 | Forgot-password sends OTP but has no entry or reset screen | Complete the OTP flow (13.5) |
| 3 | Demo accounts give token-less sessions | Remove from production |
| 4 | No real Client login | Create client accounts on Add Client (14.1) |
| 5 | Legacy roles with no creation path | Remove or map into the role builder |
| 6 | Production Manager has no vendor assignment | Assignment model and audit (C47) |
| 7 | No Admin to Production Manager to Vendor handoff | Implement with assignment |
| 8 | No client proof review or approval workflow | 14.6 |
| 9 | Photo review state not saved | Persist with audit (14.4) |
| 10 | No delivery-marking screen for Production Manager | 14.9 |
| 11 | Template print orders stay pending and are not tied to production | Link Print Order to production job (14.7, 14.8) |
| 12 | Tasks, files, products and some pages use browser storage | Move to backend persistence |
| 13 | No backend reports endpoint | 14.14 |
| 14 | Role Management is display-only | Role builder (14.15) |
| 15 | Settings are browser-local | Server settings (14.15) |
| 16 | Notifications for handoffs, QC and dispatch missing | 14.16 |
| 17 | Teacher camera is a mockup | Real capture (14.4) |
| 18 | Staff maps through Teacher | Separate Staff model (14.13) |
| 19 | Student QR, PDF, share and vCard not working | 15.4 |
| 20 | Unassigned Teacher sees whole school | Empty roster (14.3) |
| 21 | Teacher reprints not class-scoped | Backend scoping (14.9) |
| 22 | Principal attendance entry non-functional, hard delete exists, no Reject on proof | 14.3 and 14.6 |
| 23 | Two Teacher correction screens, one not saved | Single canonical flow (14.3) |
| 24 | Mobile source for role-wise screens could not be verified | Audit the Flutter repository before estimating |

## 24. Dependencies and assumptions

Needed from SHRI ENTERPRISES: the current database schema and sample data for migration planning; Teacher data-entry web links to integrate; brand assets (logos, colour codes, font files, existing templates); Google Play Store developer account access; VPS and domain names before integration testing, with SSL certificates; Razorpay merchant account and API keys; WhatsApp Business API credentials or approval of a third-party provider; courier or Shiprocket account details if tracking is integrated; the 4K reference screencast named in the SOW, used as the internal performance benchmark.

Assumptions: modern browsers (last two versions of Chrome, Firefox, Safari and Edge); minimum 10 Mbps for bulk uploads; existing Flutter and web code is used as a base only where it meets this specification, and the gaps in section 23 are rebuilt; Sub Vendor accounts are single-seat at launch (C54); mobile checks on iPhone 12, Galaxy S21 and iPad.

## 25. Additional acceptance scenarios from the draft

These add to the decision-linked tests in section 8.2.

| Scenario | Expected result |
| --- | --- |
| Production Manager assignment | An unassigned manager sees nothing; an assigned manager sees only assigned vendors; removal revokes access at once |
| Admission Number | A Teacher cannot edit it; a wrong record is deactivated and a corrected one created with an audit trail |
| Teacher class scope | An unassigned Teacher gets an empty roster; an assigned Teacher sees only mapped classes |
| Reprint accounting | An approved reprint adds billable quantity and leaves the student count unchanged |
| QR security | The token cannot be enumerated; verification shows only approved fields; revoked or invalid tokens fail safely |
| Large project | 50,000+ records can be browsed, grouped and previewed without crashing |
| Staff separation | A Staff account cannot call Teacher roster or attendance endpoints |
| Persistence | Tasks, settings, proofs, production and reports survive logout, refresh and use by another authorised user |

## 26. Change control

Record every further decision with its date, approver and affected sections, and update this document and its test cases together. Any item still labelled Recommended, Pending or Developer to recommend remains a proposal until the owner approves it in writing. This document replaces the PRS v1.0 draft wherever the two differ.