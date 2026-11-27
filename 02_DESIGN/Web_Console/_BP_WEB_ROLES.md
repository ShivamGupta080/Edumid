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
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column. The destination list shows a removable filter chip so the person can see why the list is filtered.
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
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column. The destination list shows a removable filter chip so the person can see why the list is filtered.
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
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column. The destination list shows a removable filter chip so the person can see why the list is filtered.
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


14. Designer / Pre-Press
The Designer turns an assigned design and approved student data into proof files and print-ready packages. The web workspace is built around a preview canvas, a variable-data inspector and a pre-press validation panel.
14.1 Role profile and surface
Surface
Web portal only (W). Large-screen layout recommended (≥ 1280 px).
Scope
Assigned projects and artwork tasks.
Landing screen
Dashboard.
Created by
Principal-created school staff role or vendor staff as configured.
Data access
Read-only access to approved student-data source for assigned projects; no ability to edit student records.
14.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
Assigned projects; artwork tasks; proof files needing preparation
Task cards sorted by deadline and priority.
Open task
Correction tasks; deadline / priority
Corrections returned from review.
Open correction
Assigned Projects
Project list; project detail
Projects assigned to the Designer.
Open
Design brief / specifications; approved student-data source
Brief (card size, bleed, fonts, colour), rule set, approved data snapshot version.
Download brief
Artwork & Pre-Press
Design templates (assigned)
Template gallery for the project.
Open template
Variable data placement; photo / data layout check
Canvas with data-field inspector; student sample selector including edge cases (long name, no photo).
Map field, Test sample
Fonts / bleed / trim / print specifications
Spec panel with values from brief and warnings.
Adjust
Generate proof files; file validation / naming
Batch generation with progress; validation report (below).
Generate, Validate
Submit for review
Moves project to Preview → Review; notifies Principal / approvers.
Submit
Corrections
Assigned corrections; revision history; resubmit
Corrections list with source (reviewer comment, annotated card). Resubmit creates new proof version.
Open, Resolve, Resubmit
Production-ready Files
Approved / locked proof reference
Read-only link to the locked proof version.
Open
Export package preparation (authorised); pre-press checklist; file handoff status
Package builder, checklist, handoff to Production Manager.
Build package, Hand off
Activity & Support
Task activity; help / ticket
Own activity log and ticket form.
Create ticket
14.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Assigned projects
Projects assigned
Assigned Projects
Artwork tasks
Open artwork tasks
Artwork & Pre-Press › Tasks
Proof files to prepare
Projects ready for proof generation
Artwork & Pre-Press › Generate
Correction tasks
Open corrections
Corrections
Deadline / priority
Tasks due in 48 h
Dashboard › Due soon
14.4 Key screen specifications
Artwork workspace
Canvas
Front / back toggle, zoom, rulers, bleed / trim / safe-zone overlays.
Layer / field inspector
List of variable fields (name, class, admission number, photo, address, transport, custom). Each shows font, size, fit rule (shrink to fit, truncate, wrap).
Sample selector
Pick sample students including stress cases (longest name, no photo, missing optional field).
Photo placement
Square slot with mask shape (square or rounded corners) and fallback silhouette for missing photo (flagged in checks).
Save
Autosave drafts; named versions on Submit.
Pre-press validation panel
Checks
Fonts embedded; text within safe zone; bleed present; trim size correct; photo resolution adequate (target 300 dpi at print size); colour space per spec; no missing photos; no unmatched rules; file naming valid.
Severity
Blocking (cannot submit), Warning (submit with note), Info.
Navigation
Click a failure to jump to the affected student / element.
Result
Validation report attached to the proof version.
Corrections and revision history
Columns
Correction ID, student / scope, reviewer comment, annotated image, raised by, age, status
Actions
Open in workspace, Mark resolved, Resubmit (creates new version), Reply to reviewer
Version table
Version, created by, date, change summary, status (Preview / Review / Correction / Approved / Locked)
Export package builder
Prerequisite
Project proof is Approved / Locked.
Options
Output format per production spec, file naming template, class-wise or single batch, include cut-lines.
Checklist
Pre-press checklist items must be ticked before Hand off.
Result
Package ID; status “Ready for Production Manager”; PM is notified.
14.5 Workflows handled in this role’s UI
Proof preparation
Open assigned project; read brief and data snapshot.
Set up variable data placement and test samples.
Run validation; fix blocking items.
Generate proof files; submit for review.
Handle corrections; resubmit as new version until approved.
Hand off to production
Confirm proof is Approved / Locked.
Build export package; complete pre-press checklist.
Hand off; production file readiness shows Ready.
14.6 Permissions and restrictions
APPROVED RULE (carried from v1.0): Designer / Pre-Press is web-only and has no proof approval authority. A changed proof requires fresh approval by the Principal or delegate.
The role can
The role cannot
Prepare and generate proofs for assigned projects
Resolve corrections and resubmit
Build production-ready packages from approved proofs
Approve proofs
Edit student data
See finance or orders
Use the mobile app
Access unassigned projects
14.7 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Validation gate
Submit is disabled while blocking checks fail; warnings require a note.
Version integrity
Resubmitting always creates a new version number; older versions remain viewable.
Approved gate
Export package builder is unavailable until the project proof is Approved / Locked.
Large projects
Generating proofs for 5,000+ students runs as a background job with progress and notification.
15. Production Manager
The Production Manager controls print execution for assigned vendor jobs. The UI is a tablet-first operational console with large touch targets: the queue, job setup, operator assignment, QC, reprint requests and dispatch.
15.1 Role profile and surface
Surface
Portal / tablet (T), also usable on desktop web (W).
Scope
Assigned vendor-level scope: jobs for the vendor’s projects.
Landing screen
Dashboard.
Created by
Vendor (Main Vendor assigns / removes).
Unique authority
Only the Production Manager starts printing. Priority is vendor-set; PM plans and schedules within it.
15.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
Assigned vendor / project jobs; vendor priority; ready-to-print queue
Cards for ready jobs ordered by vendor priority.
Open job
Jobs scheduled today; printing in progress; quality check pending
Today schedule strip and live progress.
Open
Partial dispatch / dispatch ready; reprint requests pending vendor / admin approval; SLA due / overdue
Queues.
Open
Production Queue
Queue list; job detail
Table / card toggle; job record (section 5.7).
Open
Order quantities / locked specifications; print files / readiness
Locked order data and file checklist.
View
Vendor priority (PM cannot change independently)
Priority shown as read-only with lock icon and tooltip “Set by vendor”.
View
Schedule / plan
Planner (drag jobs onto machine / day slots) within vendor priority.
Schedule
Start printing (PM-only action)
Primary button with preconditions panel (below).
Start printing
Pause / resume / record issue
Reason-required.
Pause, Resume, Record issue
Task Management
Production task list; assign Machine Operators
Create tasks from a job (machine, target quantity, instructions) and assign operators.
Assign, Reassign
Task instructions; machine / operator status; task completion
Operator board.
Mark complete
Print Execution
Job setup checklist; material / spec check
Checklist must be completed before Start printing.
Tick, Attach photo
Printing status; quantity produced; waste / defect record (if configured)
Counters and defect log.
Record
Quality inspection; record production completion
QC form and completion action.
Pass, Fail, Complete
Reprints
Create reprint request; reason / evidence
F9 initiated by PM.
Create
Approval status; approved reprint job
Tracks vendor / admin decision; approved reprint becomes a linked job.
Track
Dispatch
Ready-to-dispatch jobs; batch / partial dispatch; packing details
F10 with quantity validation.
Create dispatch
Dispatch record; delivery status
Dispatch list and delivery progress.
Open
Reports
Job throughput; SLA; defects / reprints; dispatch
Report pages for assigned scope.
Export*
Support
Ticket / operational issue
Raise issue linked to job.
Create
15.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Ready jobs
Jobs with files ready and order Confirmed, not started
Production Queue › Ready
Scheduled today
Jobs with schedule today
Schedule › Today
Printing
Jobs In Production (printing)
Production Queue › Printing
QC pending
Jobs awaiting quality check
Print Execution › QC
Dispatch ready
QC-passed jobs with quantity not yet dispatched
Dispatch › Ready
Reprint requests
Own requests awaiting approval
Reprints › Pending
Overdue
Jobs past promised date / SLA
Production Queue › Overdue
15.4 Key screen specifications
Production queue
Columns
Order / job, project, school, quantity, files ready, vendor priority (lock), schedule, PM, operator / task, status, SLA
Default sort
Vendor priority, then rank, then SLA due
Filters
Status, priority, school, machine, SLA state, today / this week
Row actions
Open, Schedule, Start printing (if eligible), Record issue
Tablet layout
Card per job with large status and SLA chip; swipe for quick actions.
Start printing — preconditions panel
A single guarded action. The button is enabled only when every precondition is green.
Preconditions
Order Confirmed and locked · Proof Approved / Locked · Production-ready files handed off and validated · Job setup checklist complete · At least one Machine Operator task assigned.
If not ready
Each failing item is a red row with an explanation and a link (for example “Files not ready — Designer has not handed off”).
On start
Confirmation dialog; status Confirmed → In Production; operators see tasks as startable; timestamp and PM recorded.
Priority
Vendor priority is displayed but cannot be edited by PM; a request-to-vendor link is offered.
Planner
Layout
Day / week grid by machine; unscheduled jobs on the left.
Rules
Cannot schedule a lower-priority job ahead of an eligible higher-priority one without a recorded reason; warning chip shown.
Capacity
Shows operator and machine availability.
Quality control and completion
QC form
Sample size, checklist (print alignment, colour, photo clarity, text legibility, card cut, lamination / finish), pass / fail, defect reasons and photos.
On fail
Prompts to create reprint request for the failed quantity.
Completion
Record production completion with quantity produced vs ordered; variance requires note.
Dispatch
Columns
Dispatch ID, order, quantity, partial / full, carrier / tracking, dispatch date, recipient, delivery status
Rules
Dispatched quantity cannot exceed QC-passed minus already dispatched.
After dispatch
Order status Partially Dispatched / Dispatched; school notified with milestone only.
15.5 Workflows handled in this role’s UI
Print job lifecycle
Job appears Ready when order is Confirmed and files are handed off.
PM completes setup checklist, creates operator tasks.
PM starts printing.
Operators execute and report quantities and issues.
PM runs QC; pass → complete; fail → reprint request.
PM creates dispatch batches; delivery tracked until confirmed.
Reprint
PM identifies defects in QC or after dispatch.
PM creates reprint request with evidence (F9).
Vendor / Admin approves or rejects.
Approved reprint creates a linked job in the queue at the vendor-set priority.
15.6 Permissions and restrictions
APPROVED RULE (carried from v1.0): Production Manager has assigned vendor-level scope, verifies production-ready materials and controls print execution; only the PM starts printing. The Machine Operator works under PM task assignment. Vendor / Admin approves reprint requests; PM may initiate and track. Vendor-set production priority is preserved; PM plans and schedules but does not independently alter priority.
The role can
The role cannot
Plan and schedule jobs within vendor priority
Start printing; pause / resume with reason
Assign Machine Operators and tasks
Run QC and record completion
Create reprint requests and dispatch batches
Change vendor priority independently
Approve own reprint requests
Edit confirmed order details
See finance or school student data beyond job needs
Delete students
15.7 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Start gate
Start printing stays disabled with explicit reasons until all preconditions pass; direct API call is also rejected.
Priority
Priority control is absent for PM on every screen, including bulk views.
Tablet usability
All primary actions are ≥ 48 px, reachable in landscape, and work with gloves-friendly spacing.
Dispatch
Dispatched quantity cannot exceed available; mismatch error explains numbers.
Audit
Start, pause, resume, QC and dispatch actions carry user, time and reason.
16. Machine Operator
The Machine Operator sees only the work the Production Manager has assigned. The UI is a minimal, high-contrast tablet screen: current task, specification, target, a checklist and a few large buttons.
16.1 Role profile and surface
Surface
Tablet / portal (T, W).
Scope
Tasks assigned by the Production Manager.
Landing screen
My Tasks.
Created by
Production Manager / vendor.
Design principle
Max three actions per screen; type size ≥ 18 px for task data; offline tolerant on shop-floor Wi-Fi.
16.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
Assigned machine tasks; jobs in progress; upcoming tasks
Three-column strip: Now, Next, Later.
Open task
My Tasks
Assigned job; print specifications; approved file
Read-only spec and file reference (no student personal data beyond what the print needs).
Open
Quantity target; task checklist
Target counter and setup / end-of-run checklist.
Tick
Execution
Start / record task according to PM assignment
Begin task button is enabled only after the PM has started printing for the job; before that it shows “Waiting for Production Manager to start”.
Begin task, Pause
Progress / quantity
Large stepper to log quantity produced in batches.
Add quantity
Issue reporting
Choose issue type (machine, material, file, quality), add photo and note; PM is notified.
Report issue
QC handoff
Mark task complete and hand off to PM for QC.
Complete task
Activity
Own task history
List of completed tasks and quantities.
Open
16.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Assigned tasks
Tasks assigned and not complete
My Tasks
In progress
Tasks currently running
My Tasks › In progress
Next task
Next task by PM schedule
Task detail
Issues
Issues reported by this operator still open
Execution › Issues
16.4 Key screen specifications
Task screen
Header
Job ID, school (name only), product, target quantity, status.
Spec panel
Card size, material, finish, special instructions, file name / version.
Checklist
Setup checks (file loaded, material loaded, test print OK) and end-of-run checks.
Actions
Begin task (after PM start), Add quantity, Pause (reason), Report issue, Complete task.
Guard
Complete task requires all checklist items ticked and quantity ≥ 1.
16.5 Workflows handled in this role’s UI
Run a task
Open task assigned by PM.
Complete setup checklist.
Wait for PM start; then Begin task.
Log quantities as they complete.
Report any issues.
Complete task and hand off to PM for QC.
16.6 Permissions and restrictions
APPROVED RULE (carried from v1.0): The Machine Operator works under PM task assignment. Only the Production Manager starts printing.
The role can
The role cannot
See and execute assigned tasks
Record quantity, progress and issues
Hand off to QC
Start printing independently
See unassigned jobs
Change priority, schedule or quantities of the order
Create reprint requests or dispatch
See finance or student lists
16.7 Screen states and QA checks specific to this role
Area
Check / expected behaviour
PM gate
Begin task stays disabled until PM start is recorded.
Offline tolerance
Quantity entries are queued and sync when the network returns; duplicate entries are prevented.
Readability
All task data is readable at arm’s length in bright light; contrast ≥ 7:1 recommended.
17. Accountant / Billing Clerk
The Accountant manages invoices, payment records and tax details within the finance scope they are authorised for. The UI is table-first with strong filtering, clear tax breakdowns and printable documents.
17.1 Role profile and surface
Surface
Web portal only (W).
Scope
Authorised finance scope only (vendor or school as configured).
Landing screen
Dashboard.
Created by
Vendor or Principal-created staff role as configured.
Visibility
Finance visibility is permission-based; vendor-level, Sub Vendor and school staff visibility must not exceed their authorised scope.
17.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
Invoices due; payments pending verification; paid / unpaid
Tiles and ageing summary.
Open list
Client balances (authorised); GST invoice tasks
Balances by client; pending tax invoice tasks.
Open list
Invoices
Invoice list; invoice detail
List with status tabs; detail with lines, tax breakup, payments and PDF preview.
Open
Create invoice (authorised)
F12 with line items and GST computation.
Create, Issue
Draft / issued / overdue / paid
Status tabs.
Filter
Credit / debit adjustments (authorised)
Credit / debit note against an issued invoice with reason.
Create note
Invoice print / download
PDF with invoice number and tax details.
Print, Download
Payments
Payment entries; payment proof
F13 with attachment.
Add payment
Verify payment (if delegated); pending verification
Verification queue with proof viewer and bank reference.
Verify, Reject
Receipts
Receipt generation after verification.
Print, Send
GST / Tax
GST details (authorised); CGST / SGST / IGST; HSN / SAC
Tax setup view and per-invoice breakup.
View
Tax summary
Period summary by rate and type.
Export*
Reports
Outstanding; receipts; invoice register; tax summary
Standard financial reports with date range.
Export*
Support
Ticket
Standard ticket UI.
Create
17.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Invoices due
Issued invoices due in next 7 days
Invoices › Due
Overdue
Issued invoices past due date
Invoices › Overdue
Payments pending verification
Payments Pending Verification
Payments › Pending
Paid / unpaid
Total collected vs outstanding
Invoices › Paid / Unpaid
GST invoice tasks
Orders needing tax invoice
Invoices › Tax tasks
17.4 Key screen specifications
Invoice list
Columns
Invoice no., bill-to, order / project, date, due date, taxable value, tax, total, paid, balance, status, actions
Filters
Status, client, date range, GST type, amount range, overdue age
Default sort
Invoice date descending
Row actions
Open, Print, Download, Record payment, Create credit note
Bulk actions
Download PDFs, Send reminders, Export*
Payment verification queue
Columns
Invoice / order, payer, amount, method, reference, evidence, date, status
Viewer
Split view with evidence image / PDF.
Checks
Duplicate reference warning; amount vs outstanding; date plausibility.
Decision
Verify (updates invoice balance and notifies) or Reject (reason, notifies payer).
Permission
Only when verification is delegated to this role.
Invoice detail
Header
Invoice number, status chip, bill-to, order link.
Body
Lines with HSN / SAC, taxable value, GST rate, CGST + SGST or IGST.
Tabs
Overview, Payments, Adjustments, Documents, Activity
Rules
Issued invoices are not editable; corrections via credit / debit note.
17.5 Workflows handled in this role’s UI
Invoice to payment
Order is Confirmed; invoice created (Draft).
Review lines and tax; Issue.
Payment recorded with proof.
Verifier verifies or rejects.
Invoice becomes Paid when balance = 0; receipt generated.
17.6 Permissions and restrictions
APPROVED RULE (carried from v1.0): Accountant / Billing Clerk is a web-only role. Finance visibility is permission-based and must not exceed authorised scope.
The role can
The role cannot
Create and issue invoices (if authorised)
Record payments and attach proof
Verify payments (if delegated)
View GST and tax summaries; run finance reports
Edit confirmed order quantities
Approve proofs or manage production
See student personal data beyond what billing needs
Use mobile app
17.7 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Tax
Intra-state invoices show CGST + SGST; inter-state show IGST; totals match to the rupee with rounding line where configured.
Issued immutability
Issued invoice cannot be edited; adjustments create linked notes.
Duplicate payments
Duplicate UTR is blocked or warned per setting.
Scope
Accountant cannot see clients outside authorised scope, including in search and reports.