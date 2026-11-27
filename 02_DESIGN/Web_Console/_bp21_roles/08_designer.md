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
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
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