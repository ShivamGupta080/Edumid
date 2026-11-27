8. Super Admin
Super Admin runs the platform day to day: vendor onboarding, school assignment, project setup oversight, AI photo queue, proof and order oversight, support, finance verification (when permitted) and e-commerce assignment. It is the most queue-heavy role, so the dashboard and task center are the main entry points.
8.1 Role profile and surface
Surface
Web portal (W).
Scope
Whole platform, within permissions assigned by the Primary Owner.
Landing screen
Dashboard (tile grid with SLA-first ordering).
Top queues
Vendor applications, vendor assignment, school onboarding, tickets, orders awaiting confirmation, AI failed / needs review, payment verification, permanent-deletion approvals.
Special actions
Add Vendor, vendor code issue / revoke, assign Main Vendor for public orders, project lock override, permanent deletion (Super Admin-only).
8.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
Platform KPI tiles
See tile table below; tiles reorder by urgency (overdue first) and are role-permission aware.
Open tile queue
Queues summary
Compact cards for vendor applications, vendor assignment, school onboarding, tickets, orders awaiting confirmation, AI queue, payment verification.
Open queue, Assign to me
Vendor Management
Add Vendor
Form F1 with save-as-draft; sends onboarding invite to vendor admin.
Save, Submit
Vendor application review
Split view: application summary and documents on the left, checklist and decision panel on the right (Approve / Reject / Need More Information).
Approve, Reject, Request information, Assign reviewer
Vendor directory / list
Standard list with hierarchy toggle.
Open, Suspend, Export*
Vendor profile / details
Vendor record (section 5.4).
Edit, Assign schools
Vendor code issue / validation / revocation
Code register with validation status; revoke is type-to-confirm with impact list.
Issue, Validate, Revoke
Assign Main Vendor / Sub Vendor
Assignment dialog from vendor or school record; shows capacity and current load.
Assign
Vendor hierarchy
Tree of Main → Sub Vendors.
Expand, Open
Onboarding checklist
Per-vendor checklist: documents verified, code issued, users created, first school assigned.
Tick items*, Open document
Activation / suspension; Documents / KYC; Performance / SLA; Activity / audit
Tabs on vendor record.
Activate, Suspend, Verify document
School & Client Management
Add school / client
Form F2.
Save, Submit
Applications
Incoming school applications with source and age.
Review, Convert to school
Pending assignment
Schools awaiting vendor; shows default routing suggestion and capacity.
Assign, Override suggestion
School / client list; profile / contacts; independent campus records; school status
School list and record (section 5.2); campuses are separate records.
Open, Edit, Suspend
Vendor assignment / reassignment (authorised)
Reason-required reassignment with impact list of open projects and orders.
Reassign
Documents; history / audit
Tabs on school record.
Upload, View
Projects
Create project
Wizard F3.
Create
Project list
List with progress, proof status, order status, deadline.
Open, Filter, Export*
Project setup / academic year; products / scope
Setup tab; not editable for locked products after order confirmation.
Edit
Data-collection progress
Class-wise progress and field staff activity.
Open class, Nudge vendor
Design selection / assignment rules; proof review / approval status
Read and, where permitted, act on rules and proof (section 5.6).
Open rules, Open proof
Lock / reopen (authorised); project staff assignment; milestones; archive
Project actions with reason dialogs.
Lock, Reopen, Assign staff, Archive
Student & Staff Data
Student directory; student details
Platform-wide search with scope filters; Student record (section 5.1).
Open, Filter
Bulk import
Import wizard (section 4.5).
Upload, Map, Confirm
Incomplete data queue; missing photo queue; photo capture status
Filtered student lists with counts by school/project; “Nudge” sends reminder to vendor / school.
Nudge, Assign Field Executive
AI Photo Studio / processing; AI queue
Queue by status (Queued, Processing, Success, Failed, Needs Review) with attempt count and reason; side-by-side original vs processed.
Retry*, Accept, Use original, Escalate
Data correction requests
Cross-school queue of correction requests awaiting Super Admin decision.
Approve, Reject, Return
Teacher / staff / principal / driver directory
Read-mostly directory with role and scope.
Open, Deactivate*
Quality reports
Completeness, duplicates, quality failures by school.
Export*
Soft-delete / restore (scope-limited); permanent deletion approvals
Soft-delete restore list; Permanent deletion queue (type-to-confirm).
Restore, Approve permanent deletion
Design & Proof
Design catalog; design templates
Gallery with front/back preview, status, product type.
Add*, Retire*
Project design assignment; rule builder
Rule builder (F7) with live match counts.
Save rules
Preview samples / real student data
Preview toggle.
Preview
Proof review queue; proof approval / version history
Queue of proofs by project and age; opens proof review screen.
Review, Approve*
Project-level lock; approved proof distribution
Lock status and distribution list (who received approved proof).
Lock, Reopen, Resend
Print Orders
Order list with status tabs
Draft, Awaiting Confirmation, Confirmed, In Production, Partially Dispatched / Dispatched, Delivered / Closed, On Hold / Cancelled.
Open, Filter, Export*
Order details
Order record (section 5.5); locked fields marked.
Hold, Cancel, Request reprint
Correction / reprint requests; order audit
Queue and audit tab.
Approve*, Reject
Production
Production queue
Cross-vendor queue with vendor priority and SLA.
Open job
Production Manager assignment (authorised)
Assign PM to vendor.
Assign
Task details; production file readiness
Job record; readiness checklist status.
Open
Priority and schedule view (vendor priority preserved)
Read view; priority is vendor-set and not editable here unless explicit permission exists.
View
Printing status; quality control; reprint request workflow; dispatch queue
Read and exception handling views.
Approve reprint*, Open
Delivery & Logistics
Dispatch records; shipment / delivery batches
Dispatch list with batch and quantities.
Open
Tracking / courier details (if integrated); partial delivery
Tracking link and partial status.
Open tracking
Delivery confirmation; school / vendor confirmation
Shows who confirmed and received quantity.
Request confirmation
Undelivered / exception queue
Discrepancies and overdue deliveries.
Escalate, Open ticket
Support
Open tickets; ticket assignment; ticket details
Standard ticket UI (chapter 21).
Assign, Reply, Escalate
Category / priority; internal vs customer reply; escalation; resolution / reopen; SLA analytics
Ticket actions and analytics tabs.
Resolve, Reopen
Finance (permission-dependent)
Invoices; payment records; payment verification
Invoice list and verification queue (F13).
Verify, Reject
Vendor billing; e-commerce payments; GST / HSN / SAC; financial permissions; finance reports
Finance views per permission.
Open, Export*
E-commerce / Public Orders
Public orders; pending assignment queue
Orders from the public storefront awaiting Main Vendor assignment.
Assign Main Vendor
Assign Main Vendor; Main Vendor routing to authorised Sub Vendor
Assignment dialog; routing visibility after Main Vendor acts.
Assign, Reassign
Customer / price / payment view by permission; advance / payment verification
Restricted panels.
Verify payment
Order progress; customer-visible milestone updates
Milestone timeline with “visible to customer” markers.
Post milestone update
Reports
Reports catalogue
Schools / clients, vendor performance, student data completion, photo processing, project / proof, orders, production, delivery, SLA / support, finance.
Run, Schedule*, Export*
Settings
User & role permissions; notification preferences / templates
Users, roles and templates within Super Admin’s permission.
Edit
Products / price lists; GST configuration; SLA policy; default routing
Configuration screens with effective-dated changes.
Edit
Academic-year / class configuration; AI pipeline settings; audit log
Config and audit.
Edit, Filter
8.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Open tickets
Tickets not Resolved/Closed; escalated shown as sub-count
Support › Open tickets
Awaiting verification
Records in Pending Verification across all schools
Student directory › Verification = Pending
Active clients
Schools with status Active
School list › Active
Pending vendor applications
Submitted + Pending Review
Vendor application review › Pending
Vendor assignment queue
Schools in Pending Assignment
School & Client › Pending assignment
Pending school onboarding
Schools in New / Setup
School applications
Projects in progress
Projects Active
Project list › Active
Orders awaiting confirmation
Orders Awaiting Confirmation
Print Orders › Awaiting Confirmation
Orders in production
Orders In Production
Print Orders › In Production
Dispatch / delivery pending
Pending Dispatch + Dispatched not Delivered
Delivery & Logistics › Pending
SLA due today / overdue
Tickets and tasks with SLA due today / past due
Support › SLA due / overdue
Data / photo collection progress
Collected ÷ expected students, by project
Projects › Data-collection progress
AI failed / needs review
Photos in Failed or Needs Review
AI queue › Failed / Needs Review
Payment verification queue
Payments Pending Verification (permission-dependent)
Finance › Payment verification
Permanent deletion requests
Pending permanent-deletion approvals
Student & Staff Data › Deletion approvals
8.4 Key screen specifications
Vendor application review
A split-view decision screen designed so a reviewer can decide without leaving the page.
Left panel
Applicant summary (type, legal name, contacts, service area, capabilities, declared experience), documents viewer with per-document status (Pending, Verified, Rejected, Expired), format checks for PAN / GSTIN / IFSC.
Right panel
Onboarding checklist, duplicate-vendor warning, reviewer notes (internal), decision area.
Decisions
Approve (issue vendor code, optionally assign schools), Reject (reason required), Need More Information (message to applicant, items requested, due date).
On approve
Status Approved → Active after assignment / activation; invitation emailed to vendor admin; vendor code displayed; audit entry written.
Edge cases
Duplicate PAN / GSTIN blocks approval until resolved; expired document shows warning chip; application older than 3 days shows SLA chip.
Vendor directory
Columns
Vendor name, code, type, status, Main Vendor, assigned clients, projects, application date, last activity, SLA %, actions
Filters
Status, type, state / service area, SLA below target, has open exceptions, onboarded date
Default sort
Last activity descending
Row actions
View, Assign schools, Suspend / Reactivate, Open audit
Bulk actions
Export*; Notify (announcement to selected vendors)
View toggle
List / Hierarchy (tree)
Vendor code management and default vendor routing
Vendor code register columns
Vendor code, vendor name, type, linked Main Vendor, code status, valid from, valid until (if applicable), created by, created date
Code actions
Generate code, Edit permitted details, Activate, Deactivate, Regenerate (if supported), View usage history, Revoke (type-to-confirm)
Usage history columns
Application ID, applicant, entered code, validation result, date and time, routing result
Default vendor settings
Enable / disable default routing, select default vendor, define fallback queue, authorised reviewers, notification recipients, escalation period, reassignment permissions
Rule
An invalid or missing vendor code follows the configured fallback process. The system must never silently assign an applicant to an unrelated vendor; every fallback and manual reassignment is recorded in audit.
Hierarchy guard
Vendor hierarchy views never expose a Sub Vendor’s data to another Sub Vendor, or Main Vendor direct clients to a Sub Vendor.
Pending assignment queue (schools)
Columns
School, city / state, source, age, students (est.), suggested vendor (rule-based), capacity of suggested vendor, actions
Row actions
Assign (accept suggestion), Assign another, Hold, Open school
Bulk actions
Assign selected to one vendor
Rules
Default Vendor assignment rules populate the suggestion; Super Admin may override with a reason.
SLA
Age chip turns amber at 24 h and red at 48 h (configurable).
AI photo queue
Operational monitoring of the asynchronous photo pipeline.
Columns
Student ref, school / project, status, attempt count, failure / review reason, submitted, last processed, actions
Status tabs
Queued, Processing, Success, Failed, Needs Review (counts live)
Row actions
Open compare view (original vs processed), Accept processed, Use original, Retry*, Request recapture (notifies Field Executive / school)
Bulk actions
Retry failed*, Request recapture for selected
Compare view
Original always untouched and viewable; processed result with crop overlay; reason chips (face not found, low light, blur, multiple faces)
Alerting
Failure rate above threshold raises a platform exception alert
Permanent deletion approvals
Columns
Student, admission number, school, requested by (role), requested on, reason, linked order / dispatch indicator, status
Detail
Shows retained record data, photos and derivatives, linked orders; warning if student appears in a confirmed order.
Actions
Approve (type-to-confirm admission number), Reject (reason), Return to requester
Audit
Both decision and execution are written to platform audit with before-state summary.
Print orders list
Columns
Order ID, school / project, products, locked quantity, amount (permission), status, production owner, vendor priority, SLA, dispatch progress
Filters
Status, vendor, school, project, priority, SLA state, date, has reprint, has hold
Default sort
SLA due ascending
Row actions
Open, Hold, Cancel, View production, View invoice
Rules
Locked columns (product, quantity, billing) show a lock icon; edit controls are absent once Confirmed.
E-commerce pending assignment
Columns
Order ID, customer (masked as needed), item summary, payment status, age, state / delivery PIN, suggested Main Vendor
Row actions
Assign Main Vendor, Verify payment (if permitted), Open order
After assignment
Main Vendor sees the order in its queue and routes to an authorised Sub Vendor; Super Admin sees the routing but not editing rights.
Reports catalogue
Layout
Card grid by category; each card shows description, last run and filters.
Report runner
Filter panel (date, vendor, school, project, status), preview table / chart, Export (CSV, XLSX, PDF), Schedule*
Reports
Schools / clients · Vendor performance · Student data completion · Photo processing · Project / proof · Orders · Production · Delivery · SLA / support · Finance
Large reports
Run as background jobs with notification and 7-day download link.
8.5 Forms and dialogs
Vendor application decision dialogs
Field
Type / control
Req.
Rules, validation and notes
Approve — vendor code
Text / System
Y
Generated or validated against pre-issued code; unique.
Approve — initial assignment
Typeahead
N
Optional schools to assign at approval.
Reject — reason
Dropdown + text
Y
Incomplete documents, Not eligible, Duplicate, Other; message sent to applicant.
Need More Information — items
Multi-select + text
Y
Which documents or details are needed; due date optional.
Assign / reassign vendor dialog
Field
Type / control
Req.
Rules, validation and notes
School(s)
Read-only list
Y
From selected rows.
Vendor
Typeahead
Y
Active vendors in service area first; shows workload.
Reason
Dropdown + text
C
Required for reassignment or overriding the suggested vendor.
Impact summary
Read-only
—
Open projects, orders and field staff affected by reassignment.
8.6 Workflows handled in this role’s UI
Onboard a vendor from application to active
Application arrives (or Super Admin uses Add Vendor).
Reviewer opens split view, verifies documents and format checks.
Decision: Approve / Reject / Need More Information.
On Approve the vendor code is issued; vendor admin invited.
Vendor completes profile and creates users; Super Admin assigns schools (or default routing does).
Vendor status becomes Active once assignment / activation is complete.
Assign a new school to a vendor
School is created or arrives from an application with status New.
If no vendor is chosen the school enters Pending Assignment.
Default routing proposes a vendor; Super Admin accepts or overrides with reason.
School status becomes Assigned; vendor sees it in Client / School Management.
Vendor sets up the project; school status progresses to Setup then Active.
Handle an AI Needs Review photo
Open AI queue › Needs Review.
Open compare view; check original and processed.
Accept processed, Use original, or Request recapture.
Decision updates photo status and notifies the owner.
If failure repeats, escalate to platform exception alerts.
Approve a permanent deletion
Request appears in Permanent deletion approvals.
Review the record, reason and linked orders.
Reject with reason or Approve using type-to-confirm.
System removes the record per approved policy and writes audit.
8.7 Permissions and restrictions
APPROVED RULE (carried from v1.0): Super Admin is the only role that may permanently delete a student platform-wide. Permitted soft-deletion by other roles retains record data and removes the active photo and derivatives. Vendor-set production priority is preserved; Super Admin views it but does not alter it independently.
The role can
The role cannot
Add and approve vendors, issue / revoke vendor codes
Assign and reassign vendors for schools; assign Main Vendor for public orders
Create and oversee projects; lock / reopen proof (authorised)
Monitor AI queue; accept or request recapture
Verify payments where permitted
Manage tickets and SLA
Approve permanent deletions
Start printing (PM-only) or edit confirmed order product / quantity / billing
Change vendor-set production priority independently
See finance data without finance permission
Expose internal notes to clients
Bypass audit (all actions are logged)
8.8 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Queue counts
Dashboard tile counts equal list totals after applying the tile’s filter; counts update within 60 seconds of a change.
Vendor approval
Approving a duplicate PAN/GSTIN is blocked; approving issues a unique code and triggers invitation.
Reassignment impact
Reassignment dialog lists open projects/orders; confirming updates vendor scope immediately and sends notifications.
Deletion
Type-to-confirm button stays disabled until the admission number matches exactly.
Scope
Super Admin with a restricted permission template sees only permitted menus; direct URLs to hidden screens show permission-denied.
E-commerce
A public order cannot be assigned to a Sub Vendor directly; only to a Main Vendor.
9. Main Vendor
The Main Vendor is the operational backbone for its schools: it onboards and manages direct schools, invites and scopes Sub Vendors, organises field collection, sets production priority, manages Production Managers and tracks delivery and finance within its authorisation. Its UI combines its own full operational scope with a view-only oversight window into its Sub Vendors’ work.
9.1 Role profile and surface
Surface
Web portal (W); responsive to tablet for supervisors on the move.
Scope
Own vendor organisation, its direct clients and projects, and its Sub Vendors’ assigned schools and projects (Sub Vendor data is view-only for oversight unless an explicit action is approved).
Landing screen
Dashboard.
Created by
Super Admin via vendor application and approval.
Key responsibilities
School/client management, Sub Vendor scoping, field operations, vendor-level production priority and PM assignment, delivery tracking, finance snapshot, public-order routing to authorised Sub Vendors.
9.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
Operational tiles
Assigned schools, Sub Vendors, active projects, field collection progress, orders and production, dispatch, tickets, finance snapshot (authorised).
Open tile list
Today board
SLA due today / delayed items across own and Sub Vendor scope, grouped by school.
Open item, Nudge Sub Vendor
My Vendor Profile
Business details; contacts; address / service area
Read view with Edit by request. Changes to legal name, PAN, GSTIN go through Profile update request approved by Super Admin.
Request update
Documents; vendor code; account status
Documents with expiry alerts; vendor code (read-only); status banner if suspended.
Upload, Replace
Profile update requests
History of requests with status and reviewer comment.
Track, Withdraw
Client / School Management
Add school / client
Form F2 (assigned to this vendor on creation).
Save, Submit
School list within scope; school profile
List with progress and status; record (section 5.2).
Open, Create project
Independent campus / location
Separate records for independent campuses.
Add, Open
Assign project; project history
Create / open projects for a school.
Create project
School onboarding progress
Checklist: contacts verified, principal invited, classes configured, project created.
Resend invite, Complete step
Contacts / communication
Client-visible messages and internal notes.
Message, Note
School reassignment request (if needed)
Request to Super Admin with reason.
Submit request
Sub Vendor Management
Add / invite Sub Vendor; Sub Vendor applications
Invite with email; applications from Sub Vendors awaiting Main Vendor review.
Invite, Review
Sub Vendor list; profile / contacts / documents; vendor code / relationship
List with status, schools, SLA; record (section 5.4).
Open
Assign authorised schools / projects
Scope dialog (below). Unassigned items disappear from the Sub Vendor’s view immediately.
Assign, Remove
Scope overview
Matrix of Sub Vendors × schools/projects with permission summary.
View
Performance / SLA; deactivate / remove assignment; audit
Scorecard, lifecycle actions and audit.
Deactivate, Export*
Projects
Project list; create / configure project (authorised)
List and wizard F3.
Create, Edit
Academic year; products / scope; collection assignments
Setup tabs and assignment of Field Executives per class / task.
Assign
Project progress; design / proof status (view-only or permitted action); milestones; project closure
Progress ring, proof state and milestones; closure when orders are closed.
Open proof, Close
Field Operations
Field Executive directory / assignment
Directory with workload; drag-to-assign board (class tasks to Field Executives).
Add, Assign, Deactivate
Assigned school / project tasks; photo / data collection progress
Task board and progress tables.
Open, Reassign
Incomplete records; collection activity; field staff performance
Lists and performance cards.
Nudge, Export*
Mobile field workflow overview
Read-only summary of how field staff use the app (sync status, failed uploads).
Open sync issues
Students & Photos
Student directory within assigned scope; student record view
Standard list and record (section 5.1).
Open
Photo collection status; photo studio / AI review as permitted; photo pipeline status
Queues limited to own scope.
Request recapture, Accept*
Incomplete / correction requests; proof / print-ready record view
Queues.
Open, Return
Soft-delete only where permitted
Reason-required soft-delete within approved scope.
Soft-delete, Restore
Design & Proof
Design catalog; project design rules / assignment (authorised); preview
Gallery and rule builder if permitted.
Preview, Save rules*
Proof status; approved / locked proof view; correction requests
Status and approved version; vendor may relay corrections to school.
Open, Request correction
Print Orders
Orders (Awaiting Confirmation, Confirmed, In Production, Dispatch, Delivered, Closed, Hold / Cancel)
Order list with status tabs (own and Sub Vendor scope).
Open, Hold*, Cancel*
Order details; correction / reprint requests
Order record (section 5.5); approval of reprint requests.
Approve reprint, Reject
Production
Production queue; task status
Queue with vendor priority, schedule, PM and status.
Open job
Production Manager assignment / removal within vendor hierarchy; PM worklist
Assign dialog; PM workload view.
Assign, Remove
Vendor-set priority
Priority control (High / Normal / Low plus rank) with reason on change; PM sees but cannot change.
Set priority
Production reports; reprint requests
Throughput, defects and approvals.
Export*, Approve
Delivery
Dispatch batches; partial dispatch; delivery confirmation workflow
Batches with quantities; reminders to school for confirmation.
Open, Remind school
Delivered orders; exceptions
Closed deliveries and discrepancy queue.
Open, Raise ticket
Finance (authorised)
Client invoices; payment status; vendor finance
Invoice and payment lists for own scope.
Open, Export*
Statements; GST invoices / tax details (permission); reports
Statement per school; tax views.
Download
Support
Tickets; create ticket; assigned / open / pending
Standard ticket UI (chapter 21).
Create, Reply
Escalations; replies and history
Escalated items and conversation.
Escalate
Reports
School / project performance; collection; photo / data completion
Standard report runner.
Export*
Orders / production; delivery; Sub Vendor performance; field staff performance; SLA; finance
Report catalogue within scope.
Export*
Settings
Vendor users and roles; role permissions
Create PM, Field Executive, accounts staff; permission templates within limits.
Add user, Edit
Products / pricing (authorised); notifications; operational preferences; audit logs
Config and vendor-level audit.
Edit
9.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Assigned schools / clients
Schools linked to this vendor (direct)
Client / School list
Sub Vendors
Active Sub Vendors
Sub Vendor list › Active
Active projects
Projects Active across own + Sub Vendor scope
Projects › Active
Pending school onboarding
Schools in New / Setup
Client / School › Onboarding
Field collection progress
Collected ÷ expected students
Field Operations › Progress
Pending proof / school approvals
Projects with proof in Review or awaiting school approval
Projects › Proof status = Review
Confirmed orders
Orders Confirmed
Print Orders › Confirmed
Orders in production
Orders In Production
Production queue
SLA due today / delayed
Tasks / jobs due today or past due
Dashboard Today board
Dispatch / delivery pending
Dispatch pending or awaiting school confirmation
Delivery › Pending
Support tickets
Tickets open in scope
Support › Open
Finance snapshot (authorised)
Outstanding and collected
Finance › Invoices
9.4 Key screen specifications
Sub Vendor list and scope assignment
Columns
Sub Vendor, code, status, schools assigned, projects, field staff, SLA %, last activity, actions
Filters
Status, SLA below target, school assigned
Row actions
Open, Assign scope, Deactivate, View audit
Scope dialog
Two-pane picker: available schools / projects (own direct clients) on the left, assigned on the right; per-school toggle for what the Sub Vendor may do (collect data, view proof, view orders, view finance).
Remove assignment
Reason required; lists in-flight work; data remains with the school and Main Vendor, not deleted.
Oversight rule
Opening a Sub Vendor’s project from here shows a “View-only (oversight)” banner; edit controls are absent.
Field operations board
Layout
Left list of Field Executives with workload; right board of tasks (school › class › count to capture).
Task card
Class, students to capture, captured, incomplete, due date, assignee.
Actions
Drag a task to a Field Executive; bulk assign by class; Reassign with reason; Nudge.
Alerts
Overdue task, unsynced device (no sync > 24 h), repeated failed uploads.
Performance card
Captured per day, rejected photos %, average time per student, revisit rate.
Production priority and PM assignment
Priority control
Per job: High / Normal / Low plus rank among same-priority jobs. Change requires reason; history retained.
PM assignment
Assign / remove PM at vendor level; removal requires reassignment of active jobs.
PM view effect
PM sees the vendor-set priority as read-only and plans schedule around it.
Audit
Priority changes and PM assignment changes are audited with before/after.
School / client list (own scope)
Columns
School name / code, contact, project, academic year, students, completion %, status, SLA, last activity
Filters
Status, academic year, completion range, Sub Vendor, city
Row actions
Open, Create project, Message, Request reassignment
Bulk actions
Assign Field Executive; Export*
9.5 Forms and dialogs
Invite Sub Vendor
Field
Type / control
Req.
Rules, validation and notes
Business name
Text
Y
2–120 characters.
Contact name / mobile / email
Text / Phone / Email
Y
Email unique.
Service area
Multi-select
N
Informational; routing is by assignment.
Initial scope
Multi-select
N
Schools / projects to assign on acceptance.
Message
Textarea
N
Included in invitation.
Assign Field Executive dialog
Field
Type / control
Req.
Rules, validation and notes
Field Executive
Typeahead
Y
Active mobile users of this vendor only.
School / project / class tasks
Multi-select
Y
Assigned scope only.
Due date
Date
N
Within project collection window.
Note
Textarea
N
Visible on the mobile task.
9.6 Workflows handled in this role’s UI
Bring a Sub Vendor on board
Add / invite Sub Vendor; or review an incoming Sub Vendor application.
Sub Vendor accepts, completes profile and documents.
Main Vendor assigns authorised schools / projects and permissions.
Sub Vendor sees only that scope; Main Vendor sees it as view-only oversight.
Run a field collection campaign
Create project and set collection window.
Create Field Executives and assign class tasks.
Monitor progress, incomplete records and sync issues.
Nudge or reassign overdue tasks.
Hand over to school for verification when collection reaches threshold.
Route a public order to a Sub Vendor
Super Admin assigns the public order to the Main Vendor.
Main Vendor reviews order details permitted by its scope.
Main Vendor routes the order to an authorised Sub Vendor, or processes it directly.
Customer-visible milestones are updated at each stage.
9.7 Permissions and restrictions
APPROVED RULE (carried from v1.0): Main Vendor access to Sub Vendor data is view-only for project oversight unless an explicit approved action is granted; there is no unauthorised editing or deletion. Production priority is vendor-set; the Production Manager cannot change it independently. Vendor / Admin approves reprint requests.
The role can
The role cannot
Add schools, create projects, invite and scope Sub Vendors
Assign Field Executives and Production Managers within its hierarchy
Set production priority; approve reprint requests
Track dispatch and delivery; view finance within authorisation
Request school reassignment
Edit or delete Sub Vendor data without an explicit approved action
Start printing
Edit confirmed order product / quantity / billing
See other Main Vendors’ data
Verify student data on behalf of the school unless permitted
9.8 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Scope isolation
A Main Vendor never sees another Main Vendor’s schools, Sub Vendors or orders, including via search and direct URLs.
Oversight banner
Any Sub Vendor record opened from Main Vendor shows a view-only banner and no edit controls.
Scope removal
Removing a school from a Sub Vendor hides it from that Sub Vendor on next request and keeps all data intact.
Priority
Changing job priority asks for a reason and appears in audit; PM UI shows it read-only.
Finance
Finance menu shows only authorised sub-items; export disabled without permission.