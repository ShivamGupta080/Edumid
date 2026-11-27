7. Primary Owner (Platform Owner)
The Primary Owner governs the platform itself: who the Super Admins are, what they may do, how vendors and schools are governed, and how the platform is performing. The UI is oversight-first; day-to-day operational editing belongs to Super Admin and vendors.
7.1 Role profile and surface
Surface
Web portal (W). Desktop-first; responsive down to tablet.
Scope
Entire platform: all vendors, schools, projects, orders, tickets and audit data.
Landing screen
Platform Dashboard.
Created by
System-seeded at platform setup; ownership transfer is a controlled platform operation outside normal UI.
Sensitive areas
Finance, security and audit are restricted views; access to each is permission-controlled even for the Primary Owner’s own staff.
Session
Shortest idle timeout of any role; re-authentication required for Super Admin appointment, permission changes and security settings.
7.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Platform Dashboard
Platform KPIs
Row of headline tiles with 7-day trend sparkline: active vendors, schools/clients, projects, orders in production, open tickets, SLA breaches.
Click tile → filtered list; change date range
Pending Super Admin actions
Queue of items awaiting Super Admin action that have exceeded age threshold (for example vendor applications older than 3 days).
Open item; nudge Super Admin
Exception alerts
Platform health and exception feed: AI pipeline failures, delayed orders, breached SLAs, security incidents.
Open alert; acknowledge
Super Admin Management
Super Admin directory
List of all Super Admins with status, permission template, last login and open workload.
View, Edit permissions, Deactivate
Appoint Super Admin
Form F6 variant with permission template and module scope; invitation sent after confirmation with re-authentication.
Appoint, Save draft
Edit role / permissions
Permission editor: module × action grid with templates; shows diff before save.
Save, Apply template, Reset
Deactivate / remove
Reason-required dialog that lists open tasks to reassign and sessions to revoke.
Deactivate, Reassign tasks
Appointment history
Timeline of appointments, changes and removals with actor and reason.
Filter, Export*
Super Admin activity
Audit-filtered view of a selected Super Admin’s actions (logins, approvals, exports, deletions).
Filter by action type, Open record
Vendor Management
Vendor directory
Vendor list with Main / Sub hierarchy toggle (flat list or tree).
View, Activate / Suspend, Assign
Vendor applications
Applications list with status tabs (Submitted, Pending Review, Need More Information, Approved, Rejected).
Open application (read; decisions are Super Admin’s unless delegated)
Pending approval
Applications awaiting a decision beyond the age threshold.
Escalate, Reassign reviewer
Vendor code management
Issued codes, validation results, revoked codes; revocation is type-to-confirm.
Issue*, Validate, Revoke
Main Vendor / Sub Vendor hierarchy
Tree view with counts of schools and projects per node.
Expand, Open vendor
Default Vendor assignment queue / rules
Schools awaiting vendor assignment and the routing rules (by state, service area, capacity).
Edit rules, Assign / Reassign
Vendor profile, contacts and documents
Standard vendor record (section 5.4).
View, Request update
Activate / suspend / archive
Lifecycle actions with impact summary.
Suspend, Reactivate, Archive
Vendor performance / SLA / audit
Scorecards: on-time collection, proof turnaround, production on-time, rework, ticket SLA.
Compare vendors, Export*
Client & School Management
All schools / clients
Standard list; status tabs; vendor column.
Open, Filter, Export*
School applications / onboarding
Incoming applications and onboarding progress.
Open, Assign
Unassigned schools
Schools in Pending Assignment, age and suggested vendor.
Assign vendor
Vendor-linked schools
Schools grouped by vendor.
Open, Reassign
School profile / contacts; independent campus / location records
School record (section 5.2); campuses listed as independent records.
View
Activation / suspension; vendor reassignment workflow; documents / history / audit
Lifecycle actions and history tabs.
Suspend, Reassign
Project & Order Oversight
All projects; project setup / academic year; milestones; design / proof status
Project list with progress and proof columns; open project record (section 5.3).
Open, Filter by vendor / status
Confirmed orders; order exception / hold / cancel oversight
Orders list pre-filtered; exceptions tab lists holds, cancel requests and reprints.
Open order, Approve exception*
Dispatch / delivery status
Dispatch list and undelivered / discrepancy view.
Open, Escalate
Production Oversight
Vendor production queues; production tasks / status
Read-only cross-vendor queue with SLA colouring.
Open job, Filter
Production Manager directory and assignment
PMs by vendor with workload.
View
SLA / delayed jobs; reprint exception reports; dispatch / delivery oversight
Exception-focused lists and charts.
Open, Export*
Support & SLA
Ticket inbox; priority and category; assignment / routing; escalation
Ticket list (chapter 21) across the platform.
Assign, Escalate
SLA policies / calendars; today / overdue / breached SLA
SLA policy list and live breach tiles.
Edit policy*
Branch / vendor / school SLA reporting; ticket analytics
Charts and tables by vendor and school.
Export*
Finance & Billing (restricted)
Vendor financial overview; invoices / payment status
Read-only summaries unless permission granted.
Open invoice, Export*
E-commerce payment verification; GST / tax settings oversight; invoice numbering configuration
Queues and settings views.
Verify*, Edit*
Financial audit
Restricted audit view of finance actions.
Filter, Export*
Platform Settings
Role templates / permissions; notification types / channels
Template list and editor; notification catalogue.
Edit, Publish
Default Vendor routing rules; SLA configuration; product catalog / pricing governance
Rule editors with test tool (enter a school state and see the routed vendor).
Edit, Test
GST / HSN / SAC settings; academic-year / class settings
Configuration lists with effective dates.
Edit, Add
AI pipeline settings (where exposed); security / session / device settings (approved policy only)
Parameters with guard-rails and change history.
Edit, Revert
Analytics & Reports
Platform performance; vendor performance; client onboarding; project completion
Dashboards with date and vendor filters.
Drill down, Export*
Production / dispatch; SLA / ticket analytics; finance reports; AI / photo processing; audit / security
Standard report pages (chapter 8, section 8.4 catalogue).
Schedule*, Export*
Audit & Security
Platform audit logs; login / session records
Filterable audit table (who, role, action, record, time).
Filter, Export*
Permission changes; deletion / restore events; export logs; security incidents
Pre-filtered audit views; incidents with status and owner.
Open, Assign incident
Help / Content
Help articles; announcements; release notes; support ticket
Content manager for in-product help and announcements; announcements targetable by role.
Create, Publish, Schedule
7.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Active vendors
Vendors with status Active (Main + Sub)
Vendor directory › Status = Active
Vendor applications
Applications in Submitted or Pending Review
Vendor applications › Pending Review
Unassigned schools
Schools in Pending Assignment
Unassigned schools queue
Active schools / clients
Schools with status Active
All schools › Active
Active projects
Projects in Setup or Active
All projects › Active
Orders confirmed
Orders with status Confirmed
Confirmed orders
In production
Orders with status In Production
Production queues
Dispatch / delayed
Orders Dispatched or past promised date
Dispatch / delivery oversight › Delayed
SLA today / overdue
Items with SLA due today / past SLA
Support & SLA › Overdue and Due today
Open tickets / escalations
Tickets not Closed; escalated count
Ticket inbox › Open / Escalated
AI queue
Photos in Queued + Processing; Failed + Needs Review shown as secondary numbers
Super Admin AI queue (read-only link)
Finance overview (restricted)
Outstanding and collected this period
Vendor financial overview
Platform health
Open exception alerts by severity
Exception alerts feed
7.4 Key screen specifications
Super Admin directory
Primary tool for governing who can operate the platform.
Columns
Name, email, mobile, status, permission template, appointed by, appointed on, last login, open tasks, actions
Filters
Status, template, appointed date, last login (> 30 days)
Default sort
Name ascending
Row actions
View, Edit permissions, Deactivate, Reset invitation
Primary action
Appoint Super Admin
Row click
Opens Super Admin profile with tabs: Overview, Permissions, Activity, Appointment history
Empty state
“No Super Admins yet. Appoint the first Super Admin.”
Permission editor
Grid of modules (rows) × actions (columns: View, Create, Edit, Approve, Soft-delete, Export). Sensitive modules (Finance, Permanent deletion, Security) are grouped and marked.
Templates
Choose template, then adjust; “Modified from template” indicator
Safeguards
Cannot remove the last Super Admin with Permission editing; permanent-deletion right is flagged with an extra confirmation
Save flow
Shows a diff (added / removed rights) → reason (optional) → re-authentication → saved with audit entry
Effect timing
Changes take effect on next request; active sessions receive a banner “Your permissions changed. Refresh.”
Platform audit log
Columns
Timestamp, user, role, action, entity, entity ID, scope (vendor / school), IP / device (if captured), result
Filters
Date range, user, role, action type, entity type, vendor, school, result (success / failed)
Views
Saved filters: Permission changes, Deletions and restores, Exports, Logins, Security incidents
Detail drawer
Before / after values, reason, approval reference, linked record
Export
Permission-controlled; every export is itself an audit entry
Vendor performance scorecard
Metrics
On-time data collection %, proof turnaround (days), production on-time %, rework / reprint %, ticket SLA %, open exceptions
Controls
Date range, vendor type (Main / Sub), compare up to 5 vendors
Drill-down
Each metric opens the underlying list (for example reprints for this vendor)
7.5 Forms and dialogs
Appoint Super Admin
Field
Type / control
Req.
Rules, validation and notes
Full name
Text
Y
2–80 characters.
Email
Email
Y
Unique; invitation link sent here.
Mobile
Phone
Y
10 digits; OTP at first login.
Permission template
Dropdown
Y
Predefined templates; custom adjustments allowed.
Module scope
Multi-select
N
Restrict to modules (for example support only).
Reason / note
Textarea
N
Stored in appointment history.
Confirmation
Re-authenticate
Y
Password or OTP required to appoint.
Deactivate Super Admin dialog
Field
Type / control
Req.
Rules, validation and notes
Reason
Dropdown + text
Y
Left organisation, Role change, Security, Other.
Open tasks
Read-only list with reassign picker
Y
All open approvals and assigned tickets must be reassigned or released.
Session handling
Info
—
All sessions revoked immediately on confirmation.
7.6 Workflows handled in this role’s UI
Appoint a Super Admin
Open Super Admin Management › Appoint Super Admin.
Enter details, choose a permission template and optional module scope.
Review the summary of rights; confirm with re-authentication.
System sends an invitation; status = Invited.
On first login the Super Admin sets credentials and verifies mobile; status = Active.
Appointment history and audit entries are written.
Deactivate a Super Admin
Open the Super Admin profile › Deactivate.
Select a reason and reassign open tasks.
Confirm; sessions are revoked and status = Inactive.
Notification goes to remaining Super Admins and the Primary Owner.
7.7 Permissions and restrictions
APPROVED RULE (carried from v1.0): Platform-wide permanent student deletion is Super Admin-only; the Primary Owner’s UI exposes the audit of such events but does not execute them.
The role can
The role cannot
Appoint, edit and deactivate Super Admins
Oversee vendors, schools, projects, orders and production across the platform
Configure role templates, SLA, routing and security policies
Read audit, security and finance oversight data per permission
Publish announcements and help content
Bypass workflow restrictions in operational modules (for example start printing, which is PM-only)
Edit confirmed print orders
Permanently delete students (Super Admin-only action)
See finance or security detail without the corresponding permission
7.8 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Re-authentication
Appointing, editing permissions and security changes prompt re-authentication; cancelled prompt leaves no partial change.
Last-admin safeguard
System blocks removal of the last Super Admin who can edit permissions.
Audit completeness
Every appointment, permission change and deactivation appears in Audit with before/after.
Tile drill-down
Each dashboard tile opens the filtered list with the correct chip and count match.
Restricted finance
Without finance permission the Finance menu is hidden, and direct URL shows permission-denied, not data.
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