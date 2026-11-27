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
11. Principal / School Administrator
The Principal is the school’s decision-maker in EdumID: they own student data quality, verification, design selection, final proof approval, school staff and delivery confirmation. The UI should make the school-wide state obvious at a glance and keep the Principal one click away from whichever queue needs their decision.
11.1 Role profile and surface
Surface
Web (W), responsive to tablet and mobile web for approvals on the move.
Scope
Own school record, all its projects and academic years.
Landing screen
School Dashboard.
Default responsibilities
Verify student data, select designs and set assignment rules, give final proof approval (default school-wide approver, may delegate), confirm print orders, confirm delivery, manage Teachers and school staff.
Can create
Teachers, Field Photographer / Data Collector (mobile-only, project-scoped), Designer / Pre-Press (web-only), Production Manager / Machine Operator (portal / tablet), Accountant / Billing Clerk (web-only), custom school staff roles, Drivers.
11.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
School snapshot
Total students; with / without photo; incomplete records; verification pending; proof approval pending; proof approved / locked; order status; cards in production; dispatched / delivered; correction requests; staff / teacher overview; project progress.
Open tile queue
Decision strip
Top three items needing the Principal’s decision (for example “Proof v3 waiting for your approval”), each with a single primary action.
Review, Approve
Notifications
Latest project events.
Open
School Profile
School details; logo / branding; address / contact
Read view with Edit; logo used on cards.
Edit, Upload logo
Principal / authorised contacts
Contacts with approver flag.
Add contact
Campus / location details
Independent campus records, no assumed parent hierarchy.
View
Profile change requests
Changes to sensitive fields (legal name, GSTIN) become requests.
Submit, Track
Project Management
Projects / academic years; project details
Project list and record (section 5.3).
Open
Scope / products; data-collection progress; class-wise progress
Progress by class with drill-in to student list.
Open class
Project milestones; project communication
Milestones and messages with vendor.
Message
Student Management
Student directory; class / section roster
Standard list; roster view by class.
Open, Filter
Add student; bulk import (if permitted)
Form F4; import wizard (section 4.5).
Add, Import
Student profile; parent / guardian details
Student record (section 5.1).
Edit
Photo capture / upload
Camera or upload with square crop.
Capture, Upload
Incomplete records; correction requests
Queues.
Open, Decide
Promotion / class progression; alumni status after Class 12
Academic-year rollover wizard (below).
Run wizard
Soft-delete any student in school (approved workflow); audit / history
Reason-required; audit tab.
Soft-delete, Restore
Data Verification
Pending verification; verified records
Queues by class; counts.
Verify, Return
Return for correction; Verify & Lock; locked records
Actions with reason dialogs; locked list.
Verify & Lock
Verification history
Log by user and time.
Export*
Design & Proof
Design catalog; select designs
Gallery with front/back previews; select for project.
Select
Design assignment rule builder; rule criteria (class / gender / transport / custom); student grouping
Rule builder (F7).
Save rules
Preview / sample data; actual student proof preview
Toggle between sample and real students.
Preview
Proof review; approve / reject / request correction; final school-wide proof approval
Proof review screen (section 5.6).
Approve, Reject, Request correction
Delegate final approval to selected school users
Delegation form (below).
Delegate, Revoke
Approved version / history; project proof lock
Version history and lock state.
View, Compare
Teacher Management
Teacher directory; add / invite teacher; teacher profile
List and form F6.
Add, Invite
Class assignment; subject / period assignment if enabled; assigned-class roster
Assignment grid (class × teacher).
Assign
Permissions; deactivate / transfer; audit
Permission template and lifecycle.
Deactivate, Transfer
School Staff
Staff directory; add staff; custom school staff roles; role permissions
Staff list and role builder within allowed permissions.
Add, Create role
Field Photographer / Data Collector (mobile-only, project-scoped)
Create and assign to project; mobile login only.
Add, Assign
Designer / Pre-Press (web-only)
Create and assign to project.
Add, Assign
Production Manager / Machine Operator (portal / tablet)
Create within school/vendor setup where applicable.
Add
Accountant / Billing Clerk (web-only); deactivate; audit
Create finance staff with limited scope.
Add, Deactivate
Driver / Transport (ID-card scope)
Driver directory; driver profile; vehicle details (if configured)
F15.
Add, Edit
Transport assignment; bus tracking setup / status
Assign driver to route / vehicle; show tracking status.
Assign
Driver mobile-app overview; parent / principal tracking access
Read-only app overview; configure access permissions.
Configure
Orders
Print order creation / review; order list
F8; list with status tabs.
Create, Open
Draft; awaiting confirmation; confirmed order view
Status views; confirmed shows locked fields.
Submit, Confirm
Production status; dispatch; delivery confirmation; delivered / closed
Milestone timeline (milestones only; no internal production tasks).
Open
Correction / reprint requests
F9.
Request, Track
Delivery
Delivery batches; partial delivery; received quantities
Batches with expected quantities.
Open
Confirm delivery; undelivered / discrepancy report
F11 with discrepancy section.
Confirm, Report
School Communication
Notifications; project messages; vendor communication
Threads with vendor team (client-visible messages only).
Message
Support tickets; announcements (project-scoped)
Ticket UI; project announcements to teachers / parents.
Create, Publish
Reports
Class-wise data completion; photos; verification; proof approvals
Report runner with class filter.
Export*
Order status; delivery; student roster exports (permission); teacher / staff
Export requires permission and is audited.
Export*
Settings
School user permissions; delegated proof approvers
Permission matrix for school users; delegate list.
Edit
Notifications; school preferences; academic-year / class settings (authorised); audit logs
Preferences and config.
Edit
11.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Total students
Active (not soft-deleted) students in current project
Student directory
With photo / without photo
Students with an active photo / missing photo
Student directory › Photo = Yes / No
Incomplete records
Records missing a mandatory field or photo
Student directory › Completeness < 100%
Verification pending
Students in Pending Verification
Data Verification › Pending
Proof approval pending
Proofs in Review awaiting the Principal / delegate
Design & Proof › Proof review
Proof approved / locked
Projects with proof Approved or Locked
Design & Proof › Approved version
Order status
Orders by status (donut)
Orders › selected status
Cards in production
Order quantity In Production
Orders › In Production
Dispatched / delivered
Quantity Dispatched / Delivered
Delivery › batches
Correction requests
Open correction requests
Student Management › Corrections
Staff / teacher overview
Active Teachers and staff
Teacher directory
School-wide project progress
Progress ring per project
Project Management › selected project
11.4 Key screen specifications
Student directory
Columns
Photo, student name, admission number, class / section, completeness %, photo status, verification, proof status, correction status, actions
Filters
Class, section, gender, transport, photo status, verification status, proof status, correction status, completeness range, soft-deleted (toggle)
Default sort
Class, section, roll number / name
Row actions
Open, Edit, Capture photo, Request correction, Soft-delete
Bulk actions
Submit for verification, Verify, Return for correction, Export*, Add to follow-up list
Views
List / Roster by class / Photo grid (square thumbnails)
Data verification workspace
Fast, class-by-class verification with side-by-side data and photo.
Layout
Left: class / section list with counts. Centre: student cards in a grid or table with data and photo. Right: selected student detail.
Per-student actions
Verify, Return for correction (reason), Open edit (if not locked)
Bulk actions
Verify selected, Verify & Lock selected / class, Return selected (one common reason)
Guards
Verify & Lock disabled if mandatory field or photo missing; shows the list of blockers.
Result
Verify & Lock ends ordinary editing; further changes need correction request / controlled unlock; locked rows show a lock icon.
Progress
Progress bar per class: Pending / Verified / Locked.
Design selection and assignment rules
Step 1 — Select design(s)
Browse catalog; choose one design or several; status becomes Rule / Assignment Setup.
Step 2 — Define rules (F7)
Criteria by class, gender, transport and approved custom fields; order of matching; default design.
Step 3 — Validate
Matched / unmatched / conflicting student counts; “Fix” links open the affected students.
Step 4 — Preview
Sample data first, then actual students once unmatched = 0.
Step 5 — Submit
Moves the project to Preview and then Review; notifies Designer and approvers.
Rule
Design assignment is considered applicable only after a design is selected and rules are defined.
Proof approval and delegation
Approval
Proof review screen (section 5.6). Approve is blocked until all rules match and critical checks are resolved. Approval stores approver, role, time and proof version.
Delegation form
Delegates (school users with the permission), scope (project), valid from / to, optional condition (for example final approval only), reason.
Delegate behaviour
Delegate sees the same proof review screen with “Delegated by [Principal]” banner; Principal still sees all actions and may revoke.
After changes
Any change to design, rules, student data affecting the card, or template creates a new proof version; previous approval is marked Superseded and fresh approval is required.
Project lock
On final approval the project proof becomes Locked (project scope); reopening requires reason and creates a new version.
Promotion / class progression wizard
Purpose
Roll students forward to the next academic year and mark Class 12 leavers as Alumni.
Step 1
Choose source and target academic year.
Step 2
Class mapping table (for example Class 5 → Class 6); exceptions list for detained students.
Step 3
Preview counts: promoted, detained, becoming Alumni, new admissions needed.
Step 4
Confirm; creates student-year assignments; Verified & Locked state of the previous year is preserved.
Notes
Alumni records are retained but excluded from active project counts.
Print order creation and confirmation
Entry
Orders › Create (F8). Disabled with explanation until proof is Approved and Locked.
Review
Quantities default to verified students by class; changes need reason.
Confirm
Confirmation dialog states that product, quantity and billing will be locked.
After confirmation
Order shows lock icons; Principal can track milestones and request correction / reprint only through workflow.
Delivery confirmation
Columns
Batch, quantity dispatched, dispatch date, carrier, status, received quantity, discrepancy
Action
Confirm delivery (F11): enter received quantity; mismatch opens discrepancy section with evidence upload.
Partial delivery
Each batch confirmed separately; order moves Partially Delivered → Delivered when all batches are confirmed.
11.5 Forms and dialogs
Verify & Lock / Return dialogs
Field
Type / control
Req.
Rules, validation and notes
Selected students
Read-only count + preview
Y
Shows blockers (missing photo / field) when relevant.
Return reason
Dropdown + text
Y (Return)
Photo issue, Name spelling, Class / section, Guardian details, Other.
Confirm lock
Checkbox
Y (Lock)
“I understand ordinary editing ends after lock.”
Delegate final proof approval
Field
Type / control
Req.
Rules, validation and notes
Delegate(s)
Multi-select (school users)
Y
Only active school users with proof-review permission.
Scope
Dropdown
Y
Single project or all projects.
Valid from / to
Date
Y
To ≥ From; auto-expires.
Reason
Text
N
Recorded in audit.
Add staff / Add teacher
Use F6 (chapter 6). Role list shows only the roles the Principal may create, each with a surface badge (Mobile-only, Web-only, Portal / Tablet).
11.6 Workflows handled in this role’s UI
Data to locked card data
Data is collected (Field Executive, Teacher, import, parent / student where enabled).
Records are submitted → Pending Verification.
Teacher or Principal verifies, returns, or Verify & Lock.
Locked records feed proof generation.
Late changes use correction request and controlled unlock.
Proof to order
Select design and rules; resolve unmatched / conflicts.
Designer prepares proof; project moves to Preview → Review.
Principal or delegate reviews, requests corrections or approves.
Project proof Locked; order can be created.
Principal confirms order; locks apply.
11.7 Permissions and restrictions
APPROVED RULE (carried from v1.0): Principal is the default school-wide proof approver and may delegate final approval to selected school users. Approval records approver, role, time and proof version; a changed proof requires fresh approval. Principal may soft-delete any student in the school under the approved workflow, but permanent deletion is Super Admin-only.
The role can
The role cannot
Add, edit, verify and soft-delete students in own school
Select designs, define rules and approve proofs (or delegate)
Create and confirm print orders for approved projects
Create Teachers and school staff roles within limits
Confirm delivery
Run promotion / class progression
Permanently delete students
See other schools’ data
See internal production tasks or vendor remarks (milestones only)
Edit confirmed order product / quantity / billing
Start or control printing
Grant permissions beyond those the Principal holds
11.8 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Verify & Lock
After lock the Edit control disappears for every school role; correction request is the only path.
Proof version
Editing a locked student’s data triggers a new proof version and invalidates the previous approval with a visible Superseded chip.
Delegation expiry
Expired delegation removes approve rights immediately and shows a banner to the delegate.
Order guard
Create order is disabled with an explanatory tooltip until proof is Locked.
Promotion
Class 12 students become Alumni; they do not appear in active counts but remain searchable with an Alumni chip.
Surface rules
Creating a Field Photographer shows “Mobile app only”; the user cannot log in to web.