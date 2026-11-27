32. Action catalogue: every button, its guard and its outcome
The catalogue lists the actions that change data or state. Read actions (open, filter, sort, export view) follow the list and detail patterns of chapter 4. Message texts quoted here are the default copy; chapter 33 has the full catalogue.
32.1 Student and photo actions
Action (ID · label · screen)
Who · enabled when · disabled tooltip
Dialog and inputs
Success / blocking messages
Audit event · notification
A-01 · Edit student · Student record
Principal, Teacher* (authorised fields), Field Executive* · record not Verified & Locked · tooltip “Locked after verification. Request a correction instead.”
Form F4 (field permissions apply)
“Student saved.” / “Admission number already exists in this school.”
STUDENT_EDITED · none (Principal if edited by others)
A-02 · Capture or replace photo · Photos tab
Principal, Teacher*, Field Executive, Parent*, Student* · not locked · tooltip “Photo cannot be changed after lock.”
Square capture or crop; quality result
“Photo saved. Processing started.” / “Photo is too blurry. Please retake.”
PHOTO_ADDED · AI queue entry
A-03 · Submit for verification · Record or bulk
Editor · mandatory fields and photo present · tooltip lists missing items
Confirm
“Submitted for verification.” / “3 students are missing a photo.”
STUDENT_SUBMITTED · Teacher / Principal
A-04 · Verify · Verification workspace
Teacher (assigned class), Principal · status Pending Verification
Confirm
“Verified.”
STUDENT_VERIFIED · none
A-05 · Verify & Lock · Workspace or class
Teacher (assigned class), Principal · no blockers · tooltip “Resolve missing data first.”
Confirm; checkbox “I understand ordinary editing ends after lock.”
“[n] students verified and locked.” / “[n] skipped: missing photo.”
STUDENT_VERIFIED_LOCKED · Principal when class complete
A-06 · Return for correction · Workspace
Teacher, Principal · Pending Verification
Reason dropdown + note (min 10 characters)
“Returned for correction.”
STUDENT_RETURNED · owner
A-07 · Request correction · Student record
Principal, Teacher, Parent*, Student*, Field Executive via follow-up
Form F5
“Correction request sent.” / “Evidence is required for this change.”
CORRECTION_REQUESTED · approver
A-08 · Approve correction · Correction detail
Principal, Teacher*, Super Admin · request In Review
Decision dialog; optional note
“Correction approved and applied.” / “Record is in a confirmed order. Reprint request needed.”
CORRECTION_APPROVED · requester; new proof version if needed
A-09 · Reject correction · Correction detail
Same as A-08
Reason (mandatory)
“Correction rejected.”
CORRECTION_REJECTED · requester
A-10 · Soft-delete student · Record or bulk
Principal, vendor roles* · record not in a confirmed order without exception · tooltip “Student is in a confirmed order.”
Reason-required; shows what is removed and retained
“Student removed from active list. Photo removed.”
STUDENT_SOFT_DELETED · none
A-11 · Restore student · Soft-deleted list
Role that deleted, or higher scope
Reason
“Student restored. Recapture photo if required.”
STUDENT_RESTORED · none
A-12 · Request permanent deletion · Record
Principal*, vendor roles* · record soft-deleted
Reason
“Request sent to Super Admin.”
DELETION_REQUESTED · Super Admin
A-13 · Permanently delete · Deletion approvals
Super Admin only
Type-to-confirm admission number
“Student permanently deleted.” / “Cannot delete: student is in a confirmed order.”
STUDENT_PERMANENTLY_DELETED · requester
A-14 · Accept processed photo · Compare view
Super Admin, owner roles* · status Needs Review
Confirm
“Processed photo accepted.”
PHOTO_AI_ACCEPTED · owner
A-15 · Use original · Compare view
Same as A-14
Reason
“Original photo is now active.”
PHOTO_ORIGINAL_USED · owner
A-16 · Retry processing · AI queue
Super Admin* · status Failed
Confirm
“Queued for another attempt.”
PHOTO_RETRY · none
A-17 · Request recapture · AI queue or record
Super Admin, vendor roles, Principal
Reason, recipient
“Recapture requested.”
PHOTO_RECAPTURE_REQUESTED · recipient
A-18 · Bulk import · Import wizard
Principal*, Super Admin, vendor roles*
Wizard of section 4.5
“[n] imported, [m] skipped.” / “[x] rows have errors. Download the error file.”
STUDENT_IMPORT · requester
A-19 · Promote to next year · Promotion wizard
Principal
Class mapping, preview, confirm
“[n] promoted, [m] became Alumni.”
ACADEMIC_ROLLOVER · none
32.2 Design and proof actions
Action (ID · label · screen)
Who · enabled when · disabled tooltip
Dialog and inputs
Success / blocking messages
Audit event · notification
A-20 · Select design · Design catalog
Principal, authorised vendor roles · proof not Locked
Confirm
“Design selected. Define assignment rules next.”
DESIGN_SELECTED · Designer
A-21 · Save assignment rules · Rule builder
Same as A-20
Form F7
“Rules saved. [n] students unmatched.” / “[n] students match more than one rule.”
RULES_SAVED · none
A-22 · Generate proofs · Artwork workspace
Designer · validation has no blocking checks · tooltip “Fix [n] blocking checks.”
Confirm; background job
“Proof v[x] generated.”
PROOF_GENERATED · none
A-23 · Submit proof for review · Workspace
Designer
Change summary
“Submitted for review.”
PROOF_SUBMITTED · Principal, delegates
A-24 · Approve proof · Proof review
Principal or delegate · no unresolved critical checks · unmatched = 0 · tooltip “[n] students need attention.”
Approval dialog (version, count, comment optional)
“Proof v[x] approved and locked.”
PROOF_APPROVED · Designer, vendor, Principal
A-25 · Request proof correction · Proof review
Principal, delegate, Teacher* (flag only)
Flagged students, comment
“Correction requested.”
PROOF_CORRECTION_REQUESTED · Designer
A-26 · Reopen proof · Project
Super Admin, Principal per policy
Reason; warns previous approval becomes Superseded
“Proof reopened as v[x+1].”
PROOF_REOPENED · Designer, vendor
A-27 · Delegate approval · Settings
Principal
Delegate form
“[name] can approve proofs until [date].”
DELEGATION_CREATED · delegate
A-28 · Build export package · Production-ready files
Designer · proof Locked · checklist complete
Options and checklist
“Package ready for Production Manager.”
PACKAGE_HANDED_OFF · PM
32.3 Order, production and delivery actions
Action (ID · label · screen)
Who · enabled when · disabled tooltip
Dialog and inputs
Success / blocking messages
Audit event · notification
A-29 · Create print order · Orders
Principal, vendor roles* · proof Locked · tooltip “Proof must be approved and locked.”
Form F8
“Order draft saved.”
ORDER_CREATED · none
A-30 · Submit for confirmation · Order
Creator
Confirm
“Sent for confirmation.”
ORDER_SUBMITTED · confirmer
A-31 · Confirm order · Order
Authorised confirmer
Lock dialog (product, quantity, billing locked)
“Order confirmed. Production will start after files are ready.”
ORDER_CONFIRMED · vendor, Accountant, school
A-32 · Hold order · Order
Super Admin, Main Vendor*
Reason
“Order on hold.”
ORDER_HELD · school, vendor
A-33 · Cancel order · Order
Super Admin, Main Vendor* · printing not started · tooltip “Printing has started.”
Reason; type-to-confirm order ID
“Order cancelled.”
ORDER_CANCELLED · school, vendor, Accountant
A-34 · Set priority · Production
Main Vendor (vendor-level) · PM cannot see control
High / Normal / Low, rank, reason
“Priority updated.”
PRIORITY_CHANGED · PM
A-35 · Start printing · Job
Production Manager only · all preconditions green · tooltip lists failing precondition
Hold-to-confirm
“Printing started.” / “Cannot start: files not handed off.”
PRINT_STARTED · vendor; milestone to school
A-36 · Assign operator · Job
Production Manager
Machine, operator, target, instructions
“Task assigned to [name].”
TASK_ASSIGNED · operator
A-37 · Pause / resume · Job
Production Manager
Reason
“Job paused.” / “Job resumed.”
PRINT_PAUSED / PRINT_RESUMED · vendor
A-38 · Pass / fail QC · Job
Production Manager
Checklist, defects, photos
“QC passed.” / “QC failed. Create a reprint request.”
QC_PASSED / QC_FAILED · vendor
A-39 · Create reprint request · Job or order
Production Manager, Principal, vendor roles
Form F9
“Reprint request sent for approval.”
REPRINT_REQUESTED · vendor / Admin
A-40 · Approve / reject reprint · Request
Vendor, Super Admin
Cost responsibility, note; reason on reject
“Reprint approved. Job added to the queue.”
REPRINT_APPROVED / REPRINT_REJECTED · PM, requester
A-41 · Create dispatch · Dispatch
Production Manager · QC-passed quantity available · tooltip “No quantity ready.”
Form F10
“Dispatch [id] created.” / “Quantity exceeds what is ready.”
DISPATCH_CREATED · school milestone
A-42 · Confirm delivery · Delivery
Principal, school authorised user
Form F11
“Delivery confirmed.” / “Received quantity differs. Describe the discrepancy.”
DELIVERY_CONFIRMED · vendor
A-43 · Report delivery discrepancy · Delivery
Principal, authorised school user
Quantity, photos, note
“Discrepancy reported. A ticket was created.”
DELIVERY_DISCREPANCY · vendor, Super Admin
32.4 Vendor, school, user and finance actions
Action (ID · label · screen)
Who · enabled when · disabled tooltip
Dialog and inputs
Success / blocking messages
Audit event · notification
A-44 · Approve vendor · Application review
Super Admin · documents verified, no duplicate PAN / GSTIN
Vendor code, optional assignment
“Vendor approved. Code [code] issued.” / “PAN already registered to [vendor].”
VENDOR_APPROVED · applicant
A-45 · Revoke vendor code · Vendor
Super Admin, Primary Owner
Type-to-confirm; impact list
“Code revoked.”
VENDOR_CODE_REVOKED · vendor
A-46 · Suspend vendor · Vendor
Super Admin, Primary Owner
Reason; open work list
“Vendor suspended.”
VENDOR_SUSPENDED · vendor, affected schools
A-47 · Assign / reassign vendor · School
Super Admin
Assign dialog with impact
“School assigned to [vendor].”
SCHOOL_VENDOR_ASSIGNED · vendor
A-48 · Assign Sub Vendor scope · Sub Vendor
Main Vendor
Two-pane picker
“Scope updated.”
SUBVENDOR_SCOPE_CHANGED · Sub Vendor
A-49 · Assign Field Executive · Task
Main Vendor, Sub Vendor
Executive, tasks, due date
“Assigned to [name].”
FIELD_TASK_ASSIGNED · executive
A-50 · Add staff / user · Staff
Principal, vendors, Super Admin (within limits)
Form F6
“Invitation sent to [name].” / “Mobile or email already in use.”
USER_CREATED · invitee
A-51 · Deactivate user · Staff
Creator or higher scope
Reason; open tasks reassigned
“User deactivated.”
USER_DEACTIVATED · none
A-52 · Appoint Super Admin · Owner
Primary Owner
Form plus re-authentication
“Invitation sent.”
SUPERADMIN_APPOINTED · invitee
A-53 · Change permissions · Owner / vendor / Principal
Role holders within their own permissions
Diff, reason, re-authenticate (Owner)
“Permissions updated.” / “You cannot grant a permission you do not hold.”
PERMISSION_CHANGED · user
A-54 · Issue invoice · Invoices
Accountant (authorised)
Form F12
“Invoice [no] issued.”
INVOICE_ISSUED · payer
A-55 · Record / verify / reject payment · Payments
Accountant; Super Admin
Form F13; decision with reason on reject
“Payment verified. Balance ₹[x].” / “This reference is already recorded.”
PAYMENT_RECORDED / VERIFIED / REJECTED · payer
A-56 · Assign Main Vendor (public order) · E-commerce
Super Admin
Main Vendor picker
“Order assigned.”
ORDER_ASSIGNED_MAIN_VENDOR · Main Vendor, customer milestone
A-57 · Route to Sub Vendor · E-commerce
Main Vendor
Authorised Sub Vendor picker
“Order routed to [name].”
ORDER_ROUTED_SUBVENDOR · Sub Vendor
32.5 Ticket and shared actions
Action (ID · label · screen)
Who · enabled when · disabled tooltip
Dialog and inputs
Success / blocking messages
Audit event · notification
A-58 · Create ticket · Anywhere
All roles with support access
Form F14
“Ticket [id] created.”
TICKET_CREATED · owner team
A-59 · Reply / internal note · Ticket
Staff, requester (reply only)
Composer
“Reply sent.” / “Internal note added.”
TICKET_REPLIED · requester or owner
A-60 · Escalate · Ticket
Owner, lead, system
Reason, target
“Ticket escalated.”
TICKET_ESCALATED · lead
A-61 · Resolve / reopen · Ticket
Owner; requester can reopen within window
Resolution summary / reason
“Ticket resolved.” / “Reopen window has ended. Create a new ticket.”
TICKET_RESOLVED / TICKET_REOPENED · requester
A-62 · Export · Any list
Roles with export permission
Format, scope, columns
“Export started. We’ll notify you.” / “You do not have permission to export.”
EXPORT_[ENTITY] · requester
A-63 · Add note / message · Any record
Staff roles
Composer with mode toggle
“Note saved.”
NOTE_ADDED · none