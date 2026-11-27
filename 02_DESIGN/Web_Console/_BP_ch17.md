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
Every tile shows a count (or percentage), a trend/secondary line where useful, and opens the filtered list named in the last column. The destination list shows a removable filter chip so the person can see why the list is filtered.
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