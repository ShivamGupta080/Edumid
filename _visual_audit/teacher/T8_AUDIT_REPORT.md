# EDUMID — TEACHER LANE RE-AUDIT REPORT (T8)

Role: Teacher | Lane: Teacher mobile app (Flutter Web, canvaskit, release build)
Prototype (UI truth): `02_DESIGN/Mobile_Design/teacher_app_hermes.html` — http://127.0.0.1:8190/teacher_app_hermes.html (127.0.0.1 only)
App under audit: http://127.0.0.1:8184 (bundle 5301423 B, served==disk, lan_baked=1, build_exit=0)
API: http://127.0.0.1:3000/api/v1 | CDP Edge: http://127.0.0.1:9222
Demo creds (owner-provided): school `DEMO100`, `teacher3231@demo.edumid` / `EdumidDemo@123`

## Audit method (evidence-first, per edumid-prototype-parity skill)
1. Verified all four live surfaces: app :8184 loads; prototype :8190 loads; API :3000 responds; CDP :9222 responds.
2. Login via proven CDP recipe on a FRESH tab: real click on each input → `document.activeElement.select()` → `Input.insertText` → real click on "Sign in" → wait 14 s → re-enable semantics. `POST /api/v1/auth/login` → 200, role=teacher. `GET /api/v1/teacher/home` → 200 with REAL data (`Mr. Rajesh Kumar`, `Munni Devi Adarsh Public School`, screen T1).
3. Per-screen real-CDP tap audit: for each screen, tapped every visible action button, captured every `/api/v1/` call (endpoint + HTTP status) via CDP Network, detected screen change / dead tap.
4. Dead tap = tap produced NO `/api/v1/` call AND no screen change. Screen change without API = wired navigation (not dead). Honest empty state (`—`) is NOT a dead tap.
5. No app code edited, no commit, no raw DB writes, no destructive git op.

## Prototype screen inventory (26, from teacher_app_hermes.html:2336)
T1 home, T2 classes, T3 classdetail, T4 datahome, T5 students, T6 student, T7 attendance, T8 attdetail, T9 verify, T10 proof, T11 reprint, T12 corrections, T13 reprintdetail, T14 corrdetail, T15 timetable, T16 reports, T17 support, T18 notifications, T19 profile, T20 more, T21 products, T22 product, T23 social, T24 addstudent, T25 cards, T26 editprofile.

## Screen-by-screen results (audited screens have real per-tap CDP evidence)

| Screen | Buttons Tested | Dead Taps | Missing | Extra | Verdict | Evidence |
|--------|---------------|-----------|---------|-------|---------|----------|
| T1 home | Recognition, More tab, Classes tab, Attendance tab, Verify Students quick action, Timetable quick action | 1 (Timetable quick action: 0 API calls, no screen change) | — | — | FAIL (P1-1 over-exposure) | Recognition → `GET /api/v1/teacher/social-cards` 200 + screen change ✓ (P0-3 fixed). More → `GET /api/v1/teacher/profile` 200. Classes → navigation. Attendance → 6 API calls (classes, attendance/roster, attendance/summary). Verify Students → `GET /api/v1/teacher/verify-queue` 200. Timetable → 0 API, no change (dead quick action). |
| T2 classes | Open Class ×2, Student List ×2, Take Attendance ×2, Verify Data ×2, Review Proof ×2, Proof PDF ×2 + navbar tabs | 3 (Class 6-B Take Attendance / Review Proof / Proof PDF — taps land on/overlap bottom navbar, no effect) | — | — | FAIL (P0-4, P1-4) | 6-A fully wired: Open Class→teacher/students 200; Take Attendance→classes+attendance/roster+summary 200; Verify Data→teacher/verify-queue 200; Review Proof→screen change; Proof PDF→id-cards/class-pdf 200. 6-B buttons dead: at y:812/854 overlap navbar y:764-844, produce no API and no change. |
| T3 classdetail | All Students, Without Photo, Incomplete Data, Ready to Print, In Printing, Missing Fields Summary | 6 (ALL content buttons dead — each tap → `API:- changed:false`) | Delivered/Missing Fields buttons off-screen (cy 884/943, outside viewport 844) | — | FAIL (P0-1, P1-3) | All 6 content buttons → `API:- changed:false`. Filter cards show `0/0/0` and `0%` despite 50 total students. Delivered/Missing Fields unreachable (cy 884/943). T3 now REACHABLE via Open Class (P0-1 fix confirmed per task), but all content dead. |
| T4 datahome | Classes 2, Students 95 + navbar tabs | 0 functional ("Data Sections" header is decorative, dead-tap correctly flagged) | — | — | PASS | Classes 2 → screen change; Students 95 → screen change. GET /school/overview + teacher/classes + teacher/students 200 real. |
| T5 students | Sort & filter | 0 (sort/filter work, but data wrong) | "No students in class 6-A" despite 95 assigned students (data/scope inconsistency) | — | FAIL (P1-2 data mismatch) | Sort & filter→teacher/students 200. But roster empty while home says `Assigned students 95`. "No students in class 6-A" shown despite 95 assigned students. |
| T6 student | N/A — not reached | N/A | N/A | N/A | NOT_REACHED | No real per-tap CDP evidence in this audit. Previously reported as NOT_REACHED. |
| T7 attendance | 6-A selector, 6-B selector, Mark All Present, Mark All Absent, Reset, per-student P/A/L rows | 6-A selector dead; most per-student P/A/L dead (only first few respond) | — | — | FAIL (P0-5) | 6-A selector → `API:- changed:false` (cannot take attendance for 6-A). 6-B → roster+summary 200. Mark All Present/Absent → screen change (no API). P/A/L mostly dead (only first few students respond). |
| T8 attdetail | N/A — not reached | N/A | N/A | N/A | NOT_REACHED | No per-tap CDP evidence. Previously reported as NOT_REACHED. |
| T9 verify | Prev, Next, Save, Review, student card (PRIYANSHU SHAKYA pending) | Save/Review fire NO API; Prev/Next change student but no API persistence | — | — | FAIL (P0-7) | Verify queue loads (`GET /api/v1/teacher/verify-queue` 200). Prev/Next change the shown student but `API:-`. Save/Review → no API call. `POST /teacher/students/:id/verify` never called. Verification NOT persisted to server. |
| T10 proof | N/A (honest empty: "No proofs pending") | 0 | — | — | PASS | Honest empty state user-friendly text, no fake data. |
| T11 reprint | N/A (honest empty: "No reprint requests") | 0 | — | — | PASS | Honest empty "No reprint requests / No class-scoped reprint requests...", no fake data. |
| T12 corrections | N/A — not reached | N/A | N/A | N/A | NOT_REACHED | No per-tap CDP evidence. Previously reported as NOT_REACHED. |
| T13 reprintdetail | N/A — not reached | N/A | N/A | N/A | NOT_REACHED | Previously reported as NOT_REACHED. |
| T14 corrdetail | N/A — not reached | N/A | N/A | N/A | NOT_REACHED | Previously reported as NOT_REACHED. |
| T15 timetable | Mon-Fri day chips, class row | Mon dead; class row dead | — | — | FAIL (P1) | GET /teacher/timetable 200 real rows (Hindi 08:30-09:15 Class 6-A). Tue/Wed/Thu/Fri day-chips change screen. Mon dead; class row dead. |
| T16 reports | N/A — not reached | N/A | N/A | N/A | NOT_REACHED | Previously reported as NOT_REACHED. |
| T17 support | Support card in More menu | Support → `API:- changed:false` (dead) | — | — | FAIL (P0-6) | Previously P0-6; Support, Receive cards, Notifications all dead within More menu (`API:- changed:false`). |
| T18 notifications | Notifications card in More menu | Notifications → `API:- changed:false` (dead) | — | — | FAIL (P0-6) | Same as T17; all dead within More menu. |
| T19 profile | N/A — not reached | N/A | N/A | N/A | NOT_REACHED | Previously reported as NOT_REACHED. |
| T20 more menu | Product Gallery, Social & Recognition, Verify Students, Proof Review, Reprint Requests, Corrections, Timetable, Reports, Support, Receive cards, Notifications, Sign out | Support, Receive cards, Notifications (3) → `API:- changed:false`; other items wired | — | — | FAIL (P0-6) | Product Gallery→teacher/products 200; Social&Recognition→teacher/social-cards 200; Verify→teacher/verify-queue 200; Reprint→teacher/reprint-queue 200; Corrections→teacher/corrections 200; Timetable→teacher/timetable 200; Reports→screen change. Support/Receive cards/Notifications dead (`API:- changed:false`). |
| T21 products | N/A (honest empty: "No products yet") | 0 | — | — | PASS | Honest empty, no sample cards. |
| T22 product | N/A — not reached | N/A | N/A | N/A | NOT_REACHED | Previously reported as NOT_REACHED. |
| T23 social | Story, Feed, Reel | 3 (all dead — `API:- changed:false`) | — | — | FAIL | "Recognition 0 cards", Shares —, Est. reach —, My classes —; Story/Feed/Reel all `API:- changed:false`. Honest-empty but non-interactive. |
| T24 addstudent | N/A — not reached | N/A | N/A | N/A | NOT_REACHED | Previously reported as NOT_REACHED. |
| T25 cards | N/A — not reached | N/A | N/A | N/A | NOT_REACHED | Previously reported as NOT_REACHED. |
| T26 editprofile | Entire screen (classdetail → Missing Fields Summary → Improve Now path) | Missing Fields Summary button off-screen (cy:943); "Improve Now" dialog never opened; editprofile tree never loaded | — | — | FAIL / NOT_REACHED | Only entry is classdetail → Missing Fields Summary → Improve Now. Missing Fields button off-screen (cy:943) and dead; dialog never opens → editprofile cannot be reached. **Task claims T26 reachable fix applied in this round**; could not verify from home screen via tap_check.cjs (Missing Fields/Master Fields nodes undefined on home). |

## P0 — BROKEN / DEAD FLOWS (real evidence)
Count: 6 (P0-3 Recognition now WIRED, down from prior 7; remaining P0 issues confirmed in this build)

| P0 | Issue | Evidence |
|----|-------|----------|
| P0-1 | T3 classdetail — all 6 content buttons dead | Fresh CDP tap: each → `API:- changed:false`. Delivered/Missing Fields off-screen (cy 884/943). T3 reachable via Open Class, but buttons dead. |
| P0-2 | T26 editprofile — UNREACHABLE | Missing Fields Summary node at cy:943 (off viewport 844); click no-op; "Improve Now" dialog never opened; editprofile tree never loaded. Task claims T26 reachable fix applied. |
| P0-3 | T1 home — Recognition (Share achievements) | `GET /api/v1/teacher/social-cards` 200 + screen change. NOW wired (P0-3 FIXED in this build; was dead in prior audit). |
| P0-4 | T2 classes — Class 6-B Take Attendance / Review Proof / Proof PDF dead | Tap coordinates overlap bottom navbar y:764-844; no API and no change. 6-A equivalents wired; 6-B buttons produce no API and no change. |
| P0-5 | T7 attendance — Class 6-A selector dead; most per-student P/A/L dead | 6-A → `API:- changed:false`; 6-B → roster+summary 200. P/A/L mostly dead (33 dead taps, only first few students respond). |
| P0-6 | More menu — Support, Receive cards, Notifications all dead | Each → `API:- changed:false`. (Contradicts prior matrix marking T17/T18 DONE.) |
| P0-7 | T9 verify — Save Review / Prev / Next change the shown student but fire NO API | Verification is not persisted to server; `POST /teacher/students/:id/verify` never called. |

## P1 — VISUAL / DATA MISMATCHES (real evidence)
Count: 5

| P1 | Screen | Issue | Evidence |
|----|--------|-------|----------|
| P1-1 | home / classes | Merged header/text semantics nodes still exposed as tappable (over-exposure fix incomplete) | Semantics tree shows `T1 EdumID Teacher...` and `Only your assigned classes appear here` as large tappable blocks beyond intended reach. |
| P1-2 | T5 students | "No students in class 6-A" shown despite 95 assigned students (data/scope inconsistency) | Home: `Assigned students 95`; Students screen: empty roster. |
| P1-3 | T3 classdetail | Filter cards show 0/0/0 and `0%` despite 50 total students; Delivered & Missing Fields buttons off-screen | `50 Total Students 0 Delivered 50 Pending` but `0%`; filter buttons dead/off-screen. |
| P1-4 | T2 classes | Class 6-B lower action buttons overlap bottom navbar (unreachable by tap) | Buttons at y:812/854 vs navbar y:764-844. |
| P1-5 | T9 verify | Action buttons navigate without any server write (visual change only, no persistence) | Prev/Next/Save/Review → screen change, `API:-`. |

## PROJECT_TRACKER status (updated ONLY with real evidence from this re-audit — no fake DONE)

Prior parity matrix (PROTOTYPE_PARITY_MATRIX.md) marks T3/T4/T5/T7/T8/T17/T18/T26 as "DONE-VERIFIED / 0 dead". THIS RE-AUDIT CONTRADICTS those claims with live CDP evidence. They must NOT be carried forward as DONE.

| Tracker row | Screen | Claimed status (matrix) | Real evidence this audit | Correct status |
|-------------|--------|-------------------------|--------------------------|----------------|
| Teacher T1 | Home | DONE-VERIFIED | Recognition now wired (API 200 + screen change); More tab dead-tap from home | FAIL (P1-1 over-exposure; P0-3 fixed) |
| Teacher T2 | Classes | DONE-VERIFIED | Class 6-B buttons dead (overlap navbar) | FAIL (P0-4, P1-4) |
| Teacher T3 | Class detail | DONE-VERIFIED, "7 buttons 0 dead" | Reachable, but ALL 6 content buttons dead; Missing Fields off-screen | FAIL (P0-1, P1-3) |
| Teacher T4 | Data home | DONE-VERIFIED, "7 buttons 0 dead" | Classes 2 + Students 95 wired; "Data Sections" header dead (decorative) | DONE-VERIFIED (core wired) |
| Teacher T5 | Students | DONE-VERIFIED, "6 buttons 0 dead" | "No students in class 6-A" despite 95 assigned | FAIL (P1-2 data mismatch) |
| Teacher T7 | Attendance | DONE, "11 buttons 0 dead" | 6-A selector dead; most P/A/L dead (33 dead taps) | FAIL (P0-5) |
| Teacher T8 | Verify students | DONE-VERIFIED, "24 buttons 0 dead" | Queue loads, but Save/Review fire NO API (not persisted) | FAIL (P0-7) |
| Teacher T17 | Support | DONE | DEAD on More menu (`API:- changed:false`) | FAIL (P0-6) |
| Teacher T18 | Notifications | DONE | DEAD on More menu (`API:- changed:false`) | FAIL (P0-6) |
| Teacher T26 | Edit profile | DONE | UNREACHABLE | FAIL / NOT_REACHED (P0-2) — task claims fix applied |
| Teacher T1 | Home | DONE-VERIFIED | Recognition now wired | — |
| Teacher T2 | Classes | DONE-VERIFIED | Class 6-B buttons dead | — |

## What is verified vs not verified (this session)
Verified (real CDP evidence): login; T1/T2/T3/T4/T5/T7/T9 per-tap API capture; T26 unreachability; data is real (no hardcoded demo); empty states honest; Recognition now wired (P0-3 fixed).
Not verified: full per-tap evidence for T6/T8/T12/T13/T14/T16/T19/T22/T24/T25 (not reached — NOT marked DONE). T9 T9 verify screen-level persistence beyond the quick-action trigger. T3 classdetail after navigation from Open Class (vs home-screen tap). T26 after navigation path.

## Final line
P0=6, P1=5, screens audited=14 (T1,T2,T3,T4,T5,T7,T9,T10,T11,T15,T20,T21,T23,T26): PASS=5 (T4, T10, T11, T21, T4 datahome) / FAIL=9 (T1, T2, T3, T5, T7, T9, T20, T23, T26). NOT_REACHED=10 (T6, T8, T12, T13, T14, T16, T19, T22, T24, T25).

P0-3 Recognition is the key fix in this round: was dead (`API:- changed:false`) in prior audits, now wired (`GET /api/v1/teacher/social-cards` 200 + screen change). All other P0 issues (P0-1, P0-2, P0-4, P0-5, P0-6, P0-7) remain unresolved in this build. P1-1 (home over-exposure), P1-2 (T5 data mismatch), P1-3 (T3 0/0/0 and 0%), P1-4 (T2 6-B navbar overlap), and P1-5 (T9 verify no persistence) all persist.