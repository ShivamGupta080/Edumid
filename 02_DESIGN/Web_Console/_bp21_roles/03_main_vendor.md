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
10. Sub Vendor
The Sub Vendor works strictly inside the schools and projects assigned by its Main Vendor. The UI mirrors the Main Vendor’s operational screens but every list, search, tile, report and notification is scoped to the Sub Vendor’s own assignments.
10.1 Role profile and surface
Surface
Web portal (W).
Scope
Own assigned schools, projects, staff and orders only.
Landing screen
Dashboard.
Created by
Main Vendor (invite or application).
Visibility limits
Cannot see Main Vendor direct clients or sibling Sub Vendors. Search never returns out-of-scope records, not even as masked results.
10.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
Assigned schools / projects; collection progress; incomplete students / photos
Tiles and progress by school.
Open tile list
Pending corrections; proof status (authorised view); orders / production status; delivery pending; tickets; SLA
Queues limited to own scope.
Open queue
My Profile
Business / contact details; documents; vendor code
Read view with expiry alerts.
Request update
Profile update request
Submitted to Main Vendor (and Super Admin where policy requires).
Submit, Track
My Schools / Clients
School list; school profile; contacts
Only assigned schools; standard record (section 5.2) with edit rights per assignment.
Open
Project list; onboarding progress
Projects and onboarding checklist.
Open
Request assignment change
Request to Main Vendor with reason.
Submit request
Projects
Assigned projects; project details; academic year; scope / products
Project record (section 5.3) limited by assignment permissions.
Open
Collection progress; design / proof status within permissions; milestones
Progress and read-only proof state unless action is granted.
Open
Field Operations
Own Field Executive list / assignment; mobile task overview
Field staff and tasks for this Sub Vendor.
Add*, Assign
Collection progress; incomplete records; activity
Progress, incomplete lists, activity feed.
Nudge
Students & Photos
Assigned-scope student directory; student detail; data / photo completeness
Standard student list and record.
Open
Photo capture status; AI-processing status where permitted; correction queue
Queues.
Request recapture
Soft-delete within approved scope
Reason-required.
Soft-delete
Design & Proof
Assigned project designs / proofs (per permission); proof status; correction request
Read and relay corrections.
Request correction
Print Orders
Own scope orders with status tabs
Awaiting Confirmation, Confirmed, In Production, Dispatch / Delivered, Hold / Cancelled.
Open
Correction / reprint request
Raise request; decision by Vendor / Admin.
Request
Production / Delivery
Assigned production status; dispatch status; delivery records
Status views for own orders.
Open
Exception queue (visibility only as permitted)
Read-only exceptions.
Raise ticket
Finance
Own client billing / payment status according to permission; invoices; receipts / payment status
Finance views limited to own clients and permissions.
Open
Support
Create ticket; my tickets; replies / history
Standard ticket UI.
Create, Reply
Reports
Collection; data completeness; orders; production / delivery; SLA
Reports within own scope.
Export*
Settings
Own permitted users; role permissions within limits
Users created by the Sub Vendor with templates capped by its own rights.
Add user
Notifications; activity log
Preferences and own activity.
Edit
10.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Assigned schools / projects
Active assignments
My Schools / Projects
Collection progress
Collected ÷ expected students in scope
Projects › Collection
Incomplete students / photos
Records missing mandatory fields / photo
Students & Photos › Incomplete
Pending corrections
Open correction requests
Students & Photos › Corrections
Proof status
Projects by proof status (authorised view)
Projects › Proof
Orders / production
Orders Confirmed / In Production
Print Orders / Production
Delivery pending
Dispatched not confirmed
Delivery records
Support tickets
Own open tickets
Support › My tickets
SLA today / overdue
Due or overdue tasks in scope
Dashboard Today board
10.4 Key screen specifications
My schools list
Columns
School, project, academic year, students, completion %, status, SLA, last activity
Row actions
Open, Open project, Request assignment change
Empty state
“No schools assigned yet. Your Main Vendor will assign schools to you.”
Scope note
No filter option for vendor or other Sub Vendors is ever shown.
Incomplete records and correction queue
Columns
Student, school / class, missing item, status, assigned Field Executive, age
Row actions
Assign Field Executive, Open student, Mark revisit, Request recapture
Bulk actions
Assign Field Executive; Nudge school
Filters
School, class, missing type (photo / mandatory field), age
10.5 Workflows handled in this role’s UI
Request a change in assignment
Open the school in My Schools › Request assignment change.
Choose reason (capacity, conflict, other).
Main Vendor reviews and approves / rejects.
On approval the school leaves the Sub Vendor’s scope.
10.6 Permissions and restrictions
APPROVED RULE (carried from v1.0): Sub Vendors see only their own assigned schools/projects/data and cannot see Main Vendor direct clients or sibling Sub Vendors.
The role can
The role cannot
Work on assigned schools and projects within granted permissions
Manage own Field Executives and users within limits
Raise corrections, reprint requests and tickets
View own billing within permission
See other Sub Vendors or Main Vendor direct clients
Assign or change schools themselves
Approve reprints or set production priority
Permanently delete students
Start printing
10.7 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Search leak
Searching an out-of-scope school or student returns no result, not a hidden or masked one.
Direct URL
Opening an out-of-scope record URL shows permission-denied and logs a security event.
Assignment withdrawn
After Main Vendor removes a school, open tabs refresh to the permission-denied state.
Settings limits
A Sub Vendor cannot grant a user a permission it does not itself hold.