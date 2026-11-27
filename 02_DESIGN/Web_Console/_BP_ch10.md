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
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column. The destination list shows a removable filter chip so the person can see why the list is filtered.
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