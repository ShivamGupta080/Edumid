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
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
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
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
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