31. Drill-down trace maps: from tile to final action
This chapter follows every important dashboard tile and notification all the way down: Level 1 the tile, Level 2 the filtered list, Level 3 the record, Level 4 the tab or panel, Level 5 the button, Level 6 the dialog or form, Level 7 the result. Each trace states the filter applied, the sort, the dialog used and what changes afterwards, so a designer can draw every frame and a developer can wire every call.
NOTE: Conventions: audit events use UPPER_SNAKE names (for example VENDOR_APPROVED). “Tile −1” means the originating tile count reduces by one on the next refresh (within 60 seconds). Notifications name the recipient role. All message texts are in chapter 33. Every trace also assumes the screen-state rules of chapter 4.10 (loading, empty, error, permission denied).
31.1 Trace rules that apply to every role
A tile always opens a list that shows the filter as a removable chip, the same count as the tile, and the same default sort as stated here.
Opening a row keeps the list position; Back returns to the same page, filter and scroll position.
Primary action on a record is the next workflow step for the viewer; secondary actions are under More.
A button that cannot run is hidden if the role never has it, and disabled with a tooltip if the state blocks it (tooltip text in chapter 32).
Every dialog ends in one of three outcomes: success toast, inline blocking error (dialog stays open), or cancel (nothing changes).
After success the person lands where it is most useful: on the next item in the queue for queue work, otherwise on the updated record.
31.2 Primary Owner traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
PO-1
Tile “Vendor applications” › Vendor applications (Status = Pending Review; oldest first) › application row › Application summary (read) › Escalate
Escalate → dialog: Super Admin to nudge, note → Send
Task created for Super Admin; toast “Reminder sent to [name]”; audit APPLICATION_ESCALATED; notification to that Super Admin; Primary Owner tile unchanged
PO-2
Tile “Unassigned schools” › Unassigned schools (age descending) › school row › Overview › Assign vendor (shown only if the Owner holds the right)
Assign vendor → dialog F-assign with impact summary → Confirm
School status Pending Assignment → Assigned; audit SCHOOL_VENDOR_ASSIGNED; vendor and school notified; tile −1
PO-3
Tile “SLA today / overdue” › Support & SLA › Overdue (SLA overdue longest first) › ticket row › Ticket detail › Escalate or Assign
Assign → dialog: team, person, note
Status Assigned; SLA clock continues; audit TICKET_ASSIGNED; owner notified
PO-4
Tile “Platform health” › Exception alerts (severity high first) › alert row › Alert detail › Acknowledge
Acknowledge → dialog: owner, note
Alert status Acknowledged; audit ALERT_ACKNOWLEDGED; stays visible until resolved
PO-5
Tile “AI queue” › AI queue (read-only link; Status = Failed + Needs Review) › photo row › Compare view
None for Owner (read-only); link “Ask Super Admin to review” creates a task
Toast “Task created”; audit TASK_CREATED
PO-6
Tile “Finance overview (restricted)” › Vendor financial overview › vendor row › Invoices tab › invoice row
Export (if granted) → dialog: format, date range
Background export; notification with download link; audit EXPORT_FINANCE
PO-7
Menu Super Admin Management › Super Admin directory › row › Permissions tab › Edit permissions
Save → diff dialog → reason → re-authenticate
Permissions updated; banner shown to that Super Admin; audit PERMISSION_CHANGED with before / after
PO-8
Menu Audit & Security › Platform audit logs (saved view “Deletions and restores”) › entry row › detail drawer
None (read); Export audit if granted
Audit export logged as EXPORT_AUDIT
31.3 Super Admin traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
SA-1
Tile “Pending vendor applications” › Vendor application review (Status = Pending Review; oldest first) › application row › Split view: documents and checklist
Approve → dialog: vendor code (generated or pre-issued), optional schools to assign → Confirm
Status Approved (Active after assignment / activation); toast “Vendor approved. Code [code] issued.”; audit VENDOR_APPROVED; invite email to vendor admin; tile −1
SA-2
Same path
Reject → dialog: reason dropdown + message (min 10 characters) → Confirm
Status Rejected; applicant notified with reason; audit VENDOR_REJECTED; tile −1
SA-3
Same path
Need More Information → dialog: items requested, due date → Send
Status Need More Information; SLA clock paused; applicant notified; audit VENDOR_INFO_REQUESTED
SA-4
Tile “Vendor assignment queue” › School & Client › Pending assignment (age descending) › school row › Overview
Assign (accept suggestion) → confirm dialog showing vendor, capacity
School Pending Assignment → Assigned; vendor notified; audit SCHOOL_VENDOR_ASSIGNED; tile −1
SA-5
Same path
Assign another → typeahead vendor; reason required when overriding the suggestion
Same as above plus override reason in audit; if vendor outside service area a warning chip is shown
SA-6
Tile “Awaiting verification” › Student directory (Verification = Pending Verification; school then class) › student row › Verification tab
View only; Super Admin may Nudge school → dialog: message, recipients
Reminder to Principal and Teacher; audit VERIFICATION_NUDGE_SENT
SA-7
Tile “AI failed / needs review” › AI queue (Status = Failed or Needs Review; oldest first) › photo row › Compare view (original vs processed)
Accept processed → confirm
Photo Needs Review → Success; student photo updated; audit PHOTO_AI_ACCEPTED; owner notified
SA-8
Same path
Use original → dialog: reason
Processed derivative set aside; original becomes active; audit PHOTO_ORIGINAL_USED
SA-9
Same path
Request recapture → dialog: reason, recipient (Field Executive or school)
Photo status Recapture Requested; task created; audit PHOTO_RECAPTURE_REQUESTED; Field Executive or school notified; tile −1
SA-10
Tile “Orders awaiting confirmation” › Print Orders (Status = Awaiting Confirmation; SLA due first) › order row › Overview and Items tabs
Confirm order (if authorised) → dialog stating product, quantity, billing become locked → Confirm
Order Confirmed; production job created; invoice task; audit ORDER_CONFIRMED; school, vendor, Accountant notified; tile −1
SA-11
Tile “Payment verification queue” › Finance › Payment verification (Status = Pending Verification; oldest first) › payment row › Proof viewer
Verify → confirm; or Reject → reason dialog
Payment Verified (invoice balance updated) or Rejected; payer notified; audit PAYMENT_VERIFIED / PAYMENT_REJECTED
SA-12
Tile “Permanent deletion requests” › Deletion approvals (oldest first) › request row › Detail (record summary, linked orders)
Approve → type-to-confirm admission number; or Reject → reason
Record permanently removed or request closed; audit STUDENT_PERMANENTLY_DELETED with before-state summary; requester notified; tile −1
SA-13
Tile “Dispatch / delivery pending” › Delivery & Logistics › Undelivered / exception (age descending) › batch row › Discrepancy tab
Raise ticket → F14 pre-filled; or Escalate to vendor
Ticket created and linked; audit DELIVERY_EXCEPTION_ESCALATED; vendor notified
SA-14
Tile “SLA due today / overdue” › Support (SLA due first) › ticket row › Conversation
Reply (customer-visible) or Add internal note
Message posted; first-response SLA satisfied if first reply; audit TICKET_REPLIED
SA-15
Tile “Data / photo collection progress” › Projects › Data-collection progress (lowest completion first) › project row › Data collection tab › class row
Nudge vendor → dialog: message; or Assign Field Executive (vendor-owned, request only)
Notification to vendor; audit COLLECTION_NUDGE_SENT
SA-16
Menu E-commerce › Pending assignment queue (age descending) › order row › Order summary
Assign Main Vendor → dialog: Main Vendor typeahead with capacity
Order Payment verified → Assigned; customer milestone “Assigned” posted; audit ORDER_ASSIGNED_MAIN_VENDOR; Main Vendor notified; tile −1
31.4 Main Vendor traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
MV-1
Tile “Assigned schools / clients” › Client / School list (Status = Active; completion ascending) › school row › Projects tab › project row
Create project → wizard F3 → Create
Project in Setup; audit PROJECT_CREATED; school notified
MV-2
Tile “Sub Vendors” › Sub Vendor list (Status = Active; SLA ascending) › row › Scope tab
Assign scope → two-pane dialog with per-school permissions → Save
Sub Vendor sees assigned schools immediately; audit SUBVENDOR_SCOPE_CHANGED; Sub Vendor notified
MV-3
Tile “Field collection progress” › Field Operations › Progress (completion ascending) › school › class task card
Assign Field Executive → dialog (executive, tasks, due date, note) → Assign
Task appears on that executive’s mobile Home; audit FIELD_TASK_ASSIGNED; executive notified
MV-4
Tile “Pending proof / school approvals” › Projects (Proof status = Review) › project row › Design & proof tab
Remind Principal → dialog: message
Notification to Principal and delegates; audit PROOF_REMINDER_SENT
MV-5
Tile “Orders in production” › Production queue (priority then SLA) › job row › Specification tab
Set priority → dialog: High / Normal / Low, rank, reason
Priority updated; Production Manager sees it read-only; audit PRIORITY_CHANGED with before / after
MV-6
Same tile › Production › PM assignment
Assign / Remove Production Manager → dialog; removal requires reassigning active jobs
Audit PM_ASSIGNMENT_CHANGED; PM notified
MV-7
Tile “Dispatch / delivery pending” › Delivery (Awaiting school confirmation; oldest first) › batch row
Remind school → dialog: message
Notification to Principal; audit DELIVERY_REMINDER_SENT
MV-8
Reprint request notification › Print Orders › Correction / reprint › request row › Evidence tab
Approve → dialog: cost responsibility, notes; or Reject → reason
Approved creates a linked reprint job at the vendor-set priority; audit REPRINT_APPROVED / REPRINT_REJECTED; PM and requester notified
MV-9
Tile “Finance snapshot” › Finance › Client invoices (Overdue first) › invoice row
Download statement or Send reminder → dialog: template
Audit STATEMENT_DOWNLOADED / PAYMENT_REMINDER_SENT
31.5 Sub Vendor traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
SV-1
Tile “Incomplete students / photos” › Students & Photos (Completeness < 100%; school then class) › student row › Overview
Assign Field Executive → dialog; or Request recapture
Task created; audit FIELD_TASK_ASSIGNED; executive notified
SV-2
Tile “Pending corrections” › Corrections queue (oldest first) › correction row › Current vs proposed
Forward to school → dialog: note (Sub Vendor cannot decide)
Status In Review at school; audit CORRECTION_FORWARDED
SV-3
Tile “Orders / production” › Print Orders (own scope; Status = In Production) › order row › Production tab (milestones)
Request reprint → F9
Request Submitted; vendor approver notified; audit REPRINT_REQUESTED
SV-4
Tile “Assigned schools / projects” › My Schools › school row
Request assignment change → dialog: reason
Request to Main Vendor; audit ASSIGNMENT_CHANGE_REQUESTED
SV-5
Tile “SLA today / overdue” › Dashboard Today board › item
Opens the underlying record; no separate action
—
31.6 Principal traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
PR-1
Tile “Total students” › Student directory (all active; class then roll number) › student row › Overview
Edit → F4 → Save
Record updated (unlocked records only); audit STUDENT_EDITED with before / after
PR-2
Tile “Without photo” › Student directory (Photo = No; class order) › student row › Photos tab
Capture / upload photo → square capture or crop → Save
Photo saved; AI status Queued; completeness updates; tile −1 after processing; audit PHOTO_ADDED
PR-3
Tile “Incomplete records” › Student directory (Completeness < 100%; lowest first) › student row › Profile details
Edit → missing fields highlighted → Save, then Submit for verification
Status Submitted → Pending Verification; audit STUDENT_SUBMITTED
PR-4
Tile “Verification pending” › Data verification workspace (class list; Pending Verification) › class › student card
Verify (single) or Verify & Lock selected → dialog: confirm lock
Student Verified & Locked; ordinary editing ends; audit STUDENT_VERIFIED_LOCKED; tile −1; Principal sees class progress bar advance
PR-5
Same path
Return for correction → dialog: reason dropdown + note
Status Correction Required; owner notified with reason; audit STUDENT_RETURNED
PR-6
Tile “Proof approval pending” › Design & Proof › Proof review (version in Review) › Proof review screen › Navigator, Preview, Checks
Approve proof → approval dialog showing version, student count → Confirm
Proof Approved then project Locked; records approver, role, time, version; order creation unlocks; audit PROOF_APPROVED; Designer, vendor notified
PR-7
Same path
Request correction → dialog: flagged students, comment, optional annotation
Proof Review → Correction; Designer task created; audit PROOF_CORRECTION_REQUESTED
PR-8
Same path
Reject → dialog: reason (mandatory)
Proof returned; audit PROOF_REJECTED
PR-9
Tile “Order status” (donut slice “Awaiting Confirmation”) › Orders (Status filter) › order row › Items tab
Confirm order → lock dialog; or Edit draft if Draft
Order Confirmed; locks applied; audit ORDER_CONFIRMED; vendor and Accountant notified
PR-10
Tile “Dispatched / delivered” › Delivery batches (Dispatched, not confirmed; oldest first) › batch row
Confirm delivery → F11 (received quantity; discrepancy if different)
Batch Delivered / Partially Delivered; if all batches done order Delivered; audit DELIVERY_CONFIRMED; vendor notified
PR-11
Tile “Correction requests” › Student Management › Corrections (oldest first) › request row › Current vs proposed + evidence
Approve or Reject (reason)
Record updated and, if locked, controlled unlock then re-verify; proof version bumped if card data changed; audit CORRECTION_APPROVED / CORRECTION_REJECTED; requester notified
PR-12
Tile “School-wide project progress” › Project Management › project row › Data collection tab › class row
Open class (drill to Student directory filtered to class)
—
PR-13
Notification “Delegation expiring” › Settings › Delegated approvers
Extend or Revoke → dialog
Audit DELEGATION_EXTENDED / DELEGATION_REVOKED; delegate notified
31.7 Teacher traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
TC-1
Tile “Incomplete student data” › My Classes (Completeness < 100%; assigned classes only) › student row › Profile details
Edit (authorised fields) → Save draft or Submit for verification
Draft saved locally or status Pending Verification; audit STUDENT_SUBMITTED
TC-2
Tile “Missing photos” › My Classes (Photo = No) › student row › Photos tab
Capture / upload (where enabled) → Save
Photo queued for AI; audit PHOTO_ADDED
TC-3
Tile “Pending verification” › Verification (class › Pending Verification) › student card
Verify, Return for correction (reason), or Verify & Lock class
As Principal trace PR-4 / PR-5 limited to assigned class
TC-4
Tile “Correction requests” › Student Data › Corrections › request row
Approve (if permitted) or Forward to Principal
Audit CORRECTION_APPROVED / CORRECTION_FORWARDED
TC-5
Tile “Proof review tasks” › Proofs (assigned classes) › student card in proof screen
Flag student → comment; Submit correction
Flags visible to Principal and Designer; audit PROOF_STUDENT_FLAGGED (no final approval control)
TC-6
Tile “Project deadlines” › Project details
—
Read only
31.8 Field Executive traces (mobile)
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
FE-1
Home › card “Tasks today” › Assignment › Class › Student capture queue (not captured first) › student
Confirm student → Capture photo → Accept → Fill fields → Save & next
Local record Pending sync; auto-advance to next student; on sync status Submitted; audit STUDENT_CAPTURED
FE-2
Home › “Sync errors” chip › Sync centre › failed item
Retry / Retry all
Item Uploaded or error reason shown; audit SYNC_RETRY (device log)
FE-3
Follow-up › Incomplete records › student
Revisit (mark and schedule) or Open to complete
Item leaves queue when complete; audit FOLLOWUP_RESOLVED
FE-4
Follow-up › Rejected photos (from Needs Review / recapture request) › student
Retake → capture flow
New photo replaces; previous kept in history; status Queued
FE-5
Home › Overdue alert › Assignment
Open the task; no separate action
—
31.9 Designer traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
DS-1
Tile “Proof files to prepare” › Artwork & Pre-Press (project ready; deadline first) › project › Artwork workspace
Run validation then Generate proofs → batch job
Proof version created; blocking checks listed; audit PROOF_GENERATED
DS-2
Same path
Submit for review → dialog: change summary
Project Preview → Review; approvers notified; audit PROOF_SUBMITTED
DS-3
Tile “Correction tasks” › Corrections (oldest first) › correction row › Reviewer comment + annotated card
Mark resolved then Resubmit → dialog: summary
New version Review; audit PROOF_RESUBMITTED; approvers notified
DS-4
Notification “Proof approved” › Production-ready files › project
Build export package → checklist → Hand off
Package Ready for Production Manager; audit PACKAGE_HANDED_OFF; PM notified
31.10 Production Manager traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
PM-1
Tile “Ready jobs” › Production queue (Ready; vendor priority then SLA) › job row › Specification tab
Complete Job setup checklist then Start printing → hold-to-confirm dialog
Order Confirmed → In Production; operators’ tasks enabled; milestone posted to school; audit PRINT_STARTED
PM-2
Same path
Assign operators → dialog: machine, operator, target quantity, instructions
Task created; operator notified; audit TASK_ASSIGNED
PM-3
Tile “Printing” › Production queue (Printing) › job row › Execution log
Pause (reason) / Resume; Record issue (type, photo, note)
Job paused; SLA flagged; audit PRINT_PAUSED / PRINT_RESUMED / ISSUE_RECORDED
PM-4
Tile “QC pending” › Print Execution › QC list › job row › QC form
Pass or Fail (defect reasons, photos) then Complete
Pass: Ready to Dispatch; Fail: prompt to create reprint request; audit QC_PASSED / QC_FAILED
PM-5
Tile “Dispatch ready” › Dispatch › Ready jobs › job row
Create dispatch → F10 → Save
Order Partially Dispatched / Dispatched; school milestone; audit DISPATCH_CREATED
PM-6
Tile “Reprint requests” › Reprints (Pending) › request row
Track (read); Withdraw → reason
Audit REPRINT_WITHDRAWN
31.11 Machine Operator traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
MO-1
Dashboard “Now” › My Tasks › task
Begin task (enabled after PM print start) → Add quantity repeatedly
Task In Progress; quantity logged; audit TASK_PROGRESS
MO-2
Task screen › Issue
Report issue → dialog: type, photo, note
PM notified; audit ISSUE_REPORTED
MO-3
Task screen
Complete task → checklist must be ticked
Task Complete; PM QC queue; audit TASK_COMPLETED
31.12 Accountant traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
AC-1
Tile “Invoices due” › Invoices (Issued; due soonest) › invoice row › Overview
Record payment → F13 → Save
Payment Pending Verification; audit PAYMENT_RECORDED
AC-2
Tile “Payments pending verification” › Payments (oldest first) › payment row › Proof viewer
Verify / Reject (if delegated)
Invoice balance updated; receipt generated; audit PAYMENT_VERIFIED
AC-3
Tile “GST invoice tasks” › Invoices › Tax tasks › order row
Create invoice → F12 → Issue
Invoice Issued, number assigned; audit INVOICE_ISSUED; payer notified
AC-4
Tile “Overdue” › Invoices (Overdue; oldest first) › row
Send reminder → template dialog
Audit PAYMENT_REMINDER_SENT
AC-5
Invoice row › Adjustments tab
Create credit / debit note → reason, amount
Linked note; audit INVOICE_ADJUSTED
31.13 Student, Parent and Driver traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
SP-1
Student Home › “Card status” › Timeline
—
Read only; each step shows date
SP-2
Student › ID Card › Approved proof
Request correction → simplified F5
Request Submitted; school notified; audit CORRECTION_REQUESTED
SP-3
Parent Home › child card › Alerts “Photo needed”
Capture / upload → square capture → Submit
Photo Submitted to school; audit PHOTO_ADDED_BY_PARENT; Teacher / Principal notified
SP-4
Parent › Notifications “Correction decided” › Child card
—
Shows Approved or Rejected with reason
SP-5
Driver Dashboard › Trip card
Start trip → End trip
Location sharing on / off; audit TRIP_STARTED / TRIP_ENDED
31.14 Support, e-commerce and customer traces
#
Entry point and path (tile › list › record › tab)
Final action and dialog
Result: status, message, audit, notification
SC-1
Ticket dashboard tile “Open” › Ticket list (Open; SLA due first) › ticket row › Conversation
Reply or Add internal note; Assign; Escalate (reason, target); Resolve (summary)
Status changes per chapter 24; SLA clock updates; audit TICKET_*; requester notified
SC-2
Ticket › Linked entity card › Order or student record
Open the linked record (permission applies)
Permission-denied state if out of scope
SC-3
Storefront › Product › Cart › Checkout › Payment
Place order
Order received; confirmation email / SMS; customer milestone 1
SC-4
Customer Track order link › Timeline
—
Milestones only; no internal data
SC-5
Public order notification (Super Admin) › Pending assignment › order
Assign Main Vendor
As trace SA-16