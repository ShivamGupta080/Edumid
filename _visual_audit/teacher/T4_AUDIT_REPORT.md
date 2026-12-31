# EDUMID — TEACHER LANE RE-AUDIT REPORT (T4) — FINAL BUILD :8184

Role: Teacher | Lane: Teacher mobile app (Flutter Web, canvaskit, release build)
Prototype (UI truth): `02_DESIGN/Mobile_Design/teacher_app_hermes.html` — http://127.0.0.1:8190/teacher_app_hermes.html (127.0.0.1 only)
App under audit: http://127.0.0.1:8184 (bundle ~5,298,189 B, served==disk, LAN API baked, build_exit=0)
API: http://127.0.0.1:3000/api/v1 | CDP Edge: http://127.0.0.1:9222
Demo creds (owner-provided): school `DEMO100`, `teacher3231@demo.edumid` / `EdumidDemo@123`

## How this re-audit was run (evidence-first, per edumid-prototype-parity skill)
1. Verified all four live surfaces: app :8184 loads; prototype :8190 loads; API :3000 responds; CDP :9222 responds.
2. Login via proven CDP recipe on a FRESH tab: real click on each input → `document.activeElement.select()` → `Input.insertText` → real click on "Sign in" → wait 14 s → re-enable semantics. `POST /api/v1/auth/login` → 200, role=teacher. `GET /api/v1/teacher/home` → 200 with REAL data (`Mr. Rajesh Kumar`, `Munni Devi Adarsh Public School`, screen T1).
3. Per-screen real-CDP tap audit: enabled Flutter semantics ONCE, captured semantics tree WITHOUT re-clicking the placeholder (placeholder re-click breaks rail-tab nav — proven). For each screen: navigated via rail tabs / drill-down, tapped every visible action button, captured every `/api/v1/` call (endpoint + HTTP status) via CDP Network, detected screen change / dead tap.
4. Dead tap = tap produced NO `/api/v1/` call AND no screen change. Screen change without API = wired navigation (not dead). Honest empty state (`—` / "No X yet") is NOT a dead tap.
5. No app code edited, no commit, no raw DB writes, no destructive git op.

## Prototype screen inventory (26, from teacher_app_hermes.html:2336)
T1 home, T2 classes, T3 classdetail, T4 datahome, T5 students, T6 student, T7 attendance, T8 attdetail, T9 verify, T10 proof, T11 reprint, T12 corrections, T13 reprintdetail, T14 corrdetail, T15 timetable, T16 reports, T17 support, T18 notifications, T19 profile, T20 more, T21 products, T22 product, T23 social, T24 addstudent, T25 cards, T26 editprofile.

Note from spec (SCREEN_SPEC_teacher_T3_T26.md): T3 = hero % + Total Students/Delivered/Pending + 6 filter cards (All Students/Without Photo/Incomplete Data/Ready to Print/In Printing/Delivered) + Missing Fields Summary. T26 = editable student fields + Change/Add Photo + Save Profile, reached ONLY via classdetail → Missing Fields → Improve Now. T3/T26 data is client-side composed from GET /teacher/classes + GET /teacher/students; no dedicated classdetail or student-write endpoint.

## Screen-by-screen results (audited screens have real per-tap CDP evidence)
| # | Screen | Buttons tested (real action buttons) | Dead functional taps | Missing vs prototype | Extra vs prototype | Verdict | Evidence |
|---|--------|--------------------------------------|----------------------|----------------------|--------------------|---------|----------|
| T1 | home | Today's classes, Assigned students, Correction requests, Missing photos, Verify Students, Product Gallery, Recognition + navbar tabs | 2 (Recognition card; More tab when tapped directly from home) | none | none | FAIL | Recognition: `API:- changed:false` (DEAD). More tab: `API:- changed:false`. Core flows wired: Today's classes→teacher/classes+attendance/roster+summary 200; Correction requests→teacher/corrections 200; Verify Students→teacher/verify-queue 200; Product Gallery→teacher/products 200. Real login data confirmed. |
| T2 | classes | Open Class ×2, Student List ×2, Take Attendance ×2, Verify Data ×2, Review Proof ×2, Proof PDF ×2 + navbar tabs | 3 (Class 6-B Take Attendance / Review Proof / Proof PDF — taps land on/overlap bottom navbar, no effect) | none | none | FAIL | Class 6-B buttons dead (centres y:812/854 overlap navbar y:764-844). Class 6-A fully wired: Open Class→teacher/students 200; Take Attendance→classes+attendance/roster+summary 200; Verify Data→teacher/verify-queue 200; Review Proof→screen change; Proof PDF→id-cards/class-pdf 200. |
| T3 | classdetail | All Students, Without Photo, Incomplete Data, Ready to Print, In Printing, Missing Fields Summary | 6 (ALL content buttons dead — screen opens but nothing works) | none | none | FAIL (P0-1 FIXED for reachability, content broken) | T3 now REACHABLE via Open Class (P0-1 fix confirmed). But: "0% Class 6-A 0 of 50 ID cards", all 5 status filters + Missing Fields Summary → `API:- changed:false`. Delivered/Missing Fields buttons off-screen (cy 884/943) unreachable. |
| T4 | datahome | Classes 2, Students 95 + navbar tabs | 0 functional ("Data Sections" header is decorative, dead-tap correctly flagged) | none | none | PASS | Classes 2 → screen change; Students 95 → screen change. GET /school/overview + teacher/classes + teacher/students 200 real. |
| T5 | students | Sort & filter | 0 functional, but CONTENT wrong: shows "No students in class 6-A" despite 95 assigned students | none | none | FAIL (data inconsistency) | Sort & filter→teacher/students 200. But roster empty while home says 95 assigned → scope/data mismatch. |
| T7 | attendance | 6-A selector, 6-B selector, Mark All Present, Mark All Absent, Reset, per-student P/A/L | 6-A selector DEAD; most per-student P/A/L dead (only first few respond) | none | none | FAIL | 6-B→attendance/roster+summary 200. 6-A selector→`API:- changed:false` (cannot take attendance for 6-A). Mark All Present/Absent→screen change (no API). P/A/L mostly dead. |
| T9 | verify | Prev, Next, Save, Review, student card (PRIYANSHU SHAKYA pending) | 0 functional screen-change, but Save/Review fire NO API | none | none | FAIL (persistence gap) | Verify queue loads (GET teacher/verify-queue 200). Prev/Next/Save/Review change the shown student but `API:-` → verification is NOT persisted to server. |
| T10 | proof | none (honest empty: "No proofs pending") | 0 | none | none | PASS | Honest empty state, user-friendly text, no fake data. |
| T11 | reprint | none (honest empty: "No reprint requests") | 0 | none | none | PASS | Honest empty "No reprint requests / No class-scoped reprint..." |
| T15 | timetable | Mon, Tue, Wed, Thu, Fri, class row | Mon dead; class row dead | none | none | PASS (P1: Mon dead, row dead) | GET /teacher/timetable 200 real rows (Hindi 08:30-09:15 Class 6-A). Tue/Wed/Thu/Fri day-chips change screen. |
| T20 | more | Product Gallery, Social & Recognition, Verify Students, Proof Review, Reprint Requests, Corrections, Timetable, Reports, Support, Receive cards, Notifications | 3 (Support, Receive cards, Notifications — all `API:- changed:false`) | none | none | FAIL | Product Gallery→teacher/products 200; Social&Recognition→teacher/social-cards 200; Verify→teacher/verify-queue 200; Reprint→teacher/reprint-queue 200; Corrections→teacher/corrections 200; Timetable→teacher/timetable 200; Reports→screen change. Support/Receive cards/Notifications dead. |
| T21 | products | none (honest empty: "No products yet") | 0 | none | none | PASS | Honest empty, no sample cards. |
| T23 | social | Story, Feed, Reel | 3 (all dead) | none | none | FAIL | "Recognition 0 cards", Shares —, Est. reach —, My classes —; Story/Feed/Reel all `API:- changed:false`. Honest-empty but non-interactive. |
| T26 | editprofile | — (UNREACHABLE) | — | Entire screen not reachable | none | FAIL / NOT_BUILT | Only entry is classdetail → Missing Fields Summary → Improve Now. Missing Fields button is off-screen (cy:943) and dead; dialog never opens → editprofile cannot be reached. |

Screens NOT reached / not fully audited (no real per-tap evidence): T6 student, T8 attdetail, T12 corrections, T13 reprintdetail, T14 corrdetail, T16 reports, T19 profile, T22 product, T24 addstudent, T25 cards (standalone). These are reported as NOT_REACHED — NOT marked DONE.

## Data field check (hardcoded/demo = FAIL)
- Home header shows `Mr. Rajesh Kumar`, `Munni Devi Adarsh Public School`, `Today's classes 6`, `Assigned students 95` — each arrived with a real `GET /teacher/home` / `GET /school/overview` 200. NOT hardcoded.
- Absent/empty fields render `—` (e.g. home stat `—`, classdetail proof `—`, attendance `Roll —`). No sample/demo values shown as real.
- C28 privacy fields render `—` honestly.

## Empty state text
- User-friendly: "No students in class 6-A.", "No proofs pending", "No reprint requests", "No products yet", "No cards sent to print yet". All honest, none fake.

## Click feedback (press feedback)
- Could not capture clipped-md5 press-feedback via CDP (flutter-web canvas press ripple not exposed to CDP Network/semantics). Not claimed as verified.

## Visual parity spot-check (structure/labels vs prototype)
- T3 classdetail UI matches prototype exactly (hero %, Total Students/Delivered/Pending, "Filter by Status", 6 filters, Missing Fields Summary) — labels/structure OK, but all buttons dead.
- More menu matches prototype labels (Product Gallery, Social & Recognition, Verify Students, Proof Review, Reprint Requests, Corrections, Timetable, Reports, Support, Receive cards, Notifications, Sign out).
- T1/T2 header area still exposes large merged semantics nodes (over-exposure) — see P1-1.

## P0 — BROKEN / DEAD FLOWS (real evidence)
Count: 7

| P0 | Issue | Evidence |
|----|-------|----------|
| P0-1 | T3 classdetail — screen opens (reachability fix confirmed) but ALL visible content buttons dead: 5 status filters + Missing Fields Summary | Fresh CDP tap: each → `API:- changed:false`. Delivered/Missing Fields off-screen (cy 884/943). |
| P0-2 | T26 editprofile — UNREACHABLE. Only entry (classdetail → Missing Fields → Improve Now) is dead/off-screen | Missing Fields Summary node at cy:943 (off viewport 844); click no-op; "Improve Now" dialog never opened; editprofile tree never loaded. |
| P0-3 | T1 home — Recognition (Share achievements) dead | Tap → `API:- changed:false`. (Contradicts prior matrix claim "teacher/social-cards 200 wired".) |
| P0-4 | T2 classes — Class 6-B Take Attendance / Review Proof / Proof PDF dead (tap coordinates overlap bottom navbar y:764-844) | 6-A equivalents wired; 6-B buttons at y:812/854 produce no API and no change. |
| P0-5 | T7 attendance — Class 6-A selector dead; most per-student P/A/L dead | 6-A → `API:- changed:false`; 6-B → roster+summary 200. P/A/L mostly dead (only first few students respond). |
| P0-6 | More menu — Support, Receive cards, Notifications all dead | Each → `API:- changed:false`. (Contradicts prior matrix marking T17/T18 DONE.) |
| P0-7 | T9 verify — Save Review / Prev / Next change the shown student but fire NO API | Verification is not persisted to server; `POST /teacher/students/:id/verify` never called. |

## P1 — VISUAL / DATA MISMATCHES (real evidence)
Count: 5

| P1 | Screen | Issue | Evidence |
|----|--------|-------|----------|
| P1-1 | home / classes | Merged header/text semantics nodes still exposed as tappable (over-exposure fix incomplete) | Semantics tree shows `T1 EdumID Teacher...` and `Only your assigned classes appear here` as large tappable blocks. |
| P1-2 | T5 students | "No students in class 6-A" shown despite 95 assigned students (data/scope inconsistency) | Home: `Assigned students 95`; Students screen: empty roster. |
| P1-3 | T3 classdetail | Filter cards show 0/0/0 and `0%` despite 50 total students; Delivered & Missing Fields buttons off-screen | `50 Total Students 0 Delivered 50 Pending` but `0%`; filter buttons dead/off-screen. |
| P1-4 | T2 classes | Class 6-B lower action buttons overlap bottom navbar (unreachable by tap) | Buttons at y:812/854 vs navbar y:764-844. |
| P1-5 | T9 verify | Action buttons navigate without any server write (visual change only, no persistence) | Prev/Next/Save/Review → screen change, `API:-`. |

## PROJECT_TRACKER status (updated ONLY with real evidence from this re-audit — no fake DONE)
Prior parity matrix (PROTOTYPE_PARITY_MATRIX.md) marks T3/T4/T5/T7/T8/T17/T18/T26 as "DONE-VERIFIED / 0 dead". THIS RE-AUDIT CONTRADICTS those claims with live CDP evidence. They must NOT be carried forward as DONE.

| Tracker row | Screen | Claimed status (matrix) | Real evidence this audit | Correct status |
|-------------|--------|-------------------------|--------------------------|----------------|
| Teacher T3 | Class detail | DONE-VERIFIED, "7 buttons 0 dead" | Reachable, but ALL 6 content buttons dead; Missing Fields off-screen | BLOCKED / FAIL (P0-1, P0-2) |
| Teacher T4 | Data home | DONE-VERIFIED, "7 buttons 0 dead" | Classes 2 + Students 95 wired; "Data Sections" header dead (decorative) | DONE-VERIFIED (core wired) |
| Teacher T5 | Students | DONE-VERIFIED, "6 buttons 0 dead" | "No students in class 6-A" despite 95 assigned | FAIL (P1-2 data mismatch) |
| Teacher T7 | Attendance | DONE, "11 buttons 0 dead" | 6-A selector dead; most P/A/L dead (33 dead taps) | FAIL (P0-5) |
| Teacher T8 | Verify students | DONE-VERIFIED, "24 buttons 0 dead" | Queue loads, but Save/Review fire NO API (not persisted) | FAIL (P0-7) |
| Teacher T17 | Support | DONE | DEAD on More menu (`API:- changed:false`) | FAIL (P0-6) |
| Teacher T18 | Notifications | DONE | DEAD on More menu (`API:- changed:false`) | FAIL (P0-6) |
| Teacher T26 | Edit profile | DONE | UNREACHABLE | NOT_BUILT / FAIL (P0-2) |
| Teacher T1 | Home | DONE-VERIFIED | Recognition dead; More tab dead-tap from home | FAIL (P0-3) |
| Teacher T2 | Classes | DONE-VERIFIED | Class 6-B buttons dead | FAIL (P0-4) |

## What is verified vs not verified (this session)
Verified (real CDP evidence): login; T1/T2/T3/T4/T5/T7/T9/T10/T11/T15/T20/T21/T23 per-tap API capture; T26 unreachability; data is real (no hardcoded demo); empty states honest.
Not verified: click-fidelity press-feedback md5 (not exposed to CDP); T6/T8/T12/T13/T14/T16/T19/T22/T24/T25 (not reached — NOT marked DONE).

## Final line
P0=7, P1=5, screens audited=14 (T1,T2,T3,T4,T5,T7,T9,T10,T11,T15,T20,T21,T23,T26): PASS=5 (T4, T10, T11, T15, T21) / FAIL=9 (T1, T2, T3, T5, T7, T9, T20, T23, T26). NOT_REACHED=10 (T6, T8, T12, T13, T14, T16, T19, T22, T24, T25).
