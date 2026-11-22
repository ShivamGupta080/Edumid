# EdumID — Parent Section: Requirements (Mobile App)

> Design-phase requirements for the **Parent** role of the EdumID mobile app.
> Scope: student-data collection, ID-card proof verification, correction and related communication workflow.
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (C75 release scope, C28 student-data visibility, PRS §15).
> Note: this is a **requirements draft** for the Parent section. Live Bus Tracking is Phase 2 (deferred) per C75 — see Section 8.

---

The Parent section should be designed strictly for the EdumID student-data collection, ID-card proof verification, correction and related communication workflow. It should not include general school ERP features such as fees, attendance, homework, timetable or academic reports unless separately approved in the SOW.

## 1. Parent/Guardian Fields in Student Record

These fields should be collected as part of the student's EdumID record.

### A. Father / Guardian 1

| Field | UI Type | Required |
| --- | --- | --- |
| Father's Full Name | Text | Configurable |
| Father's Mobile Number | Phone | Configurable |
| Father's WhatsApp Number | Phone | Optional |
| Father's Email | Email | Optional |
| Father's Occupation | Text | Optional |
| Father's Photo | Camera / Upload | Optional |

### B. Mother / Guardian 2

| Field | UI Type | Required |
| --- | --- | --- |
| Mother's Full Name | Text | Configurable |
| Mother's Mobile Number | Phone | Configurable |
| Mother's WhatsApp Number | Phone | Optional |
| Mother's Email | Email | Optional |
| Mother's Occupation | Text | Optional |
| Mother's Photo | Camera / Upload | Optional |

### C. Other Guardian (If Applicable)

| Field | UI Type | Required |
| --- | --- | --- |
| Guardian Name | Text | Optional |
| Relationship with Student | Dropdown | Optional |
| Mobile Number | Phone | Optional |
| WhatsApp Number | Phone | Optional |
| Email | Email | Optional |
| Guardian Address | Text | Optional |
| Is Emergency Contact | Toggle | Optional |

## 2. Parent Mobile App — Screens

If Parent is an actual user role in the EdumID mobile app, the following screens are relevant to the ID-card workflow.

### Screen 1 — Parent Dashboard

- Student photo
- Student name
- Admission number
- Class / Section
- School name
- ID-card project status
- Notifications

### Screen 2 — Student ID Card

- ID-card preview
- Photo
- Student information
- Card design
- QR code (if configured)
- Card status

### Screen 3 — Data / Proof Verification

- Student details
- Parent/guardian details
- Photo preview
- Proof preview
- Request correction
- Confirm information (if enabled)

### Screen 4 — Notifications

- Proof ready for review
- Correction request updates
- ID-card status
- Dispatch/delivery updates where authorized

## 3. Parent Dashboard — Detailed UI Fields

| Field | Description |
| --- | --- |
| Parent Name | Logged-in parent/guardian |
| Parent Profile Photo | Optional |
| Student Photo | Square student photo |
| Student Name | Student's full name |
| Admission Number | School admission identifier |
| Class | Class assigned for the ID-card project |
| Section | Section |
| School Name | School identity |
| Academic Session | Session for the ID-card project |
| Photo Status | Pending / Captured / Rejected / Approved |
| Student Data Status | Incomplete / Complete |
| Proof Status | Pending / Approved / Correction Requested |
| ID Card Status | Project-defined status |
| Last Updated | Latest record update |

## 4. Parent — Student Information Review

Parent should be able to review only the student information made available for review under the EdumID project.

| Field | Parent UI |
| --- | --- |
| Student Name | View |
| Admission Number | View |
| Class | View |
| Section | View |
| Roll Number | View if available |
| Date of Birth | View if included in project |
| Gender | View if included |
| Blood Group | View if included |
| Student Photo | View |
| Father Name | View |
| Mother Name | View |
| Guardian Details | View if applicable |
| Address | View if included in project |

Parent actions: Review details, report incorrect information and submit a correction request. Direct editing should be enabled only if explicitly permitted by the approved project scope.

## 5. ID Card Proof Approval / Review

| Field | Description |
| --- | --- |
| Student Photo | Final proof photo |
| Student Name | Printed name |
| Admission Number | Printed identifier |
| Class / Section | Printed class details |
| School Name | Printed school name |
| Card Front Preview | Final front design |
| Card Back Preview | Final back design, if applicable |
| Proof Version | Version number |
| Proof Status | Pending / Approved / Rejected / Correction Requested |
| Parent Remarks | Optional correction comments |
| Approval Date | When parent confirmation is recorded |

Buttons

- View ID Card Proof
- Approve Details (if parent approval is part of the approved workflow)
- Request Correction
- Submit Remarks
- View Previous Proof (if permitted)

Approval control: Parent approval must not automatically replace the school's final approval authority if the SOW/PRS designates Principal or a delegated school user as the final proof approver.

## 6. Parent Correction Request Screen

| Field | Type |
| --- | --- |
| Student Name | Read-only |
| Admission Number | Read-only |
| Correction Category | Dropdown |
| Incorrect Information | Text |
| Correct Information | Text |
| Correction Description | Text |
| Supporting Document | Upload (optional) |
| Request Date | System-generated |
| Request Status | System-generated |

Correction Categories

- Student Name
- Admission Number
- Class / Section
- Date of Birth
- Gender
- Blood Group
- Parent/Guardian Name
- Mobile Number
- Address
- Student Photograph
- Other

## 7. Parent Notifications

| Notification | Purpose |
| --- | --- |
| Student Data Verification | Notify parent to review information |
| Photo Captured | Notify when photograph is available |
| Photo Rejected | Notify if photograph requires recapture, if parent-facing |
| ID Card Proof Ready | Notify when proof is available |
| Proof Correction | Notify about correction request outcome |
| Proof Approved | Approval status notification |
| Card In Production | Status update if enabled |
| Card Dispatched | Dispatch notification if enabled |
| Card Delivered | Delivery update if enabled |
| Important Project Message | Project-related communication |

---

## 8. Live Bus Tracking (Phase 1 — Owner-approved, D-018)

**Scope positioning.**

- Owner decision **D-018** (22 Nov 2026) moves "bus tracking and live GPS" from Phase 2 into **Phase 1**, amending the release scope in **C75**. This section is now an **in-scope Phase 1** Parent requirement.
- The formal Master PRS **C75** text is updated via PRS **§26 change control** (see change log). The **SOW** may require a formal amendment (**C74**) to include bus tracking — a contract step between the parties, flagged here, not resolved.
- Bus tracking is a transport feature: transport-staff data visibility respects **C28** (transport-related fields only), and all GPS / student-location access is server-side authorized and privacy-reviewed.

### 8.1 Parent-facing screens (Phase 1)

**Screen A — Live Bus Tracking**

- Map view with live bus location
- Route / stop list for the student's assigned bus
- Bus number / vehicle ID
- Live status (On Route / At Stop / Arrived / Departed / Delayed / Offline)
- Estimated arrival at the student's pick-up / drop stop
- Driver name, photo and contact (permitted fields only)
- Last-updated timestamp

**Screen B — Bus Notifications**

- Bus departed from depot / previous stop
- Bus approaching the student's stop
- Bus arrived / student boarding
- Route change or delay alert
- Emergency / incident alert (where authorized)

### 8.2 Parent-visible fields (bus assignment)

Add to the student record / parent view: assigned bus route, bus number, pick-up stop, drop stop. Configurable / optional per project scope.

### 8.3 Open items (not decisions — flag for build)

- GPS refresh interval and location retention — to be defined in the M-spec, **configurable**, not hard-coded.
- Driver-side GPS reporting source (driver app / vehicle device) — to be confirmed in the M-spec; a Driver role exists (PRS + `driver_app_prototype.html`).
- Privacy review for live location of minors (**C42** notice, **C28** visibility) — professional validation flagged.

---

**Verification note:** Sections 1–7 restate the owner's Parent-section draft faithfully (tabular content normalized to markdown tables); no new Phase 1 requirement was invented there. Section 8 reflects owner decision **D-018** (22 Nov 2026) moving Live Bus Tracking + live GPS to **Phase 1**, amending C75. Formal Master PRS C75 update is pending PRS §26 change control; the SOW amendment (C74) is a contract step, flagged, not resolved.
