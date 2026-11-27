6. Shared forms: field specifications
Field types use standard controls: Text, Number, Dropdown (single), Multi-select, Date, Phone, Email, File, Toggle, Textarea, Typeahead. Validation messages are written to say what is needed, never to blame the user.
DESIGN PROPOSAL: All Indian-specific validations below (PAN, GSTIN, IFSC, PIN, mobile, UDISE+) are standard formats and should be applied as format checks. Where a value cannot be verified automatically, the UI accepts a valid format and marks the document as “Pending verification”.
6.1 F1 Add Vendor / vendor application
Field
Type / control
Req.
Rules, validation and notes
Vendor type
Dropdown
Y
Main Vendor or Sub Vendor. Sub Vendor requires Parent Main Vendor.
Parent Main Vendor
Typeahead
C
Required for Sub Vendor; excluded for Main Vendor.
Legal name
Text
Y
2–120 characters; duplicate warning against existing legal names.
Trade / display name
Text
N
Defaults to legal name.
Vendor code
System / Text
C
Generated on approval or entered if pre-issued; unique; validated (Super Admin). Format per platform setting.
Primary contact name
Text
Y
—
Mobile
Phone
Y
10 digits starting 6–9; OTP verification optional per policy.
Email
Email
Y
Valid format; unique among vendor admin users.
Address, city, state, PIN
Text / Dropdown
Y
PIN 6 digits; state drives GST place-of-supply.
Service area
Multi-select (state / district)
Y
Used for default vendor routing rules.
Capabilities
Multi-select
Y
Data collection, Design / Pre-press, Printing, Delivery.
PAN
Text
Y
10 characters, format AAAAA9999A; uppercase auto.
GSTIN
Text
C
15 characters; state code must match state; mandatory if GST-registered.
Bank account name / number / IFSC
Text
N
IFSC 11 characters (4 letters, 0, 6 alphanumerics); account number 9–18 digits; masked on view.
Documents
File (multiple)
Y
KYC, PAN, GST certificate, agreement; PDF/JPG/PNG; each with type and expiry.
Declaration / terms accepted
Toggle
Y
Required to submit an application.
6.2 F2 Add School / client
Field
Type / control
Req.
Rules, validation and notes
School name
Text
Y
Duplicate detection on name + city + PIN.
School code
System
—
Auto-generated; read-only.
UDISE+ code
Text
N
11 digits when provided.
Board / affiliation
Dropdown
Y
CBSE, ICSE / CISCE, State board, Other (specify).
Type
Dropdown
N
Day, Boarding, Both.
Campus / location name
Text
N
For independent campus records; no parent school selection is offered.
Address, city, state, PIN
Text / Dropdown
Y
PIN 6 digits.
Principal name, mobile, email
Text / Phone / Email
Y
Principal account is invited from these details.
Additional contacts
Repeatable group
N
Name, role, mobile, email, approver flag.
Approximate student strength
Number
N
Used for planning and SLA.
Logo
File
N
PNG/SVG; min. 300 px; used on cards.
GSTIN (billing)
Text
N
15 characters; required for GST invoice to registered school.
Assigned vendor
Typeahead
N
Blank = Pending Assignment; handled by default vendor assignment rules / queue.
Onboarding source
Dropdown
Y
Direct by Super Admin, Vendor-added, Application, Public order.
6.3 F3 Create project (wizard)
Basics — School, project name, academic year (for example 2026-27), project type.
Scope — Products (student cards, teacher cards, staff cards, driver cards, other); class range; whether parent/guardian data is collected.
Data fields — Mandatory and optional student fields; custom fields (label, type, required, visible to parents); photo specification (square 1:1, minimum resolution).
Collection plan — Collection window start/end, mode (Field Executive visit, school self-upload, bulk import), assigned vendor / Sub Vendor, Field Executives.
Design & proof (optional now) — Design may be left as “Not Selected”; selection and rules can be completed later by the Principal or authorised user.
Milestones — Default milestones generated (Data collected, Verified, Proof approved, Order confirmed, Production, Delivered) with dates and owners.
Review & create — Summary; Create saves as Setup, then Active when collection opens.
6.4 F4 Add / edit student
Field
Type / control
Req.
Rules, validation and notes
Student full name
Text
Y
2–80 characters; letters, spaces, dots, apostrophes, hyphens.
Admission number
Text
Y
Unique within the school; read-only after create for Teachers; Principal edit requires reason and is audited.
Class / section
Dropdown / Dropdown
Y
From the academic-year class configuration.
Roll number
Number
N
Unique within class/section when provided.
Date of birth
Date
Y
Not in the future; age range check per class (warning).
Gender
Dropdown
Y
Per platform list; used by design rules.
Blood group
Dropdown
N
A+, A−, B+, B−, AB+, AB−, O+, O−.
Father / mother / guardian name
Text
Y (one)
At least one guardian name required.
Primary mobile
Phone
Y
10 digits starting 6–9.
Alternate mobile
Phone
N
Different from primary.
Email
Email
N
Valid format.
Address
Textarea
Y
Max 200 characters; wraps on the card per design.
Transport
Dropdown
N
Bus / Own / Walk; Bus enables route and stop; used by design rules.
House / custom fields
Per project
C
Defined in project setup.
Photo
Camera / File
Y*
Square 1:1; quality checks; may be captured later by Field Executive.
6.5 F5 Data correction request
Field
Type / control
Req.
Rules, validation and notes
Student
Read-only
Y
Pre-filled from the record.
Field(s) to correct
Multi-select
Y
Only fields the requester may propose; Admission Number correction is a separate controlled request to Principal.
Current value
Read-only
—
Shown beside each field.
Proposed value
Per field type
Y
Same validation as the field.
Reason
Dropdown + Textarea
Y
Spelling, Wrong class, Wrong guardian, Wrong photo, School record change, Other; min. 10 characters.
Evidence
File
C
Required for DOB, name or class changes by policy.
Route to
System
—
Auto-routed: Teacher / Principal / Super Admin per workflow.
6.6 F6 Add staff / user
Field
Type / control
Req.
Rules, validation and notes
Full name
Text
Y
—
Role
Dropdown
Y
List limited to roles the creator may create (for example Principal can create Teacher, Field Executive, Designer, Production Manager, Operator, Accountant, custom school staff roles).
Surface
Read-only
—
Derived from role (Field = mobile only; Designer = web only; Accountant = web only; PM/Operator = portal/tablet).
Mobile / email
Phone / Email
Y
At least one login identifier required; invitation sent on save.
Scope assignment
Multi-select
Y
Classes (Teacher), projects / schools (Field, Designer), vendor (PM), etc.
Permission template
Dropdown
Y
Role template; custom toggles within limits set by creator’s own permissions.
Status
Toggle
—
Active / Inactive; deactivation requires task reassignment check.
6.7 F7 Design assignment rule builder
Field / zone
Type / control
Req.
Rules, validation and notes
Project
Read-only
—
Rules are project-scoped.
Design
Catalog picker
Y
Thumbnail with front/back preview.
Rule name
Text
Y
Unique within project.
Criteria — class / section
Multi-select
N
Any combination.
Criteria — gender
Multi-select
N
—
Criteria — transport
Multi-select
N
Bus / Own / Walk.
Criteria — custom field
Field + operator + value
N
Operators: equals, not equals, in list. Only approved custom fields are offered.
Match order
Drag handle
Y
First matching rule applies; order shown by number.
Default design
Catalog picker
N
Used for students that match no rule.
Live match count
Read-only
—
Shows students matched by this rule and total unmatched.
Conflict panel
Read-only
—
Lists students matching more than one rule and which rule wins.
Preview
Toggle
—
Sample data or actual students.
6.8 F8 Create print order
Field
Type / control
Req.
Rules, validation and notes
Project
Typeahead
Y
Proof must be Approved and Locked before submission.
Products
Multi-select
Y
Limited to project scope.
Quantity per product and class / group
Number grid
Y
Defaults from verified student counts; override requires reason; cannot exceed eligible records by more than a configured tolerance.
Delivery location(s)
Address picker
Y
School address default; multiple allowed for partial delivery.
Required-by date
Date
N
Cannot be earlier than the minimum lead time.
Special instructions
Textarea
N
Visible to production.
Pricing summary
Read-only
—
Visible only to permitted roles.
Confirmation checkbox
Toggle
Y
“I understand product, quantity and billing are locked after confirmation.”
6.9 F9 Reprint / correction request
Field
Type / control
Req.
Rules, validation and notes
Order and job
Read-only
Y
Pre-filled.
Affected students / cards
Multi-select / import list
Y
Quantity auto-counted.
Reason category
Dropdown
Y
Print defect, Colour/quality, Damaged in handling, Lost / missing, School-approved data correction, Other.
Description
Textarea
Y
Min. 10 characters.
Evidence
File (photos)
C
Required for Print defect and Damaged in handling.
Requested by
System
—
PM may initiate and track; Principal and vendor roles may also raise.
Approver
System
—
Vendor / Admin approves.
Cost responsibility
Dropdown
N
Decided by approver; options per commercial policy (to confirm).
6.10 F10 Dispatch record
Field
Type / control
Req.
Rules, validation and notes
Order / job
Read-only
Y
—
Batch number
System
Y
Auto-incrementing per order.
Quantity dispatched
Number
Y
Cannot exceed produced and QC-passed minus already dispatched.
Dispatch type
Auto
—
Partial or Full computed from totals.
Carrier / vehicle
Text / Dropdown
N
Courier name, or vehicle and hand-over person.
Tracking number
Text
N
If integrated, link opens tracking.
Dispatch date
Date
Y
Not in the future.
Packing details
Number + text
N
Boxes, class-wise packing list.
Dispatch challan
File
N
Generated or uploaded.
6.11 F11 Delivery confirmation
Field
Type / control
Req.
Rules, validation and notes
Dispatch batch
Dropdown
Y
Only batches shown as Dispatched.
Received quantity
Number
Y
Compared with dispatched; mismatch opens discrepancy section.
Received by (name, role)
Text
Y
Defaults to signed-in school user.
Received date
Date
Y
—
Discrepancy
Toggle + details
C
Required if received ≠ dispatched or damage; photo evidence.
Acknowledgement
Toggle / signature
N
Optional signature capture on tablet.
6.12 F12 Invoice
Field
Type / control
Req.
Rules, validation and notes
Bill-to
Typeahead
Y
School, vendor or public customer.
Linked order / project
Typeahead
Y
Amounts default from the locked order.
Invoice number
System
—
Per invoice numbering configuration.
Invoice date / due date
Date
Y
Due ≥ invoice date.
Place of supply
Dropdown
Y
Drives CGST+SGST vs IGST.
Line items
Repeatable
Y
Description, HSN/SAC, quantity, rate, discount, taxable value, GST rate.
Tax lines
Read-only
—
CGST, SGST or IGST auto-calculated; rounding line if configured.
Total and amount in words
Read-only
—
Computed.
Notes / terms
Textarea
N
Printed on invoice.
Status
System
—
Draft → Issued → Overdue / Paid; adjustments via credit / debit notes.
6.13 F13 Payment entry and verification
Field
Type / control
Req.
Rules, validation and notes
Invoice / order
Typeahead
Y
—
Payer
Read-only / Text
Y
—
Amount
Number
Y
> 0; partial allowed; cannot exceed outstanding unless advance.
Method
Dropdown
Y
UPI, NEFT, IMPS, RTGS, Cheque, Cash, Online gateway.
Reference / UTR
Text
C
Required except cash; duplicate reference blocked.
Payment date
Date
Y
Not in the future.
Proof
File
C
Required for offline methods.
Verification
Decision
—
Verify / Reject with reason (permission or delegation required).
6.14 F14 Create support ticket
Field
Type / control
Req.
Rules, validation and notes
Category
Dropdown
Y
Configured list (data, photo, proof, order, production, delivery, billing, account, other).
Subject
Text
Y
5–120 characters.
Description
Textarea
Y
Min. 20 characters.
Priority
Dropdown
Y
Low, Normal, High, Urgent; Urgent may need justification.
Affected school / project / order
Typeahead
N
Limited to the requester’s scope; auto-filled when raised from a record.
Attachments
File (multiple)
N
Screenshots, documents.
Contact / visibility
Dropdown
Y
Who receives replies: requester, requester + principal, etc.
6.15 F15 Driver profile and assignment
Field
Type / control
Req.
Rules, validation and notes
Name
Text
Y
—
Mobile
Phone
Y
Login identifier; 10 digits.
Driving licence number and expiry
Text / Date
N
Expiry alert 30 days before.
Photo
File
N
Square 1:1.
Vehicle number / type
Text / Dropdown
N
If transport module configured.
Route / stops
Typeahead
N
Used by tracking and parent view.
Emergency contact
Text / Phone
N
Visible per authorisation.
Tracking permission
Toggle
—
Location sharing allowed by policy.