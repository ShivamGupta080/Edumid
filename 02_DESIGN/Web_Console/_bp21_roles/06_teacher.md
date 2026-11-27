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