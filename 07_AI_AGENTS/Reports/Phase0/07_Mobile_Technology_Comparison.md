# EdumID — Mobile Technology Comparison (PRS Decision C5)

| Field | Value |
| --- | --- |
| Document | 07_Mobile_Technology_Comparison.md |
| Workstream | Phase 0 — Architecture |
| Author role | EDUMID-ARCHITECT |
| PRS decision | **C5 — Android technology.** "Developer's choice. The developer compares Flutter, Kotlin, React Native or alternatives (Android and iOS compatibility, camera and photo processing, background services and notifications, performance, cost, scalability) and submits a recommendation for approval. No framework is approved yet." |
| Status | **PROPOSED — NOT APPROVED.** Requires owner approval before the mobile app is built (PRS §6). |

> **This is a recommendation, not a decision.** PRS C5 and open question OQ-02 place the final
> mobile framework choice with the owner. Nothing here is final, and no mobile build should
> start on the basis of this document alone. The PRS also notes (§23, gap 24) that the existing
> Flutter repository's role-wise screens "could not be verified" and must be audited before any
> estimate — that audit is a precondition, not a formality.

---

## 1. What the mobile app must actually do (PRS §15, §14.13, C43, C68, C42)

These requirements are fixed by approved decisions and drive the scoring regardless of
framework.

### 1.1 Roles and routes (PRS §15.1, §15.2)

- Roles in the app: **Principal (school admin), Teacher, Student or Parent, School Staff**, plus
  the separate vendor-side **Field Executive** (C35).
- Not in the app: Admin, Super Admin, Main Vendor, Sub Vendor and production workflows (C73,
  BR-011). Sales Person and Main/Sub Vendor Admin also use mobile per C73, but §15.1 governs the
  school-side app scope.
- Login by phone or email + password + school code, plus an OTP screen. Material You design,
  dark and light mode, 60 fps target. After login the token role decides the home route; a route
  outside the role redirects to the user's own home.

### 1.2 Offline data collection (C43, C68)

- Field Executives and authorised Teachers collect permitted data offline; details and photos
  are stored in **encrypted local storage**.
- Each offline record gets a **unique ID** to prevent duplicates on sync; an idempotency key is
  used for uploads (PRS §14.4).
- Upload is automatic or manual on reconnect; failed uploads stay queued and retry
  automatically; sync conflicts are flagged for review and **never** silently overwrite server
  data; users see Pending / Syncing / Synced / Failed; local data is removed securely after
  server confirmation.

### 1.3 Camera and photo capture (C3, PRS §14.4, §15.4)

- **Real on-device capture** (the current Teacher camera is a mockup — PRS §23, gap 17).
- An **aspect-locked 1:1 cropper**; multipart upload to `/api/students/upload-profile-photo`;
  background sync.
- Output must be a 1:1 square; originals are preserved; the AI step happens asynchronously
  server-side (C20), so the client's job is reliable, high-quality capture and cropping.
- Student identity features are mandatory for release: QR verification (HMAC-signed token),
  watermarked PDF, native share sheet, vCard download (PRS §15.4).

### 1.4 Background services, notifications, device policy

- Push notifications via FCM; in-app inbox; notification channels and default language synced
  through `PUT /api/auth/profile` (PRS §15.1, C55).
- Settings persist on device (theme, biometric toggle); biometric login is referenced.
- **Rooted-device blocking** at login and during operation, with a clear message and no normal-
  user bypass (C42); equivalent checks for tampered environments where technically supported.
- Distribution: Google Play listing, APK for direct install if needed, automatic update
  mechanism (PRS §15.1).
- Background sync service for offline queues.

### 1.5 Performance and devices

- 60 fps target; Material You; dark/light mode.
- Assumption (PRS §24): mobile checks on **iPhone 12, Galaxy S21 and iPad** — so iOS
  compatibility is in scope even though the app is described as an Android app (C5 asks for
  "Android and iOS compatibility").
- Student identity PDF/QR/vCard must work on-device.

---

## 2. Options compared

| # | Option | Description |
| --- | --- | --- |
| A | **Flutter** | Single Dart codebase, Android + iOS, own rendering engine (Impeller/Skia) |
| B | **React Native** | JavaScript/TypeScript, Android + iOS, native components; can share TS types with the NestJS backend |
| C | **Native Android (Kotlin) + separate native iOS (Swift)** | Two fully native codebases |
| D | **Kotlin Multiplatform (KMP)** | Shared Kotlin business logic with native UI (Compose Multiplatform optional) |

---

## 3. Scoring

Scoring is 1 (poor) – 5 (excellent) against EdumID's actual requirements in §1. Weights reflect
the PRS's emphasis on offline collection, camera/photo quality and cross-platform reach.

| Criterion (weight) | A. Flutter | B. React Native | C. Native Kotlin + Swift | D. Kotlin Multiplatform |
| --- | --- | --- | --- | --- |
| Android + iOS compatibility from one team (§24 lists iPhone/iPad) (×3) | 5 | 5 | 2 (two codebases) | 4 (UI sharing optional) |
| Offline data collection + encrypted local store + sync engine (C43/C68) (×3) | 4 | 4 | 5 | 5 |
| Camera / photo capture & 1:1 crop quality (C3, §14.4) (×3) | 4 | 3 | 5 | 5 |
| Performance / 60 fps, Material You, dark-light (×2) | 5 | 4 | 5 | 5 |
| Background services, FCM push, biometric, rooted-device checks (C42) (×2) | 4 | 3 | 5 | 4 |
| Dev availability & hiring in India (×2) | 4 | 4 | 4 | 2 |
| Cost (single codebase, one team) (×2) | 5 | 5 | 2 | 3 |
| Maintenance (one codebase, one release pipeline) (×2) | 5 | 4 | 2 | 3 |
| Ecosystem / libraries for offline DB, camera, crypto (×1) | 4 | 4 | 5 | 3 |
| Reuse of the existing Flutter repo (PRS §23 gap 24, §24) (×1) | 5 | 1 | 1 | 1 |
| **Weighted total (max 110)** | **99** | **86** | **83** | **83** |

### 3.1 How the weighted total is derived

The weighted total is the sum of each criterion's raw score (1–5) multiplied by its weight. The
weights sum to 22, so the maximum possible weighted total is 110.

---

## 4. Option-by-option trade-offs

### A. Flutter — recommended

**Strengths for EdumID**
- One Dart codebase delivers Android **and** iOS, which §24 requires (iPhone 12 / iPad checks)
  and C5 explicitly asks about. One team, one release pipeline, one offline-sync
  implementation to test — directly supports the single-codebase cost and maintenance goals.
- Predictable 60 fps and consistent Material You / dark-light rendering because Flutter draws
  its own UI, so the app looks the same across the Galaxy S21 / iPhone 12 / iPad matrix in §24.
- Mature packages exist for the exact needs in §1: encrypted local storage and offline databases
  (for the C43/C68 queue), background sync, camera and image cropping (for the aspect-locked 1:1
  cropper), FCM push, biometric auth, and device/integrity checks that support rooted-device
  blocking (C42).
- **Reuse of the existing Flutter repository.** PRS §24 says existing Flutter code is a base
  "only where it meets this specification", and §23 (gap 24) requires auditing it before
  estimating. Flutter is the only option that lets that audit translate into reuse rather than a
  rewrite, which lowers cost and schedule risk.
- A single mobile stack also matches the single REST API contract in §15.3, which is
  framework-independent.

**Trade-offs / risks**
- Camera and low-level photo pipelines need well-chosen plugins; the 1:1 cropper and
  background-sync behaviour must be validated on real devices rather than assumed.
- Rooted-device detection (C42) relies on third-party integrity plugins that must be evaluated
  and kept current, and are never a substitute for server-side checks.
- Dart is a second language alongside the backend's TypeScript, so types are not literally
  shared with the API (minor, given the documented §15.3 contract).
- Existing Flutter repo must be **audited first** (§23 gap 24); "reuse" is conditional on that
  audit, not guaranteed.

### B. React Native

**Strengths** — one JavaScript/TypeScript codebase for Android and iOS; the team can share
types, validation and API client logic with the confirmed NestJS backend; large ecosystem; fast
iteration; strong hiring pool.

**Trade-offs / risks**
- Camera/photo capture and the aspect-locked 1:1 cropper typically need native modules and more
  bridging than Flutter's camera story, adding risk to the most field-critical flow (§14.4, C3).
- Background sync services and reliable offline queues need careful native configuration.
- New-architecture/native-module churn and frequent dependency upgrades raise long-term
  maintenance load.
- Offers **no reuse** of the existing Flutter repo, so §23 gap 24's audit would inform a rewrite
  rather than a salvage.

### C. Native Android (Kotlin) + native iOS (Swift)

**Strengths** — best possible camera quality and control, best background-service and integrity
(rooted-device) access, best raw performance, first-class Material You on Android, full access
to platform APIs, strongest offline/security primitives.

**Trade-offs / risks**
- **Two codebases, two languages, two release pipelines, two sets of tests.** Every feature —
  offline sync, QR, PDF, vCard, attendance, corrections, complaints — is built and verified
  twice. Highest cost and slowest delivery for a team of the size this project implies.
- iOS native work is significant even though the product is described as an "Android app",
  because §24 still requires iPhone/iPad verification.
- No reuse of the existing Flutter repo; effectively a restart of mobile.
- Hardest to keep the two platforms behaviourally identical, which the role-scoped routes and
  offline-sync semantics (C43/C68) require.

### D. Kotlin Multiplatform

**Strengths** — shared Kotlin business logic (offline sync engine, crypto, API client, domain
rules) with native UI on each platform; strong for exactly the offline/sync/crypto core;
near-native camera and background-service access; good long-term architecture.

**Trade-offs / risks**
- Smaller talent pool and fewer battle-tested mobile libraries than Flutter or React Native,
  which raises hiring and delivery risk for this schedule.
- iOS UI is still written in Swift unless Compose Multiplatform is adopted (a newer, less
  proven path) — so the "one codebase" cost benefit is partial.
- Ecosystem for some EdumID needs (integrity checks, specific crypto/offline DB choices) is
  thinner and less documented.
- No reuse of the existing Flutter repo.

---

## 5. Recommendation

> **PROPOSED — NOT APPROVED. Subject to owner approval of PRS decision C5.**

- **Recommended framework: Flutter** for a single Android + iOS codebase.
- It best satisfies the combination the PRS asks about: Android/iOS compatibility from one team,
  a proven path for the offline collection + encrypted sync flow (C43, C68), adequate camera and
  1:1 cropping for field capture (C3, §14.4), 60 fps / Material You presentation (§15.1), FCM
  push and background sync, and the lowest cost and maintenance burden of the four options.
- It is also the only option that can **reuse** the existing Flutter repository — conditional on
  the audit PRS §23 (gap 24) requires before any estimate.

### 5.1 Conditions and follow-ups on this recommendation

1. **Owner approval of C5 is required** before any mobile build work begins (OQ-02).
2. **Audit the existing Flutter repository first** (PRS §23 gap 24). Reuse is conditional on
   that audit; where the code does not meet §15 it is rebuilt, per PRS §24.
3. **Device/security validation:** rooted-device detection (C42) must be validated and kept
   current, and is always paired with server-side enforcement — never the only control.
4. **Camera and offline-sync validation on real devices** (iPhone 12, Galaxy S21, iPad per §24)
   before the field-capture flow is considered done; PRS §8.2's offline and rooted-device
   scenario tests must pass.
5. **The mobile API contract (§15.3) is framework-independent** and stands regardless of the
   approved framework; only the client implementation depends on C5.

---

## 6. Explicit non-finality statement

This document **proposes** a mobile framework. It does **not** approve one. Per PRS C5, §6 and
`12_OPEN_QUESTIONS.md` (OQ-02): *"No framework is approved yet."* The mobile build, its release
pipeline and any reuse of the existing Flutter repository are **blocked** until the owner
approves this recommendation. No part of the mobile layer should be treated as final on the
basis of this document alone.


---

## 7. Mobile application boundaries (Phase 0.1 clarification)

> Documented per PRS §5.1 (Access and device summary) and decision C73 (Staff role and device matrix).
> **No role permission is invented here and no approved decision (including C73) is changed.**
> The device matrix below is the approved matrix restated for mobile clarity — if any row disagrees
> with the PRS, the PRS wins.

### 7.1 Approved mobile surfaces (from PRS §5.1 / C73)

| Surface | Roles | Device | Scope | Notes |
| --- | --- | --- | --- | --- |
| **School App** | Principal, Teacher, School Staff, Student | Web + mobile | Own school; Teachers see assigned classes only | Attendance, approvals, rosters, notifications, student-ID features |
| **Field Executive App** | Field Photographer, Data Collector | **Mobile only** | Assigned schools and projects | Photo capture, data collection, offline sync |
| **Vendor mobile** | Main Vendor, Vendor Admin | Web + mobile | Own data; view-only Sub Vendor data; own staff | MFA mandatory; no finance/margin beyond own |
| **Vendor mobile** | Sub Vendor | Web + mobile | Own clients and projects only; single user at launch | No parent/sibling visibility |
| **Vendor tablet** | Production Manager, Machine Operator | Web or tablet | Assigned vendors only; no finance or margin visibility | Production stages, QC |
| **Sales** | Sales Person | Mobile + web | Assigned schools/projects | Field + web |
| **Admin (platform)** | Super Admin, Admin staff | **Web only** | Whole platform | Cannot use the mobile app (BR-011) |

### 7.2 App groupings (explicit scope)

1. **School App** — one app for Principal/Teacher/Student/School Staff surfaces. Role-scoped routes
   (PRS §15.2) decide which screens load; the app binary is shared, the role decides the home route.
2. **Field Executive App** — a mobile-only surface for Field Photographer and Data Collector
   (C14, C35, C73). Mobile-only means **no web counterpart** for these roles.
3. **Vendor-side mobile** — Main Vendor / Vendor Admin / Sub Vendor / Sales Person get mobile access
   exactly as the device matrix permits. Production staff use web or tablet, not the phone app.

### 7.3 Explicit exclusions (not invented; from C73 / §5.1)

- Super Admin and Admin staff are **web only** — the mobile app does not expose admin screens (BR-011).
- No role appears on a surface the device matrix does not grant. If a future requirement needs a new
  surface, it goes through PRS change control (§26), not a local addition.

### 7.4 Open clarification (recorded, not resolved)

- Whether the **Field Executive App** is a separate binary or a role-scoped mode of the School App is
  **open** (framework choice C5 and the §23 gap-24 repo audit may decide). This is recorded as an
  open clarification; it is NOT resolved here and does not change any permission.
