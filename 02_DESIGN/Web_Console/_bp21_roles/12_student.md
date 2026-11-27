18. Student
The student surface is intentionally small: see my card status, check my details and photo, and ask for a correction. It must never grow into a school ERP.
18.1 Role profile and surface
Surface
Mobile app or web, as configured by the school (M / W).
Scope
Own student record only.
Landing screen
Home.
Created by
Roster import / Principal; credentials delivery method per school configuration.
Content rule
Only the approved proof version is visible; drafts and in-review proofs are never shown to students.
Age consideration
Most students are minors. Language is simple, no free-text social features, and parents / school can restrict student access (to confirm in chapter 30).
18.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Home
Student profile summary; project / ID-card status; notifications
Card with photo, name, class; a single status timeline for the active project; latest notifications.
Open status, Open notification
My Profile
Student details; admission / class details; parent / guardian information
Read-only view; locked or non-editable fields are labelled.
View
Photo preview
Current photo in square frame.
View
Request correction (where enabled)
F5 simplified: pick field, enter correct value, reason.
Request
Photo
Capture / upload flow (if enabled)
Guided square capture with quality checks.
Capture, Upload
Preview / retake; photo status
Preview and status chip (Submitted, Processing, Needs Review, Accepted).
Retake, Submit
ID Card
Proof preview (approved version only)
Front / back of the approved card.
Zoom
Data correction request; approval status
Open requests and status.
Request, Track
Order / Card Status
Order milestone; in production; dispatched; delivery status
Milestone timeline only; no internal production detail.
View
Help
Support / contact school (configured)
Contact details or ticket form where enabled.
Contact
18.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Card status
Current milestone of the active project
ID Card / Order status
Proof / correction
Open correction request or approved proof available
ID Card
Notifications
Unread count
Notification list
18.4 Key screen specifications
Card status timeline
Milestones
Data submitted → Verified → Proof approved → Order confirmed → In production → Dispatched → Delivered.
Presentation
Vertical timeline; completed steps ticked with date; current step highlighted; next step described in one sentence.
Privacy
Shows this student’s own status only; no class-wide counts.
Request correction (student)
Fields
Choose field (limited list), proposed value, reason, optional evidence.
Locked state
If the record is Verified & Locked the form explains that the request goes to the school for approval.
After submit
Request appears in ID Card › Data correction request with status.
18.5 Permissions and restrictions
APPROVED RULE (carried from v1.0): Do not add unrelated school ERP modules such as attendance, fees, homework, timetable or examinations to the ID-card product UI unless separately approved.
The role can
The role cannot
View own details, photo, approved proof and card status
Capture / upload a photo where enabled
Request a correction
Edit locked data directly
See other students’ data
See unapproved proofs or internal notes
Approve proofs
18.6 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Approved-only
A proof in Review is never shown; the card tab says “Your card is being prepared.”
Photo
Upload enforces square 1:1; non-square opens crop tool.
Scope
Student cannot reach another student’s record by changing IDs in URLs or deep links.
19. Parent / Guardian
Parents see the card journey for their child or children and can raise corrections or supply a photo where enabled. Parent access is linked from the student record; one parent account can link to several children across the same school or different schools.
19.1 Role profile and surface
Surface
Mobile app or web, as configured (M / W).
Scope
Linked child or children only.
Landing screen
Home with child switcher.
Linking
Student record › Parent / guardian tab shows Linked / Invite sent / Not linked; verification by mobile OTP matched to guardian mobile on record.
Content rule
Only approved proof version is shown.
19.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Home
Linked child / children; card project status; alerts
Child switcher at top; status card; alerts for corrections or photo requests.
Switch child, Open alert
Child Profile
Student details (permissioned); photo preview; parent / guardian details
Read-only view with Request correction link.
View
Photo / Data
Photo capture / upload if enabled; preview
Guided square capture; preview; submit for school review.
Capture, Upload
Data correction request
F5 simplified.
Request
ID Card
Approved proof preview; correction request; proof / status information
Front / back view; status of any correction.
View, Request correction
Card Status
Confirmed order; in production; dispatch; delivery milestone
Milestone timeline only.
View
Notifications
Project notifications; corrections; delivery updates
Feed with filters; push / SMS per preferences.
Open
Help
Support / school contact
School contact and ticket form where enabled.
Contact
19.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Linked children
Count with status chip per child
Child switcher
Card project status
Current milestone
Card Status
Alerts
Photo needed, correction decision, delivery
Notifications
19.4 Key screen specifications
Photo upload by parent
Entry
Only if the project enables parent photo; shows a deadline.
Guidance
Same square capture screen as field app, simplified wording (plain background, face centred, no cap / glasses glare).
After submit
Status “Submitted to school”; teacher / Principal reviews; AI processing status is not exposed unless configured.
Correction decision feedback
States
Submitted → In review → Approved / Rejected (with reason).
Notification
Parent is notified of the outcome with a link back to the child’s card status.
19.5 Permissions and restrictions
APPROVED RULE (carried from v1.0): Do not add unrelated school ERP modules such as attendance, fees, homework, timetable or examinations to the ID-card product UI unless separately approved.
The role can
The role cannot
View linked child’s approved proof and card milestones
Submit photo (where enabled) and correction requests
Receive notifications
Approve proofs or lock data
See other children’s data
See internal remarks, production tasks or finance
Edit verified data directly
19.6 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Multi-child
Switching child changes all screens and notifications; no data bleed between children.
Link security
Unlinking by school immediately removes access.
Privacy
Parent screens never show contact details of other parents.