33. Message and microcopy catalogue
Messages tell the person what happened and what to do next, never blame, and never leak out-of-scope data. Square brackets are variables. Where translation is needed these are the source strings.
33.1 Validation messages
Field / rule
Message
Required field
“[Field] is required.”
Name format
“Use letters, spaces and . ’ - only (2–80 characters).”
Mobile
“Enter a 10-digit mobile number starting with 6, 7, 8 or 9.”
Email
“Enter a valid email address, for example name@example.com.”
PIN code
“Enter a 6-digit PIN code.”
PAN
“Enter PAN as 5 letters, 4 digits, 1 letter (for example ABCDE1234F).”
GSTIN
“Enter a 15-character GSTIN. The first two digits must match the state.”
IFSC
“Enter an 11-character IFSC (4 letters, 0, then 6 letters or digits).”
UDISE+
“UDISE+ code must be 11 digits.”
Date in future
“Date cannot be in the future.”
Due before invoice date
“Due date must be on or after the invoice date.”
Duplicate admission number
“Admission number [no] already exists in this school.”
Duplicate reference
“This payment reference has already been recorded.”
Quantity too high
“Quantity cannot exceed [n] available.”
Reason too short
“Please give a reason of at least 10 characters.”
File type / size
“Upload a [types] file up to [size] MB.”
Photo not square
“Photos must be square. Adjust the crop to continue.”
Photo quality
“The photo is [too dark / too blurry / not centred]. Please retake.”
33.2 Success messages
Event
Message
Saved
“[Item] saved.”
Submitted
“[Item] submitted for [next step].”
Approved
“[Item] approved.”
Assigned
“Assigned to [name].”
Invitation
“Invitation sent to [name].”
Export
“Export started. We’ll notify you when it’s ready.”
Bulk result
“[n] done, [m] skipped, [k] failed. Download the report.”
Sync
“All changes are synced.”
33.3 Blocked-action and permission messages
Situation
Message (disabled tooltip or inline error)
Record locked
“Locked after verification. Request a correction instead.”
Order locked
“Product, quantity and billing are locked because the order is confirmed.”
Proof not approved
“Proof must be approved and locked before you can create an order.”
Start print preconditions
“Cannot start printing: [precondition].”
Priority not editable
“Priority is set by the vendor.”
Out of scope
“You don’t have access to this record.”
School not assigned
“This school is not assigned to you.”
Surface not allowed
“This role uses the EdumID mobile app. Please sign in there.” / “This role uses the web portal.”
Permission missing
“You don’t have permission to [action]. Ask [role] for access.”
Stale record
“This record was updated by [name]. Refresh to see the latest version.”
Delegation expired
“Your approval delegation ended on [date].”
Confirmed order in deletion
“Cannot delete: student is in a confirmed order.”
Cancel after print
“Printing has started. Ask a Super Admin for an exception.”
33.4 Empty states
Screen
Message and next action
Student directory (new school)
“No students yet. Import a roster or add a student.”
Projects
“No projects yet. Create a project.” (or “Your vendor will create one.”)
Verification queue
“Nothing to verify. New submissions will appear here.”
Proof review (no design)
“Select a design to start the proof.”
Orders
“No orders yet. Orders can be created after proof approval.”
AI queue
“All photos processed.”
Tickets
“No tickets. Create a ticket if you need help.”
Notifications
“You’re all caught up.”
Search no results
“No results for ‘[text]’. Clear filters or try another term.”
Sub Vendor schools
“No schools assigned yet. Your Main Vendor will assign schools to you.”
Field Home (no tasks)
“No tasks assigned. Pull down to refresh.”
33.5 Offline and error states
Situation
Message
Offline banner
“You are offline. Changes are saved on this device and will sync automatically.”
Pending sync
“[n] items waiting to sync.”
Sync failed
“[n] items couldn’t sync. Tap to retry.”
Record locked on sync
“Cannot apply: this student is already locked. The photo was kept for review.”
Server error
“Something went wrong on our side. Try again. Reference: [id].”
Camera denied
“Camera access is off. Open settings to allow it.”
Storage low
“Your device is almost full. Free some space to keep capturing.”
Session ended
“Your session ended. Sign in again to continue; your changes are saved.”