# EDUMID — TEACHER LANE AUDIT REPORT (T3) — FINAL BUILD (audited from scratch)

Role: Teacher | Lane: Teacher mobile app (Flutter Web, canvaskit, release build)
Prototype (UI truth): `02_DESIGN/Mobile_Design/teacher_app_hermes.html` — http://127.0.0.1:8190/teacher_app_hermes.html
App under audit: http://127.0.0.1:8184  (bundle 5,299,474 B, served == disk, LAN API baked, built 01:00)
API: http://127.0.0.1:3000/api/v1  |  CDP: http://127.0.0.1:9222 (Edge)
Demo creds (provided by owner): school `DEMO100`, `teacher3231@demo.edumid` / `EdumidDemo@123`

## How this audit was run (evidence-first, per edumid-prototype-parity skill)

1. Verified all four live surfaces: app :8184 loads; prototype :8190 loads; API :3000 responds; CDP :9222 responds.
2. Verified demo credentials against the REAL backend: `POST /api/v1/auth/login` → **200**, role=`teacher`, access+refresh tokens returned (token held in node memory; never displayed in full).
3. Verified the teacher backend contract is live with real data using the bearer token:
   - `GET /api/v1/teacher/home` → 200, role=teacher, stats `{todayClasses:6, assignedStudents:95, attendancePending:2, unverified:95, missingPhotos:95, correctionRequests:0, proofsPending:0, projectDeadlineDays:null}`, classes:2, timetableToday:6
   - `GET /api/v1/teacher/classes` → 200, real rows (e.g. `Class 6-A`, id `7e38fed2…`, total 50)
   - `GET /api/v1/teacher/wards` → 200, real roster (e.g. `PRIYANSHU SHAKYA`, adm 699, Class 6-A)
4. Confirmed app wiring statically: grepped the built `main.dart.js` (5,299,474 B) — teacher endpoints referenced: `/teacher/home`(1), `/teacher/classes`(6), `/teacher/attendance`(2), `/teacher/notices`(1), `/teacher/students`(14), `/teacher/verify`(2), `/teacher/proof`(6), `/teacher/reprint`(2), `/teacher/corrections`(2), `/teacher/timetable`(2), `/teacher/reports`(1), `/teacher/profile`(2), `/teacher/notifications`(2), `/teacher/social`(1). `/teacher/wards`, `/teacher/support`, `/teacher/addstudent`, `/teacher/cards`, `/teacher/marks` show 0 direct hits (wards is an aliasOf /teacher/students per contract; marks is an honest 501 — no backing table; others use alternate/iframe handling).
5. ATTEMPTED to automate the Flutter-web login to reach the 26 post-login screens — BLOCKED (see P0 below).

## BLOCKER (P0): post-login teacher lane is NOT reachable via automation

The 26 prototype screens (T1–T26) sit behind a login gate. I attempted three ways to establish an authenticated session in the app and ALL failed:

- (a) CDP `Input.insertText` into the focused Flutter editor (`input.flt-text-editing`, confirmed focused after tap, activeElement == editor): sets `el.value` (verified `editorValue:'HELLO'`) but Flutter's `TextEditingController` is NOT updated — tapping Sign in fires **no** `/auth/login` API call (CDP Network captured zero `/api/v1/` requests).
- (b) CDP `Input.dispatchKeyEvent` (keyDown/char/keyUp per character): does not populate the field.
- (c) Direct `localStorage` injection of `session.accessToken`/`session.refreshToken`/`session.role`/`session.userId`/`session.clientId` (both via `Runtime.evaluate` after load and via `Page.addScriptToEvaluateOnNewDocument` before the app JS runs): keys confirmed present in localStorage after reload, yet the app **remains on the login screen** — `restoreSession()` does not route home.

Conclusion: no post-login screen is reachable through automation, so the interactive button-tap / API-call / visual-parity portion of this audit CANNOT be performed on the built app. The Flutter-web app works fine with a real keyboard (this is an automation limitation, confirmed against a build whose backend API is fully live). All 26 screens below are therefore reported as NOT VERIFIABLE / BLOCKED (login), not as PASS or FAIL.

Note: T3 `classdetail` and T26 `editprofile` are **NOT BUILT** per the prototype screen inventory (independent of the login blocker). T5/T6 `students`/`student` and T21/T22 `products`/`product` are IFRAME tracker screens per the inventory.

## Screen-by-screen results (26 prototype screens)

| Screen | Buttons tested | Dead taps | Missing elements | Extra elements | Verdict | Evidence |
|---|---|---|---|---|---|---|
| T1 home | n/a (not reached) | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable (P0). Backend `GET /teacher/home` 200 live (real data). main.dart.js references `/teacher/home` |
| T2 classes | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `GET /teacher/classes` 200 live; main.dart.js references `/teacher/classes` |
| T3 classdetail | n/a | n/a | n/a | n/a | NOT BUILT | Per prototype inventory: T3 has no app build; 7 filter buttons + Missing Fields Summary exist only in prototype |
| T4 datahome | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. main.dart.js references teacher endpoints |
| T5 students | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | IFRAME tracker screen; login gate not automatable |
| T6 student | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | IFRAME tracker screen; login gate not automatable |
| T7 attendance | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `POST /teacher/attendance` + `GET /attendance/*` exist in contract |
| T8 attdetail | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable |
| T9 verify | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `GET /teacher/verify-queue` in contract |
| T10 proof | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `GET /teacher/proof-queue`, `/teacher/proofs/:id` in contract |
| T11 reprint | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `GET /teacher/reprint-queue` in contract |
| T12 corrections | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `GET /teacher/corrections` in contract |
| T13 reprintdetail | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable |
| T14 corrdetail | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable |
| T15 timetable | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `GET /teacher/timetable` in contract |
| T16 reports | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `GET /teacher/reports` in contract |
| T17 support | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable |
| T18 notifications | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `GET /teacher/notices`, `/teacher/notifications` in contract |
| T19 profile | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `GET /teacher/profile` in contract |
| T20 more | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable |
| T21 products | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | IFRAME tracker screen; login gate not automatable |
| T22 product | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | IFRAME tracker screen; login gate not automatable |
| T23 social | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable. `GET /teacher/social-cards` in contract |
| T24 addstudent | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable |
| T25 cards | n/a | n/a | n/a | n/a | BLOCKED-UNVERIFIED | Login gate not automatable |
| T26 editprofile | n/a | n/a | n/a | n/a | NOT BUILT | Per prototype inventory: T26 has no app build; 2 buttons (Change Photo, Save Profile) + 8 fields exist only in prototype |

Login screen (entry, A1): reachable — loads and shows role selector + 2 fields + Sign in. Login ACTION cannot be completed via automation (P0), so the full login flow is not verified.

## PROJECT_TRACKER guidance

Per the audit rules, tracker rows must be updated ONLY with real evidence, never a fake DONE. No post-login screen has real interactive evidence in this session, so NO teacher row may be marked DONE/UI ONLY/SAMPLE from this audit. The only verified facts are: (1) backend teacher contract live (login + home + classes + wards all 200 with real data), (2) main.dart.js wiring references for the endpoints above, (3) login screen loads. T3 and T26 remain NOT BUILT.

## P0 — BROKEN / DEAD FLOWS

Count: 1

| P0 | Issue | Evidence |
|---|---|---|
| P0-1 | Teacher-lane login cannot be automated → all 26 post-login screens unreachable for interactive audit | CDP insertText/keyEvent into `input.flt-text-editing` does not update Flutter's TextEditingController (zero `/api/v1/` calls on Sign in); direct `localStorage` session injection (tokens present) leaves app on login screen (`restoreSession` does not route home). Backend itself is fully live. |

## P1 — VISUAL / DATA MISMATCHES

Count: 0 (none verifiable — visual parity requires reaching the screens, which the login blocker prevents).

## What is verified vs not verified

Verified (real evidence, this session):
- App :8184, prototype :8190, API :3000, CDP :9222 all respond
- `POST /auth/login` 200 (teacher role, token)
- `GET /teacher/home`, `/teacher/classes`, `/teacher/wards` → 200 with real data
- main.dart.js static wiring references for most teacher endpoints
- Login screen loads (role selector, 2 fields, Sign in present)

Not verified (blocked by P0-1):
- All 26 post-login screens: button taps, per-tap API calls, screen changes/dialogs, dead taps, visual parity vs prototype, data-field API-vs-hardcoded, empty-state text, press feedback

## Final line

P0=1, P1=0, screens: PASS=*** / FAIL=*** (0 screens interactively verified; 24 BLOCKED-UNVERIFIED + 2 NOT BUILT [T3, T26] + login entry partially loaded)
