20. Driver
The driver surface is a minimal mobile app for ID-card-scope transport: assignment, location sharing (where policy allows) and trip status. It is not a transport ERP.
20.1 Role profile and surface
Surface
Mobile app (M).
Scope
Own route / vehicle assignment.
Landing screen
Dashboard.
Created by
Principal (Driver / Transport menu).
Privacy
Student roster shown is limited and only fields authorised by the school are visible.
20.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
Assigned route / vehicle (if enabled); trip status; bus tracking status; alerts
Route card, big Start / End trip control and GPS status.
Start trip, End trip
Profile
Driver profile; contact details; vehicle / assignment details
Read view; update via school.
View
Tracking
Start / stop location sharing (policy / configuration); GPS status
Toggle with permission rationale; GPS and connectivity indicators.
Start sharing, Stop
Trip / route status; connectivity status
Current stop and trip progress.
Mark stop
Assigned Students / Route
Assigned route roster (limited); relevant emergency / contact fields only if authorised; route updates
Names and stops; contact fields hidden unless authorised.
View
Activity
Tracking history (limited); trip events
Last 7 days of trips.
View
Help
Support
Contact school / ticket.
Create
20.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Trip status
Not started / In progress / Completed
Dashboard
Route / assignment
Current route and vehicle
Assigned route
20.4 Key screen specifications
Tracking screen
Controls
Start trip, End trip, Pause sharing (if policy allows), SOS / help (if configured).
Indicators
GPS signal, battery saver warning, connectivity (buffering when offline).
Behaviour
Location shared only while a trip is active; clear banner “Location is being shared with school and parents”.
Access
Parent / principal tracking access follows school configuration.
20.5 Permissions and restrictions
The role can
The role cannot
Start / end trips and share location per policy
View limited route roster
See student photos, data or card status
Access any web portal
Edit route assignment
20.6 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Location policy
No location is sent before Start trip or after End trip; background tracking permission rationale is shown.
Offline
Location points are buffered and sent in order when connectivity returns.
Privacy
Roster never includes data beyond what the school authorised.
21. Support ticket system (all roles)
One ticket UI serves every role. What changes is scope (you see only tickets you raised or are assigned / authorised to see) and the internal-only controls available to platform and vendor staff.
21.1 Ticket screens
Screen
Content
Primary actions
Ticket dashboard
Tiles: Open, Pending user, Pending internal team, Escalated, Resolved, Closed, SLA due today, Overdue. Each opens the filtered list.
Open list, Create ticket
Create ticket
Form F14. Linked records auto-filled when raised from a record (for example “Raise ticket” on an order).
Submit, Save draft
Ticket list
Search, filters, status, priority, assigned team / owner, SLA clock, created / updated.
Open, Assign*, Bulk update*
Ticket detail
Conversation thread (customer-visible replies and internal notes distinct), attachments, assignment, escalate, resolve / reopen, audit trail, linked entity card.
Reply, Add internal note, Assign, Escalate, Resolve, Reopen
21.2 Ticket list specification
Columns
Ticket ID, subject / category, requester, linked entity, priority, status, owner, SLA due, age, last update
Filters
Status, priority, category, owner, team, linked school / project / order, SLA state (due today, overdue, breached), date range
Default sort
SLA due ascending for staff; last update descending for requesters
Bulk actions (staff)
Assign, Change priority, Merge duplicates, Close resolved
Requester view
Simplified list: ticket ID, subject, status, last update, with “Reply needed” chip
21.3 Ticket detail specification
Zone
Specification
Header
Ticket ID, subject, status chip, priority chip, SLA clock (first response and resolution), owner.
Thread
Chronological messages with author role; internal notes have amber background and “Internal” badge; attachments inline.
Composer
Reply (customer-visible) and Internal note tabs; canned responses (staff); attach files; “Reply & set Pending User”.
Right rail
Requester, linked school / project / order with deep links, category, assignment (team and person), tags, related tickets.
Actions
Assign, Escalate (with reason and target), Resolve (with resolution summary), Reopen (where permitted, within a reopen window), Close.
Audit
Assignment changes, status changes, escalation, priority changes.
21.4 Statuses, SLA and escalation
Statuses: Open → Assigned → In Progress → Pending User / Pending Internal → Escalated → Resolved → Closed. Reopen is allowed where permitted.
SLA clocks: first response and resolution, calculated on configured business hours and calendars; clock pauses in Pending User and resumes on reply.
SLA chips: green (> 50% time left), amber (≤ 50%), red (overdue). Breach raises an escalation notification to the owner’s lead.
Auto-close: Resolved tickets close automatically after a configured number of days without reply.
21.5 Admin configuration
Area
Configurable items
Categories
Category list, default team and default priority per category, required linked-entity per category
Priority definitions
Priority names, descriptions and default SLA targets
Routing
Rules by category, role, vendor, school, keyword
SLA business hours / calendars
Working hours, holidays, time zone, per-team calendars
Escalation rules
Trigger (time, priority, keyword), target role, notification channel
Response / resolution targets
Per priority and category
21.6 Role differences
Role
Can see
Special controls
Primary Owner / Super Admin
All tickets
Routing, SLA, escalation, analytics, merge
Main Vendor / Sub Vendor
Own and scoped tickets
Create, reply, escalate within scope
Principal / Teacher / school staff
Own tickets and school-linked tickets (Principal)
Create, reply
Support Executive
Authorised tickets and linked records (read-only unless granted)
Assign, reply, internal note, escalate, resolve; no access to finance or student edit
Field Executive, Designer, PM, Accountant, Driver
Own tickets
Create (where configured), reply
Student / Parent
Own tickets only where enabled
Create, reply; no internal notes
Public customer
Own order tickets
Create, reply
APPROVED RULE (carried from v1.0): Internal notes must be clearly separated from client-visible notes. Show SLA due / overdue, priority, task owner, next action and age wherever a queue is operationally important.