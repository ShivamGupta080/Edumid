# EDUMID — LIVE GPS & BACKGROUND TRACKING: PRIVACY / SECURITY REQUIREMENTS + INDIA LEGAL REVIEW CHECKLIST

| Field | Value |
|---|---|
| Decision | **D-GPS-PRIVACY (owner, 3 Dec 2026)** |
| Status | **Product scope APPROVED; implementation CONDITIONALLY BLOCKED — C75 remains the implementation blocker** |
| PRS references | C75 (release scope), D-018 (bus tracking + live GPS → Phase 1 scope, 22 Nov 2026) |
| Doc purpose | Define the privacy/security requirements and India-specific legal review checklist that must be satisfied before any live GPS / background-location implementation |
| Owner gate | **GPS implementation starts ONLY after documented owner approval of C75** (qualified legal/privacy review + proposed policy presented to owner) |

---

## 1. Scope

This document covers **live GPS and background location tracking** for the EdumID school-bus transport ecosystem:

- School bus fleet location reporting (vehicle-mounted or driver-device GPS).
- Driver-device background location (for driver app + bus tracking).
- Any student-visible or parent-visible live location surfaced through the Parent section (Live Bus Tracking, Bus Notifications — Phase 1 in-scope per D-018).

**Explicitly OUT of scope until C75 is cleared:** any collection, storage or transmission of live location data in production.

---

## 2. Privacy & Security Requirements (must be satisfied before implementation)

### 2.1 Driver notice & informed consent
- **R1 — Notice before collection.** Every driver receives a clear, plain-language notice (in the language they use) stating: what is collected, why, for how long, who can see it, and how to revoke. Notice must precede first collection.
- **R2 — Recorded consent.** Consent must be recorded (timestamped, driver-attributable) before tracking is enabled for that driver. No consent = no tracking for that driver.
- **R3 — Revocable consent.** A driver may revoke consent at any time; revocation stops collection for that driver and triggers the retention/delete rule in §2.5. Re-enabling requires fresh consent.
- **R4 — No coercion.** Tracking must not be a condition of employment that bypasses consent. If tracking is operationally required, the policy and notice must say so explicitly and the driver signs an informed acknowledgement.

### 2.2 Tracking windows & purpose limitation
- **R5 — Purpose limitation.** Location is collected **only** for safe school-route operation, route verification, parent live bus tracking and bus notifications. No other purpose (no surveillance, no performance scoring from location, no marketing).
- **R6 — Defined tracking windows.** Tracking is active **only during scheduled school routes** (as defined by the route timetable) plus a small buffer for deviation handling. It is **not** active 24×7, off-duty, or for personal trips.
- **R7 — Route corridor.** Collection is **geofenced to the route corridor** (route polyline + configurable tolerance). Points outside the corridor are not collected or are flagged for route-deviation handling only.
- **R8 — No home-area or off-route personal tracking.** No collection at driver home locations, residences or unrelated off-route areas.
- **R9 — Data minimisation.** Collect only what is needed: position (lat/lng), timestamp, speed, heading, vehicle/route reference. No microphones, no photos, no continuous high-frequency polling beyond the minimum needed for accurate tracking.

### 2.3 Access control (who may see live location)
- **R10 — Least privilege.** Live location is visible **only** to: (a) authorised school staff with a transport-view permission (Principal, designated staff), (b) the parents/guardians of students onboarded to that specific bus/route, and (c) authorised platform/vendor staff who administer the route. No public, no cross-campus, no cross-route access.
- **R11 — Parent scoping.** A parent sees **only their child's bus/route**, and only while their child is onboarded to it. When the child is off that route, access ends.
- **R12 — Role + scope enforcement.** Access is enforced server-side via RBAC/ABAC (permission + campus/route/student scope). No frontend-only gating.
- **R13 — No bulk export.** No endpoint exposes location history in bulk to a role that lacks it. Exports, if any, are admin-only and audited.

### 2.4 Encryption & storage security
- **R14 — In transit.** All location traffic is TLS 1.2+ (HTTPS/WSS). No cleartext location frames.
- **R15 — At rest.** Stored location history is encrypted at rest; encryption keys are restricted and rotated.
- **R16 — Credential hygiene.** Device/vehicle tokens are per-device, short-lived, revocable, and never embedded in a way that can be exfiltrated by a normal app user.

### 2.5 Retention, deletion & revocation handling
- **R17 — Bounded retention.** Location history is retained **only as long as needed** for the stated purpose (e.g. a configurable number of days, capped), then **automatically purged**. No indefinite accumulation.
- **R18 — Purpose-bound.** History older than the retention window is not used for any other purpose and is deleted on a schedule.
- **R19 — Revocation → delete.** On consent revocation, driver/vehicle history collection stops and stored history is handled per policy (deleted or anonymised) within a defined period.

### 2.6 Audit & accountability
- **R20 — Access audit.** Every read of live location or location history is logged (who, when, what, why) in the existing audit trail. No unaudited access path.
- **R21 — Tamper-evident.** Audit entries are immutable/appended-only; location policy changes are themselves audited.
- **R22 — Incident response.** Any breach, unauthorised access or exposure is handled per the incident process (contain, notify affected parties, report to CERT-In as applicable).

### 2.7 Transparency & user communication
- **R23 — Parent/school transparency.** The school surfaces a clear statement of what bus tracking collects, who can see it, and how to raise a question or objection.
- **R24 — Review cadence.** The privacy policy is reviewed at defined intervals and after any material change.

---

## 3. India-Specific Legal Review Checklist (to be assessed by qualified legal/privacy counsel)

| # | Item | Relevant law/guidance | Requirement |
|---|---|---|---|
| L1 | Applicable data-protection framework | **DPDP Act 2023** (Digital Personal Data Protection Act) + rules | Confirm EdumID's role (data fiduciary), the purpose ("school transport safety") and lawful basis; document the legal basis for processing location data. |
| L2 | Children's data | **DPDP Act §9** | Student location is processed for minors; confirm consent is obtained via a **parent/guardian** and that age-verification and consent-verification obligations are met. |
| L3 | Consent architecture | **DPDP Act §6** | Free, informed, specific, unambiguous consent; consent artefacts (notice + recorded consent) must meet the standard; separate consent for location vs general app. |
| L4 | Purpose limitation & minimisation | **DPDP Act §5** | Collection only for the stated purpose; no secondary use; notify the data principal of purpose. |
| L5 | Notice requirements | **DPDP Act §5 / rules** | Data fiduciary's notice: purpose, data items, rights, grievance contact; language accessible to drivers/parents. |
| L6 | Data principal rights | **DPDP Act §11–12** | Access/correction/erasure rights; consent withdrawal (equivalent to revocation) must be honoured. |
| L7 | Security safeguards | **DPDP Act §8(5)** | Reasonable security safeguards to prevent breach; encryption, access control, audit. |
| L8 | Breach notification | **DPDP Act §8(6)** + **CERT-In rules** | Notify the Data Protection Board and affected data principals on breach; CERT-In incident reporting timelines (6h/24h/72h). |
| L9 | Retention limits | **DPDP Act §8(7)** | Delete data once purpose is served; no indefinite retention. |
| L10 | Children & consent manager | **DPDP Act §9(3)** | If relying on a consent manager or verified parental consent, confirm the mechanism satisfies the Act. |
| L11 | Cross-border transfer | **DPDP Act §16** | If any location data crosses borders (hosting/vendor), confirm the restricted-transfer rule is satisfied. |
| L12 | Employee/worker data | **DPDP Act + applicable labour context** | Driver location is worker data; confirm notice/consent and any worker-privacy expectations; avoid using it for disciplinary action unless the policy states so. |
| L13 | Surveillance/IT rules | **IT Act 2000 / IT Rules 2021** | Confirm no incidental surveillance obligations; reasonable security practices (ISO 27001 or equivalent) noted. |
| L14 | CCTV/surveillance analogue | Relevant state/local guidance | If GPS is combined with in-vehicle camera or geofencing that identifies individuals, treat as surveillance and apply higher scrutiny. |
| L15 | Contractual flow-down | Vendor/SOW/DPA | Flow location privacy obligations into vendor/transporter contracts (DPA or data-processing addendum). |

---

## 4. Process (per D-GPS-PRIVACY)

1. **Review** this requirements document + checklist with **qualified legal/privacy counsel** (India).
2. Counsel confirms/amends the requirements and checklist; records any gaps.
3. Prepare the **proposed privacy policy** (driver notice, parent notice, retention, access matrix, revocation path) incorporating counsel's input.
4. **Present findings + proposed policy to the owner.**
5. Only after **documented owner approval of C75** → GPS implementation may begin (separate, scoped authorization).

---

## 5. Current Blocker Status

- **Live GPS / background tracking: PRODUCT SCOPE APPROVED, IMPLEMENTATION BLOCKED.**
- **C75 remains the implementation blocker** until the owner approves C75 per the process in §4.
- Until then, all GPS/transport tracking remains **disabled or mock** in the app/backend (per B3 / D-018 blocker note).
- This decision does **not** authorize any unrelated implementation; it is not blanket implementation authorization.
