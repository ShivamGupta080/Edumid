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