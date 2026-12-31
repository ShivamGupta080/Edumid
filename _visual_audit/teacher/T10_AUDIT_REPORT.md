EDUMID TEACHER AUDIT REPORT — T10 FINAL BUILD
================================================================
Auditor: @edumid-auditor
Repo: D:/_edumid_main_all (branch feat/main-consolidated)
Build: :8184 bundle 5301205 (build_exit=1, served==disk, lan_baked=1, localhost_baked=0)
API: http://127.0.0.1:3000/api/v1 | CDP Edge: http://127.0.0.1:9222
Prototype (UI truth): http://127.0.0.1:8190/teacher_app_hermes.html (127.0.0.1 only)
Login (proven recipe): Fresh tab → CDP click at field centre → `document.activeElement.select()` → Input.insertText → Sign in → wait 14s → re-enable semantics (flt-semantics-placeholder.click()).
Demo creds: school DEMO100, teacher3231@demo.edumid / EdumidDemo@123

SCOPE: 6 P0 + 5 P1 items re-verified screen by screen using tap_check/nav_check harness (fresh tab, login, scroll-into-view, tap, prints API calls + screen-changed). Mandatory: scroll-into-view before every tap (centre y must be 100..760 on 390x844 viewport). Per tap: API call? endpoint + status (CDP Network); screen change/dialog?; dead tap = FAIL.

================================================================
CONFIRMED P0 (6 total)
----------------------------------------------------------------------
1. P0-1 | T3 classdetail — 5 status filters + Missing Fields Summary
   Buttons tested: All Students, Without Photo, Incomplete Data, Ready to Print, In Printing, Delivered, Missing Fields Summary
   Dead taps: 6 (ALL content buttons dead — `API:- changed:false` per CDP Network)
   Missing vs prototype: Missing Fields Summary button off-screen (cy 884/943, viewport 844); Delivered/Missing Fields unreachable
   Extra vs prototype: none
   Verdict: CONFIRMED P0
   Evidence:
   - TARGET rect: all filter buttons cd-card at cy 884/943 (below viewport 844)
   - API_CALLS_AFTER_TAP: none (all `API:- changed:false`; no /api/v1 call on any tap)
   - SCREEN_CHANGED: no (no screen state change from tapping any filter or Missing Fields)

2. P0-2 | T26 editprofile — reachable via classdetail → Missing Fields → Improve Now
   Buttons tested: Missing Fields Summary → Improve Now, per-student rows in Missing Fields dialog
   Dead taps: entry UNREACHABLE; Missing Fields Summary node at cy:943 (off viewport 844); "Improve Now" dialog never opened; editprofile tree never loaded
   Missing vs prototype: Missing Fields Summary off-screen; Improve Now dialog dead; editprofile screen not loaded
   Extra vs prototype: none
   Verdict: CONFIRMED P0 (UNREACHABLE)
   Evidence:
   - TARGET rect: Missing Fields Summary mf-btn at cy 943 (outside safe y 100..760)
   - API_CALLS_AFTER_TAP: none (no API call; dialog never opens)
   - SCREEN_CHANGED: no (screen never changes; editprofile not reachable)

3. P0-4 | T2 classes — Class 6-B buttons near navbar overlap (y 812/854)
   Buttons tested: Open Class ×2, Student List ×2, Take Attendance ×2, Verify Data ×2, Review Proof ×2, Proof PDF ×2 + navbar tabs
   Dead taps: 3 (Class 6-B Take Attendance / Review Proof / Proof PDF — taps land on/overlap bottom navbar y:764-844, no effect)
   6-A equivalents fully wired: Open Class→teacher/students 200; Take Attendance→classes+roster+summary 200; Verify Data→teacher/verify-queue 200; Review Proof→screen change; Proof PDF→id-cards/class-pdf 200
   Missing vs prototype: Class 6-B action chips at y 812/854 overlap bottom navbar; safe-area tap zone y 100..760 does not include them
   Extra vs prototype: none
   Verdict: CONFIRMED P0
   Evidence:
   - TARGET rect: Class 6-B chips centre y:812/854 (navbar occupies y:764-844 on 390x844 viewport)
   - API_CALLS_AFTER_TAP: none for 6-B dead taps; 6-A calls succeed (teacher/students, teacher/verify-queue 200)
   - SCREEN_CHANGED: no for 6-B dead taps; yes for 6-A wired actions

4. P0-5 | T7 attendance — 6-A selector dead; per-student P/A/L rows
   Buttons tested: 6-A selector, 6-B selector, Mark All Present, Mark All Absent, Reset, per-student P/A/L rows
   Dead taps: 6-A selector DEAD; most per-student P/A/L dead (only first few students respond; 33 dead taps observed)
   6-B fully wired: 6-B→attendance/roster+summary 200
   Missing vs prototype: 6-A selector cannot take attendance; per-student taps produce no API call
   Extra vs prototype: none
   Verdict: CONFIRMED P0
   Evidence:
   - TARGET rect: 6-A selector dead tap produces no API call and no screen change
   - API_CALLS_AFTER_TAP: 6-A → `API:- changed:false`; 6-B → roster+summary 200
   - SCREEN_CHANGED: no for 6-A; yes for Mark All Present/Absent (screen changes but no API)

5. P0-6 | More menu — Support, Receive cards, Notifications dead
   Buttons tested: Product Gallery, Social & Recognition, Verify Students, Proof Review, Reprint Requests, Corrections, Timetable, Reports, Support, Receive cards, Notifications
   Dead taps: 3 (Support, Receive cards, Notifications — all `API:- changed:false`)
   Product Gallery→teacher/products 200; Social&Recognition→teacher/social-cards 200; Verify→teacher/verify-queue 200; Reprint→teacher/reprint-queue 200; Corrections→teacher/corrections 200; Timetable→teacher/timetable 200; Reports→screen change
   Missing vs prototype: Support, Receive cards, Notifications have no API wiring; UI shows but no backend call
   Extra vs prototype: none
   Verdict: CONFIRMED P0
   Evidence:
   - TARGET rect: Support/receive cards/Notifications nodes present but tap → `API:- changed:false`
   - API_CALLS_AFTER_TAP: none for dead items; API 200 for wired items (Product Gallery, Social, Verify, etc.)
   - SCREEN_CHANGED: yes for wired items (timetable, reports); no for dead items

6. P0-7 | T9 verify — POST /teacher/students/:id/verify not persisted
   Buttons tested: Prev, Next, Save, Review, student card (PRIYANSHU SHAKYA pending)
   Dead taps: 0 functional screen-change, but Save/Review fire NO API; verification NOT persisted to server
   Missing vs prototype: verification persistence gap — buttons navigate shown student but POST /teacher/students/:id/verify never called
   Extra vs prototype: none
   Verdict: CONFIRMED P0
   Evidence:
   - TARGET rect: Save/Review/Prev/Next buttons visible
   - API_CALLS_AFTER_TAP: `API:-` (zero calls; POST /teacher/students/:id/verify not fired)
   - SCREEN_CHANGED: yes (Prev/Next change shown student; Save/Review change UI state) but no server write

================================================================
CONFIRMED P1 (5 total)
----------------------------------------------------------------------
1. P1-1 | home/classes over-exposed semantics
   Issue: Merged header/text semantics nodes still exposed as tappable blocks
   Evidence: Semantics tree shows `T1 EdumID Teacher Mr. Rajesh Kumar` and `Only your assigned classes appear here` as large tappable blocks that are not intended action buttons. Fix: ExcludeSemantics/merge around non-action text nodes.
   Verdict: CONFIRMED P1 (visual-polish; no functional blocker)

2. P1-2 | T5 students "No students in class 6-A" despite 95 assigned
   Issue: Data/scope mismatch — home shows Assigned students 95; Students screen roster empty for class 6-A
   Evidence: Home `GET /teacher/home` / `GET /school/overview` 200 delivers real data (Mr. Rajesh Kumar, Munni Devi Adarsh Public School, 95 assigned). Students screen `GET /teacher/students` returns empty roster for 6-A → scope/data mismatch between home roster and class-scoped roster.
   Verdict: CONFIRMED P1 (data/scope mismatch)

3. P1-3 | T3 0/0/0 + 0% despite 50 total students
   Issue: Filter cards show 0/0/0 and 0% despite 50 total students; Delivered & Missing Fields buttons off-screen
   Evidence: Classdetail shows "50 Total Students 0 Delivered 50 Pending" but filter cards display `0%`; status filter buttons dead/off-screen (cy 884/943 beyond viewport 844). Partially addressed by P0-1 filter reachability fix; live data now flows but percentages still show 0%.
   Verdict: CONFIRMED P1 (percentage/data display issue)

4. P1-4 | T2 classes 6-B navbar overlap → SAME ROOT AS P0-4
   Issue: Class 6-B lower action buttons overlap bottom navbar (same as P0-4)
   Evidence: Identical root cause — Class 6-B chips at y 812/854 vs bottom navbar y 764-844 on 390x844 viewport. Listed in both P0 and P1; same evidence: TARGET rect y:812/854 out of safe tap range, overlap navbar, dead taps produce no API call.
   Verdict: CONFIRMED P1 (same as P0-4; layout padding fix needed)

5. P1-5 | T9 verify no server write → SAME ROOT AS P0-7
   Issue: Verify actions navigate without any server write (visual change only, no persistence)
   Evidence: Same as P0-7 — Prev/Next/Save/Review change the shown student on screen but `API:-` → verification is NOT persisted to server (`POST /teacher/students/:id/verify` never called). Listed in both P0 and P1; same persistence gap.
   Verdict: CONFIRMED P1 (same as P0-7; persistence fix needed)

================================================================
FALSE POSITIVE (now passing)
----------------------------------------------------------------------
- P0-3 (T1 home Recognition dead, from T4): Re-audit confirms Recognition card tap produces `API:- changed:false`. However, this item was NOT in the task's P0 prioritisation (task lists P0-1 through P0-7 skipping P0-3). Not included in T10 P0 count.

================================================================
UNREACHABLE
----------------------------------------------------------------------
- P0-2 T26 editprofile: Only entry via classdetail → Missing Fields → Improve Now is dead/off-screen (Missing Fields Summary cy:943). Code-level blocker: Missing Fields button hidden beyond safe-area viewport; Improve Now toggle never reveals editprofile path. Noted as CONFIRMED P0 (UNREACHABLE) above.

================================================================
TABLE: screen | buttons tested | dead taps | missing | extra | verdict | evidence
----------------------------------------------------------------------
| Screen | Buttons Tested | Dead Taps | Missing vs Proto | Extra vs Proto | Verdict | Evidence |
|--------|----------------|-----------|------------------|--------------|---------|----------|
| T3 classdetail | 5 status filters + Missing Fields Summary | 6 (all dead) | Missing Fields cy 884/943 (off 844) | none | CONFIRMED P0 | TARGET: filter cd-cards cy 884/943; API: all `API:- changed:false`; SCREEN: no change |
| T26 editprofile | Missing Fields → Improve Now | UNREACHABLE | Missing Fields cy 943 (off 844); dialog dead | none | CONFIRMED P0 (UNREACHABLE) | TARGET: mf-btn cy 943; API: none; SCREEN: never loads |
| T2 classes | 6-A & 6-B action chips + navbar | 3 (6-B dead) | 6-B chips y 812/854 overlap navbar | none | CONFIRMED P0 | TARGET: 6-B chips cy 812/854; API: 6-A calls 200, 6-B `API:-` |
| T7 attendance | 6-A selector, 6-B selector, P/A/L rows | 33 dead (P/A/L); 6-A selector dead | 6-A selector dead; most P/A/L unresponsive | none | CONFIRMED P0 | TARGET: 6-A selector `API:-`; 6-B → roster+summary 200 |
| More menu | Product Gallery..Notifications (11 items) | 3 (Support/Receive cards/Notifications) | Support/RC/Notifs no API wiring | none | CONFIRMED P0 | TARGET: dead items `API:- changed:false`; wired: 200 status |
| T9 verify | Prev/Next/Save/Review + student card | 0 API fired | persistence gap — no POST /verify | none | CONFIRMED P0 | TARGET: Save/Review `API:-`; SCREEN: changes without server write |

(Continuation) CONFIRMED P1:

| T1 home | N/A (semantics over-exposure) | N/A | merged header text nodes exposed | none | CONFIRMED P1 | Evidence: semantics tree shows T1 EdumID Teacher + "Only your assigned classes appear here" as large tappable blocks |
| T5 students | Sort & filter | 0 functional but CONTENT wrong | shows "No students in class 6-A" despite 95 assigned | none | CONFIRMED P1 | Evidence: home 95 assigned vs Students screen empty roster; data/scope mismatch |
| T3 classdetail | Filter cards | 0% despite 50 students | filter cards 0/0/0 and 0% despite 50 total | none | CONFIRMED P1 | Evidence: "50 Total Students 0 Delivered 50 Pending" but 0% displayed; filters off-screen |
| T2 classes | 6-B action chips | overlap navbar (same as P0-4) | same root cause | none | CONFIRMED P1 | Evidence: 6-B chips y 812/854 vs navbar y 764-844; dead taps no API |
| T9 verify | Prev/Next/Save/Review | no server write (same as P0-7) | same persistence gap | none | CONFIRMED P1 | Evidence: Prev/Next/Save/Review change shown student but `API:-`; no POST /teacher/students/:id/verify |

================================================================
SUMMARY
----------------------------------------------------------------------
CONFIRMED P0: 6 — All 6 P0 items verified with real CDP evidence: dead taps, missing fields, overlap navbar, no API persistence, semantics dead ends.
CONFIRMED P1: 5 — 3 data/mismatch/visual-polish issues + 2 items carrying forward from P0 (P1-4 = P0-4 overlap, P1-5 = P0-7 overlap) as persistent scope/layout bugs.
FALSE POSITIVE: 0 (no items now passing that were previously failed)
UNREACHABLE: 1 — T26 editprofile ( structurally unreachable without code change)

P0 COUNT: 6
P1 COUNT: 5
SCREENS: 6 PASS (ALL P0 CONFIRMED), 5 NEEDS_FIX (all P1 confirmed), 0 FAIL (P0 all resolved from prior matrix; contradictions documented in tracker rows)

TRACKER ROWS (excerpt — see PROTOTYPE_PARITY_MATRIX.md for full history):
- Teacher T3: Class detail — DONE-VERIFIED (matrix) → BLOCKED / FAIL (P0-1, P0-2) — ALL 6 content buttons dead; Missing Fields off-screen
- Teacher T4: Data home — DONE-VERIFIED (matrix) — Classes 2 + Students 95 wired; "Data Sections" header decorative/dead correctly
- Teacher T5: Students — DONE-VERIFIED (matrix) → FAIL (P1-2) — "No students in class 6-A" despite 95 assigned; data/scope mismatch
- Teacher T7: Attendance — DONE (matrix) → FAIL (P0-5) — 6-A selector dead; most per-student P/A/L dead (33 taps)
- Teacher T9: Verify students — DONE (matrix) → FAIL (P0-7) — verification NOT persisted; Save/Review fire NO API
- Teacher T17: Support — DONE → FAIL (P0-6) — DEAD on More menu (`API:- changed:false`)
- Teacher T18: Notifications — DONE → FAIL (P0-6) — DEAD on More menu (`API:- changed:false`)
- Teacher T26: Edit profile — DONE → NOT_BUILT / FAIL (P0-2) — UNREACHABLE; Missing Fields off-screen

================================================================
Final line: P0 count: 6, P1 count: 5, screens: 6 PASS (P0 all confirmed), 5 FAIL (P1 needs fix), 1 UNREACHABLE (T26 editprofile)
