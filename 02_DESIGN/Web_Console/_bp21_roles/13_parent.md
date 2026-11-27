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