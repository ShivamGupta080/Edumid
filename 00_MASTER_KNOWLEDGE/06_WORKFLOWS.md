# EDUMID — OPERATIONAL WORKFLOWS

> Populated from the approved workflows with failure paths.
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (Final Developer Handoff PRS, 3 Nov 2026). Do not modify — this file is populated mechanically from the PRS and is subject to the same change control as the PRS.
> Populated by Phase 0.1 Correction Pass · 21 Nov 2026 · Reference: PRS §19, §5.2

---

# 1. Workflows with failure paths (PRS §19 — authoritative)

## 19. Workflows with failure paths

Each workflow lists the happy path, then the failure and edge cases developers must handle. Rule IDs refer to section 18.

### 19.1 Vendor applicant sign-up and approval
- The applicant enters name, email, mobile, password, company name and an optional vendor code.
- The system validates formats, checks email and mobile are unused, and checks any vendor code (exists, active, allowed to have Sub Vendors).
- The system creates the user and vendor as Pending and sends an email verification link and a mobile OTP.
- The applicant completes both verifications; the account stays pending.
- The linked Main Vendor (or the Default Vendor's queue) reviews it; Super Admin can override and assigns the final role and parent (C2, C41).
- On approval the system generates the next mID vendor code, activates the account and sends credentials by email and SMS. On rejection the applicant receives the reason.

Failure paths: unknown or inactive code blocks with a clear error (BR-025); expired, wrong or over-limit OTP locks attempts for a period and offers a restart; unverified email keeps the application out of the ready queue; a Default Vendor change does not move existing applicants (C52); a pending applicant who logs in sees only the status page.

### 19.2 School Admin sign-up

The school enters name, email, mobile, password, school name and a school code; the system normalises and checks the code, runs the same verification, and creates a Client under the Default Vendor as Pending. After approval the Principal logs in with the school code. Failure paths: duplicate school code returns an error without suggestions; the school cannot choose or change its vendor; a later Principal change follows the audited handover.

### 19.3 Vendor adds a client

The vendor enters school or company name, contact person, mobile, email, address, state, district, city, PIN, GSTIN, delivery mode and client type. The system generates a unique school code unless the vendor's own passes uniqueness, creates the client owned by that vendor, self-approves it and creates the Principal login. Credentials go to the client by email and SMS; the vendor never sees the password. Failure paths: duplicate code, invalid GSTIN format, email or mobile already used by another client user (link only after Super Admin review), a Main Vendor trying to create a client under a Sub Vendor.

### 19.4 Student data import
- From Dashboard, Upload Data, the user picks vendor, client and project; inside a project they start at Project Data.
- The system hashes the file and warns if it was already imported to this project, detects columns and types, and shows a preview.
- The user maps columns by dropdown (saved mapping profiles can be reused).
- The system validates every row: required fields, formats, duplicates inside the file and against existing students.
- The user chooses update, skip or mark conflict for duplicates and confirms.
- The system creates or updates students in a batch and records accepted and rejected counts with a downloadable error file.

Failure paths: 50,000+ rows run in chunks as a background job with progress; a mid-file failure marks the batch partial and an identical idempotency key re-run creates no duplicates; wrong header row can be chosen before mapping; an unmapped required field blocks confirmation; importing into a project already locked for production is blocked.

### 19.5 Bulk photo matching and AI processing

The user uploads a ZIP or folder; files match by Admission Number then Roll Number within the class; results show Matched, Unmatched and Duplicate; the user fixes unmatched items and applies matched photos; AI jobs for face detection, crop to 1:1 and background removal run through the queue; each photo shows queued, processing, success, failed or needs review; the user approves, rejects or reprocesses and the decision is saved; approved results replace the active photo while the original stays recoverable. Failure paths: one photo matching two students is applied to neither; a corrupt image fails alone with a reason; no face or multiple faces go to needs review; low resolution raises a warning.

### 19.6 Teacher camera capture

The Teacher opens an assigned student, taps Capture, frames the photo in the 1:1 locked cropper, confirms, and the app checks resolution and size locally, then uploads with an idempotency key (offline captures wait in an encrypted local queue as Pending upload). When back online it syncs once, the server attaches the photo and triggers the AI pipeline. Failure paths: a student outside the Teacher's classes is rejected; a student already in printing blocks the upload and suggests a reprint request; repeat uploads return the existing result.

### 19.7 Design, proof and approval

The vendor or designer selects or builds a template, binds variable fields to data columns, sets bleed and DPI, assigns it to groups and generates the sample proof (version 1). The Principal or delegate approves or requests changes. Failure paths: a template changed after approval creates a new version and returns the project to proof; approving an older version is refused with a note that a newer one exists; proof generation failures list the failing records; where approval is not required the vendor uses Bypass with justification.

### 19.8 Quote to confirmed Print Order

The vendor sends the quote; the school representative accepts (pricing locks); the vendor generates, verifies and confirms the Print Order; payment eligibility is checked; the Production Manager receives it. Failure paths: an expired quote cannot be accepted; a quantity different from the quote forces a revised quote; reaching the wallet credit limit blocks the order; a second open order for the same students warns but does not block, since several orders per project are allowed.

### 19.9 Production and QC

The Production Manager verifies and queues, starts printing, records QC and the finishing stages, and marks Ready for Dispatch. Failure paths: a design or data issue found in QC sets a hold flag and notifies the vendor (the Production Manager cannot change approved data); repeated failures increment an attempt count; an operator updating a stage not assigned to them is blocked.

### 19.10 Correction and reprint

Corrections follow student or parent, Class Teacher endorsement, Principal sign-off. Reprints follow the chain in 14.9. Failure paths: a student outside assigned classes is rejected; a reprint for a card not yet printed suggests correcting the record; a defect reprint after delivery is free under policy (C38); the same card requested twice is flagged.

### 19.11 Dispatch and delivery

The Production Manager records dispatch with courier, tracking, package count and quantity; delivery is confirmed by courier API, vendor proof or Production Manager direct-delivery evidence; the Principal acknowledges receipt and Teachers confirm distribution (C26). Failure paths: partial delivery stays open until the full quantity is delivered; a failed attempt records the reason and allows another; a courier API outage allows manual update; marking Delivered before Dispatched is refused.

### 19.12 Public order to internal project

A customer designs a card, enters data or uploads a file, picks options and pays through Razorpay or checks out as a guest. After the verified webhook, the system creates a public_orders record with an idempotency key, routes it to the Default Main Vendor retail subsidiary (C67), creates the customer as a client, the project with design JSON and data, and the Print Order linked to the payment. The vendor sees a production-ready project with no re-entry; the customer gets email and SMS confirmation and tracking. Failure paths: a webhook that arrives twice is handled once; a webhook before the browser redirect is handled normally; payment failure lets the customer retry; invalid design JSON holds the order with an alert and customer contact; if the retail subsidiary is misconfigured or inactive, the order goes to a Super Admin exception queue.

### 19.13 Payment webhook handling

Razorpay posts an event; the system verifies the signature and stores the raw event reference; looks up the event ID and returns success without action if it was processed; checks order, amount and currency (mismatch is flagged for review and the order is not marked paid); on success records the payment, updates the invoice and wallet ledger and sends the notification. Out-of-order events, such as a refund before capture, are queued and applied in the correct order.


# 2. State machines (PRS §5.2 — keep them separate)

### 5.2 State machines (keep them separate)

| Entity | States |
| --- | --- |
| Project | Draft → Data Collection → Design → Proof Sent → Proof Rework (on rejection) → Proof Approved → Ready for Print Order |
| Quote | Draft → Sent → Viewed → Accepted, Rejected or Expired → Revised → Converted |
| Print Order | Draft → Awaiting Confirmation → Confirmed → In Production → Partially Dispatched or Dispatched → Delivered → Closed; exceptions Cancelled, On Hold |
| Production job | Queued for Print → Printing → QC → Lamination → Cutting → Assembly → Packing → Ready for Dispatch → Dispatched → Delivered, with Rework, Reprint, Scrap or Hold from QC; stages a product does not need are skipped |
| Student record | Incomplete → Ready to Verify → Verified and Locked → in proof and print stages → Delivered; Inactive (soft deleted) removes the photo |
| Payment | Initiated → Pending → Successful, Failed or Cancelled |


---

## Verification
This file is a mechanical population from the authoritative PRS. No requirement was invented and no approved decision was modified. Any change must go through PRS change control (§26).
