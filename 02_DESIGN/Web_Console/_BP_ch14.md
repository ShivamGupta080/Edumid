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