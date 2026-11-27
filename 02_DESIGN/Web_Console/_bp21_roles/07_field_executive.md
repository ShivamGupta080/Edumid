13. Field Executive / Field Photographer / Data Collector (mobile app)
The field app is built for speed, one-handed use and unreliable connectivity. Every screen works offline, saves locally first and syncs in the background. The goal: capture a clean square portrait and complete the student’s data in under a minute per student.
13.1 Role profile and surface
Surface
Mobile app only (M). No web login.
Scope
Assigned school / project / class tasks only.
Landing screen
Home.
Created by
Vendor or school (Principal) as configured; separate from Principal-created school staff roles.
Bottom tabs (proposed)
Home · Assignments · Capture · Follow-up · More (Activity, Help, Profile).
Offline
Fully offline-capable for assigned tasks; roster and form definitions are downloaded when a task is opened or pre-downloaded on Wi-Fi.
13.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Home
Assigned schools / projects; tasks today
Cards for each school / project with today’s target and progress; overdue badge.
Open assignment
Collection progress; sync status; due / overdue alerts
Progress ring, sync status chip (Synced / Pending n / Error), alert list.
Sync now, Open alert
My Assignments
School / project list (assigned only); class / section task list
Drill from school → project → class; each row shows captured / total.
Open class
Student capture queue; task detail
List of students still to capture with quick search; task instructions from vendor.
Start capture
Student Capture
Find / select assigned student
Search by name or admission number; scan option if QR / barcode is configured.
Select
Confirm student identity / details
Shows name, class, admission number and any existing photo; person confirms the right child.
Confirm, Not this student
Capture square 1:1 portrait; preview / retake; background / framing guidance
Camera step (below).
Capture, Retake
Capture guardian / student data fields permitted; save draft / sync
Short form for fields enabled by the project.
Save, Save & next
Data Collection
Student form; parent / guardian details; allowed custom fields
Sectioned form; only fields enabled for field staff appear.
Edit
Missing-field warnings; review before submit; submit / update
Summary of missing items; submit changes state to Submitted → Pending Verification.
Submit
Photo Capture
Camera capture; crop / square preview; quality guidance; retake
Live preview with square mask and guidance.
Capture
Upload / sync status; AI processing status (if surfaced)
Per-photo chip: Pending upload, Uploaded, Queued, Processing, Success, Failed, Needs Review.
Retry upload
Incomplete / Follow-up
Incomplete records; pending photo capture
Lists with reason (no photo, missing field, rejected photo).
Open, Mark revisit
Failed upload / sync; revisit queue
Items needing action with error reason.
Retry, Resolve
Activity
Submitted records; recent captures; task completion
Chronological log with undo window for the last capture (until synced).
Open
Help
Offline / sync troubleshooting; support ticket (configured)
Step-by-step guides and ticket form.
Create ticket
13.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Tasks today
Assigned classes due today
My Assignments › Today
Assigned students
Total students in assigned tasks
Student capture queue
Capture pending
Students without active photo
Student capture queue › No photo
Sync errors
Items failed to sync
Follow-up › Failed upload / sync
Follow-up
Incomplete / revisit items
Follow-up
13.4 Key screen specifications
Camera capture screen
Frame
Square 1:1 mask with face guide oval; rule-of-thirds optional.
Live guidance
Text and icon hints: Move closer, Move back, Face the camera, Too dark, Hold steady. Hints turn green when conditions pass.
Auto checks on capture
Face detected, face centred, brightness, blur, resolution. Result shown as Pass / Warn / Fail with the reason.
Controls
Large shutter button (≥ 64 px), flip camera, flash toggle (where supported), grid toggle, back.
After capture
Preview with square crop adjust; Retake / Use photo. Fail results require retake unless the project allows override with a reason.
Device handling
Permission rationale screen before OS prompt; low-storage warning; camera error recovery with “Open settings”.
Stored data
Original saved untouched; any crop is a derivative; AI processing happens server-side.
Sync centre
Entry
Tap sync chip in the top bar.
Content
Counts of Pending, Uploading, Failed; per-item list with size, age and error.
Actions
Sync now, Retry item, Retry all, Pause on mobile data, Delete local copy (only after confirmed sync).
Network rules
Photos upload on Wi-Fi by default; “Allow mobile data” toggle in More.
Conflict handling
If the server record changed (for example it is now Verified & Locked) the item shows “Cannot apply – record locked”; the capture is kept as a pending attachment and reported to the school for a correction request.
Student capture flow (end to end)
Step 1
Pick class → search student.
Step 2
Confirm identity (name, class, admission number, existing photo).
Step 3
Capture photo; pass checks; accept.
Step 4
Fill permitted fields; missing-field warnings.
Step 5
Save → next student (auto-advance to next uncaptured student in the same class).
Step 6
Background sync; AI status appears later if surfaced.
13.5 Workflows handled in this role’s UI
Daily field routine
Open Home on Wi-Fi; tasks and rosters sync.
Open assignment; capture students; submit.
At end of day open Sync centre; ensure Pending = 0.
Review Follow-up for revisits and failed uploads.
Supervisor sees progress on the Main Vendor / Sub Vendor board.
13.6 Permissions and restrictions
APPROVED RULE (carried from v1.0): Field Executive is assigned-school/project scoped, mobile-app-only, and does not receive proof approval, payment, print-order management or deletion access. This role is separate from Principal-created school staff roles. All student photos are square 1:1.
The role can
The role cannot
See assigned tasks and rosters
Capture photos and submit permitted data
Retry sync and manage follow-up items
Raise help tickets (where configured)
Log in on web
Approve proofs, view payments or orders
Delete students
Edit locked records or Admission Number
See students outside assigned tasks
13.7 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Offline
With airplane mode on, a full capture-to-submit cycle works; items show Pending n and sync after reconnect without duplication.
Square
Every saved photo is 1:1; non-square gallery selections force crop.
Locked record
Syncing a capture for a locked record is rejected with a clear message and is not lost.
Device
App handles camera denied, storage full, and app kill mid-capture (draft restored).
Battery / performance
Capture loop remains under 1 s from shutter to preview on mid-range devices.
Surface
Web login attempt by this role shows “Use the EdumID mobile app”.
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