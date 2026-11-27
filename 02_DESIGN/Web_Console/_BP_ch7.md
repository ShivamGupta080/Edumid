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