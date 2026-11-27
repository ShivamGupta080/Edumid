17. Accountant / Billing Clerk
The Accountant manages invoices, payment records and tax details within the finance scope they are authorised for. The UI is table-first with strong filtering, clear tax breakdowns and printable documents.
17.1 Role profile and surface
Surface
Web portal only (W).
Scope
Authorised finance scope only (vendor or school as configured).
Landing screen
Dashboard.
Created by
Vendor or Principal-created staff role as configured.
Visibility
Finance visibility is permission-based; vendor-level, Sub Vendor and school staff visibility must not exceed their authorised scope.
17.2 Menu map (menu → submenu → screen)
Submenu / screen
What the screen contains and how it behaves
Primary actions
Dashboard
Invoices due; payments pending verification; paid / unpaid
Tiles and ageing summary.
Open list
Client balances (authorised); GST invoice tasks
Balances by client; pending tax invoice tasks.
Open list
Invoices
Invoice list; invoice detail
List with status tabs; detail with lines, tax breakup, payments and PDF preview.
Open
Create invoice (authorised)
F12 with line items and GST computation.
Create, Issue
Draft / issued / overdue / paid
Status tabs.
Filter
Credit / debit adjustments (authorised)
Credit / debit note against an issued invoice with reason.
Create note
Invoice print / download
PDF with invoice number and tax details.
Print, Download
Payments
Payment entries; payment proof
F13 with attachment.
Add payment
Verify payment (if delegated); pending verification
Verification queue with proof viewer and bank reference.
Verify, Reject
Receipts
Receipt generation after verification.
Print, Send
GST / Tax
GST details (authorised); CGST / SGST / IGST; HSN / SAC
Tax setup view and per-invoice breakup.
View
Tax summary
Period summary by rate and type.
Export*
Reports
Outstanding; receipts; invoice register; tax summary
Standard financial reports with date range.
Export*
Support
Ticket
Standard ticket UI.
Create
17.3 Dashboard tiles and drill-down
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column; chapter 31 traces each tile on to the final button, dialog, result, audit event and notification. The destination list shows a removable filter chip so the person can see why the list is filtered.
Tile
Metric definition
Opens (filtered view)
Invoices due
Issued invoices due in next 7 days
Invoices › Due
Overdue
Issued invoices past due date
Invoices › Overdue
Payments pending verification
Payments Pending Verification
Payments › Pending
Paid / unpaid
Total collected vs outstanding
Invoices › Paid / Unpaid
GST invoice tasks
Orders needing tax invoice
Invoices › Tax tasks
17.4 Key screen specifications
Invoice list
Columns
Invoice no., bill-to, order / project, date, due date, taxable value, tax, total, paid, balance, status, actions
Filters
Status, client, date range, GST type, amount range, overdue age
Default sort
Invoice date descending
Row actions
Open, Print, Download, Record payment, Create credit note
Bulk actions
Download PDFs, Send reminders, Export*
Payment verification queue
Columns
Invoice / order, payer, amount, method, reference, evidence, date, status
Viewer
Split view with evidence image / PDF.
Checks
Duplicate reference warning; amount vs outstanding; date plausibility.
Decision
Verify (updates invoice balance and notifies) or Reject (reason, notifies payer).
Permission
Only when verification is delegated to this role.
Invoice detail
Header
Invoice number, status chip, bill-to, order link.
Body
Lines with HSN / SAC, taxable value, GST rate, CGST + SGST or IGST.
Tabs
Overview, Payments, Adjustments, Documents, Activity
Rules
Issued invoices are not editable; corrections via credit / debit note.
17.5 Workflows handled in this role’s UI
Invoice to payment
Order is Confirmed; invoice created (Draft).
Review lines and tax; Issue.
Payment recorded with proof.
Verifier verifies or rejects.
Invoice becomes Paid when balance = 0; receipt generated.
17.6 Permissions and restrictions
APPROVED RULE (carried from v1.0): Accountant / Billing Clerk is a web-only role. Finance visibility is permission-based and must not exceed authorised scope.
The role can
The role cannot
Create and issue invoices (if authorised)
Record payments and attach proof
Verify payments (if delegated)
View GST and tax summaries; run finance reports
Edit confirmed order quantities
Approve proofs or manage production
See student personal data beyond what billing needs
Use mobile app
17.7 Screen states and QA checks specific to this role
Area
Check / expected behaviour
Tax
Intra-state invoices show CGST + SGST; inter-state show IGST; totals match to the rupee with rounding line where configured.
Issued immutability
Issued invoice cannot be edited; adjustments create linked notes.
Duplicate payments
Duplicate UTR is blocked or warned per setting.
Scope
Accountant cannot see clients outside authorised scope, including in search and reports.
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