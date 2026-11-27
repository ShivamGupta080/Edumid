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
12. Teacher
Teachers work only on their assigned classes and approved fields. Their UI is a lighter version of the Principal’s student and verification screens, tuned for quick class-level work and, where enabled, phone-friendly access.
12.1 Role profile and surface
Surface
Web (W), responsive; mobile web where the school enables it. Photo capture is available only where enabled for the project.
Scope
Assigned classes / sections and approved fields only.
Landing screen
Dashboard.
Created by
Principal.
Key restrictions
Admission Number is not editable. Verify & Lock ends ordinary editing. Teachers do not give school-wide final proof approval unless delegated.
12.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
Assigned classes / sections; student total
Class cards with student totals and completeness.
Open class
Incomplete data; missing photos; pending verification; correction requests; proof review tasks (if assigned); project deadlines; notifications
Task tiles and deadlines.
Open queue
My Classes
Class / section roster; student list; student profile
Roster with photo thumbnails; record view limited to approved fields.
Open
Parent / guardian details; photo / data completeness; class progress
Per-permission view; progress bars.
Open
Student Data
View assigned students; edit authorised fields only
Edit form shows locked fields as read-only (Admission Number always read-only).
Edit, Save draft
Parent information (per permission); photo upload / capture where enabled; correction request
Parent section hidden if not permitted; photo module only when enabled.
Upload, Request correction
Save draft
Draft is local to the Teacher until submitted.
Save draft, Submit
Verification
Review assigned-class records; verify data; return for correction
Class workspace (same pattern as Principal, class-limited).
Verify, Return
Verify & Lock; locked record view; verification history
Lock ends ordinary editing.
Verify & Lock
Proofs
Assigned-class proof list; preview ID-card proof; check student data / photo
Proof review screen limited to assigned classes; no final approval control.
Flag, Submit correction
Proof review status
Shows state; school-wide final approval stays with Principal / delegate.
View
Class Operations
Assigned class records; project collection tasks
Tasks for the class.
Open
Incomplete-record follow-up; parent communication (configured only)
Follow-up list; message templates if enabled.
Remind, Message
Reports
Assigned-class completeness; missing photos; verification status; correction queue
Class-scoped reports.
Export*
Profile & Support
Teacher profile; class / subject assignments (view); notifications; support ticket
Read-only assignments; ticket UI.
Create ticket
12.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Assigned classes / sections
Count of assigned class-sections
My Classes
Student total
Students in assigned classes
Class roster
Incomplete student data
Records missing mandatory data
My Classes › Incomplete
Missing photos
Students without active photo
My Classes › Photo = No
Pending verification
Assigned-class records in Pending Verification
Verification › Pending
Correction requests
Open corrections in assigned classes
Student Data › Corrections
Proof review tasks
Proof items assigned to this Teacher
Proofs › Assigned
Project deadlines
Nearest data / verification deadlines
Project details
12.4 Key screen specifications
Class roster
Columns
Photo, name, admission number, roll number, completeness, photo status, verification status, correction status
Filters
Class / section (limited to assigned), status filters, completeness range
Row actions
Open, Edit (authorised fields), Request correction, Submit for verification
Bulk actions
Submit for verification, Verify (assigned class), Return for correction
Mobile layout
Card list with photo thumbnail, completeness chip and primary action
Student edit (Teacher)
Editable
Fields enabled by the Principal / project (for example name spelling, DOB, parent details if permitted).
Read-only
Admission Number (always), locked fields, any field after Verify & Lock.
Feedback
Each locked field shows a lock icon with reason.
Save
Save draft or Submit; submit validates mandatory fields and photo.
12.5 Workflows handled in this role’s UI
Verify a class
Open Verification › select class / section.
Scan students with issues flagged by completeness and quality.
Verify clean records; return others with reason.
Verify & Lock the verified set.
Principal is notified when the class is fully locked.
12.6 Permissions and restrictions
APPROVED RULE (carried from v1.0): Teacher data access and editing are limited to assigned classes and approved fields; Admission Number is not editable. Verify & Lock ends ordinary editing.
The role can
The role cannot
View and edit authorised fields for assigned classes
Verify, return and lock assigned-class records
Preview proofs and submit corrections for assigned classes
Follow up incomplete data
Edit Admission Number
Access other classes or schools
Give final school-wide proof approval unless delegated
Delete students
Place or confirm orders
12.7 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Class scope
Changing class / section filter never lists unassigned classes; URL tampering returns permission-denied.
Field-level
Admission Number is read-only on every screen, including bulk edit and import preview.
Lock behaviour
After Verify & Lock, edit is disabled and a tooltip explains the correction path.
Mobile web
Roster and verification screens remain usable at 375 px with touch targets ≥ 44 px.