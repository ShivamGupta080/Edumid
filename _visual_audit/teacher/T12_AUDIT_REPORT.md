# EDUMID TEACHER AUDIT REPORT — T12 FINAL RE-AUDIT (bundle 5303987, build_exit=0)
================================================================================
Auditor: @edumid-auditor
Repo: D:/_edumid_main_all (branch feat/main-consolidated)
Build under audit: :8184 bundle 5303987 B (build_exit=0, served==disk, lan_baked=1, localhost_baked=0)
API: http://127.0.0.1:3000/api/v1 | CDP Edge: http://127.0.0.1:9222 | App: http://127.0.0.1:8184
Prototype (UI truth): http://127.0.0.1:8190/teacher_app_hermes.html (127.0.0.1 only)

NOTE — this report SUPERSEDES the earlier T12 content (previous "VERIFY ROUND" report for an
earlier build). The prior T12 content is preserved at `T12_AUDIT_REPORT.prev.md`. T10 is
UNTOUCHED (protected). No app code edited, no commit.

METHOD / HARNESS
- The requested `tap_check.cjs` / `nav_check.cjs` harness files do NOT exist anywhere in the
  repo or the Hermes profile (search returned 0 hits). A drop-in equivalent CDP harness was
  written and used, based on the proven login recipe
  (`C:/Users/shiva/AppData/Local/hermes/profiles/edumid-lead/cache/scratch/wire_probe.cjs`).
- Every run opened a FRESH tab (`PUT http://127.0.0.1:9222/json/new?about:blank`), enabled
  Page/Runtime/Network/DOM/Input, set 390x844, navigated to :8184, logged in with the proven
  recipe (real CDP click at field centre → `document.activeElement.select()` → `Input.insertText`
  → Sign in → wait 14s → re-enable `flt-semantics-placeholder`), then per tap: scroll-into-view
  (mouseWheel until centre y in 100..760), tap (mousePressed+mouseReleased), and captured
  `Network.requestWillBeSent`/`responseReceived` for `/api/v1/` + semantics diff.
- Demo creds: DEMO100 / teacher3231@demo.edumid / EdumidDemo@123.
- Evidence lines are the raw harness output: TARGET rect, API_CALLS_AFTER_TAP, SCREEN_CHANGED.

================================================================================
CONFIRMED P0 (5 of 6 — P0-4 now passing)
--------------------------------------------------------------------------------
1. P0-1 | T3 classdetail — 5 status filters + Delivered DEAD
   Buttons tested: All Students, Without Photo, Incomplete Data, Ready to Print,
   In Printing, Delivered, Missing Fields Summary.
   Dead taps: 6 — every status filter tap produced `API:- changed:false` (no /api/v1 call,
   no screen change), even after scroll-into-view (all at cy 420/492/563/634/705/752, all in zone).
   Missing Fields Summary (scrolled to cy533) → `API:-` but `SCREEN_CHANGED:true` (opens dialog
   "No students in this class yet." + Close).
   Verdict: CONFIRMED P0.
   Evidence:
   - TARGET rect: All Students cy=420 cx=195 [358x72]; Without Photo cy=492; Incomplete Data cy=563;
     Ready to Print cy=634; In Printing cy=705; Delivered cy=752 (all in 100..760 after scroll).
   - API_CALLS_AFTER_TAP: `API:-` (none) on all 6; Missing Fields Summary `API:-`.
   - SCREEN_CHANGED: false on all 6 filters; true only for Missing Fields (empty dialog).

2. P0-2 | T26 editprofile — UNREACHABLE (Missing Fields dialog empty; no "Improve Now")
   Entry: classdetail 6-A → Missing Fields Summary → "Improve Now".
   Result: Missing Fields Summary opens a dialog that contains ONLY "Missing Fields Summary"
   (cy80), "No students in this class yet." (cy434 [262x612]), and "Close" (cy780 cx295).
   There is NO "Improve Now" button and no student rows, so the editprofile path never opens.
   Root cause: the classdetail 6-A roster is EMPTY (0 students — see P1-3), so the dialog has
   nothing to improve. editprofile is unreachable.
   Verdict: CONFIRMED P0 (UNREACHABLE).
   Evidence:
   - TARGET rect: Missing Fields Summary mf node cy849 → scrolled to cy533 (in zone); dialog
     nodes: "No students in this class yet." [262x612] cy434; "Close" [63x32] cy780.
   - API_CALLS_AFTER_TAP: `API:-` (no API; empty state).
   - SCREEN_CHANGED: dialog opens but no editprofile; no "Improve Now" node exists.

3. P0-5 | T7 attendance — per-student P/A/L rows absent; Mark All has NO persistence
   Buttons tested: 6-A selector (cy188 cx56), 6-B selector, Mark All Present, Mark All Absent,
   Reset; per-student P/A/L rows.
   Findings:
   - 6-A selector tap → `API:- changed:false` (no-op; 6-A is the default-selected class and its
     roster/summary already loaded on screen open, so re-tapping is a no-op).
   - PER-STUDENT P/A/L ROWS ARE NOT PRESENT: the attendance screen semantics expose ONLY the
     summary (Present 0 / Absent 0 / Late 0 / Unmarked 50) and the Mark All buttons. Scrolling
     down reveals NO student rows at all (roster returns 50 unmarked, but no row is rendered
     or exposed). Individual P/A/L marking is impossible.
   - Mark All Present (cy554 cx96) → `API:-` but `SCREEN_CHANGED:true` (local UI change only,
     NO server write). Mark All Absent (cy554 cx261) → `API:-` but `SCREEN_CHANGED:true`.
     Neither fires any /attendance write.
   Verdict: CONFIRMED P0.
   Evidence:
   - TARGET rect: 6-A selector [79x44] cy188 cx56; Mark All Present [159x34] cy554 cx96;
     Mark All Absent [156x34] cy554 cx261; Reset [86x34] cy596.
   - API_CALLS_AFTER_TAP: 6-A selector `API:-`; Mark All Present/Absent `API:-`
     (no attendance POST/ PUT in whole session); attendance/roster + summary only on load.
   - SCREEN_CHANGED: false for 6-A; true for Mark All but without any API.

4. P0-6 | More menu — Support DEAD (Receive cards + Notifications now WIRED)
   Buttons tested: Support, Receive cards, Notifications (scrolled into view).
   - Support (scrolled to cy478 cx195 [326x64]) → `API:- changed:false` → DEAD (CONFIRMED).
   - Receive cards (cy552) → `GET /api/v1/teacher/students 200` + `SCREEN_CHANGED:true` → WIRED
     (this is a FALSE POSITIVE vs the earlier T12 claim that it was dead).
   - Notifications (cy626) → `GET /api/v1/teacher/notices 200`, `GET /api/v1/school/notices 200`,
     `GET /api/v1/teacher/notifications 200` + `SCREEN_CHANGED:true` → WIRED (FALSE POSITIVE).
   Verdict: CONFIRMED P0 (narrowed to Support only; 2 of 3 items now pass).
   Evidence:
   - TARGET rect: Support cy478; Receive cards cy552; Notifications cy626 (after scroll).
   - API_CALLS_AFTER_TAP: Support `API:-`; Receive cards teacher/students 200;
     Notifications notices+notifications 200.
   - SCREEN_CHANGED: false for Support; true for Receive cards + Notifications.

5. P0-7 | T9 verify — POST /teacher/students/:id/verify fires but returns 400 (NOT persisted)
   Buttons tested: Verify, Request Correction, Next Student (scrolled into view).
   - Verify (scrolled to cy452 cx195 [326x48]) → `POST /api/v1/teacher/students/
     8abcc1fe-27f4-4fe7-a512-1c579bff104d/verify` → **status 400** + OPTIONS 204;
     `SCREEN_CHANGED:false`. The verification write is attempted but the SERVER REJECTS it (400),
     so the student is NOT verified and the UI does not advance. NOT persisted → persistence gap.
   - Request Correction (cy508) → `POST /api/v1/corrections 201` (works).
   - Next Student (cy619) → `API:-` (local nav, no API needed) `SCREEN_CHANGED:true` (advances).
   Verdict: CONFIRMED P0 (persistence failure — server returns 400 on the verify write).
   Evidence:
   - TARGET rect: Verify cy452 [326x48]; Request Correction cy508; Next Student cy619.
   - API_CALLS_AFTER_TAP: Verify → `POST .../verify 400`; Request Correction → `POST /corrections 201`.
   - SCREEN_CHANGED: false after Verify (no advance); true after Next Student.

================================================================================
CONFIRMED P1 (3 of 5 — P1-2 and P1-4 now passing)
--------------------------------------------------------------------------------
1. P1-1 | home/classes over-exposed semantics
   The home header block "MK / Good evening / Mr. Rajesh Kumar / — / Munni Devi Adarsh Public
   School" and the Classes header "Assigned Classes / 2 classes / Only your assigned classes
   appear here (BR-046)" are exposed as FULL-SCREEN tappable semantics nodes ([390x844] /
   [390x708], cy422/cx195), i.e. non-action text is exposed as large tappable blocks. Fix:
   ExcludeSemantics/merge around non-action text nodes.
   Verdict: CONFIRMED P1 (visual-polish / a11y over-exposure; no functional blocker).
   Evidence: semantics dump HOME shows six [390x844] + [390x708] nodes whose text is the merged
   header; CLASSES shows the same pattern for the merged class-list header.

2. P1-3 | T3 classdetail — 0/0/0 + all filters "0" despite 95 students / 50 unmarked
   Classdetail 6-A renders "0 Total Students / 0 Delivered / 0 Pending", every status filter
   card shows "0" (All Students 0, Without Photo 0, Incomplete Data 0, Ready to Print 0,
   In Printing 0, Delivered 0), "Roster · 0 student(s)", "No students match this filter." —
   while home shows "95 Assigned students" (nav_dump), attendance shows "Unmarked 50", and the
   Data → Students screen shows "95 students" with a populated roster. The class-scoped
   classdetail roster returns 0 (a class-scope data bug) while other scopes return 50/95.
   Verdict: CONFIRMED P1 (class-scope data mismatch; the 0/0/0 is real, not a display bug).
   Evidence: classdetail stats node "0 Total Students 0 Delivered 0 Pending"; filters all "0";
   "Roster · 0 student(s)" vs Students screen "95 students" + attendance "Unmarked 50".

3. P1-5 | T9 verify no server write → SAME ROOT AS P0-7
   Verify button fires `POST /teacher/students/:id/verify` which returns 400 → NOT persisted.
   Same persistence gap as P0-7; the write is attempted but rejected (server 400), UI does not
   advance. Verdict: CONFIRMED P1 (same as P0-7; persistence fix needed).
   Evidence: same TARGET rect / API_CALLS_AFTER_TAP / SCREEN_CHANGED as P0-7.

================================================================================
FALSE POSITIVE (now passing — re-verified this run)
--------------------------------------------------------------------------------
- P0-4 | T2 classes 6-B navbar overlap → PASSES with scroll-into-view.
  Class 6-B "Take Attendance" at its natural position (114,804, over the navbar y764-844) gives
  `API:- changed:false` (a dead tap only at the natural position). AFTER scroll-into-view
  (114,578, in zone 100..760) the SAME button fires `GET /teacher/classes 200` +
  `GET /attendance/roster/7b38376c-... 200` + `GET /attendance/summary?... 200` and
  `SCREEN_CHANGED:true` — i.e. it is fully reachable and wired. 6-A "Take Attendance"
  (114,442) also works. Per the audit's mandatory scroll-into-view rule, 6-B is NOT dead;
  the overlap only bites a tap made without scrolling. → FALSE POSITIVE (minor UX/layout note:
  natural-position overlap, but scroll-into-view resolves it).
- P1-4 | T2 classes 6-B navbar overlap → SAME AS P0-4 → FALSE POSITIVE.
- P1-2 | T5 students "No students in class 6-A" despite 95 assigned → PASSES.
  Data → Students screen renders "Student List / 95 students / Sort & filter" and a populated
  roster: PS PRIYANSHU SHAKYA (699 · 6-A · Roll — Verified), AL ALIYA (708 · 6-A · Verified),
  VS VISHNU SHUKLA (700 · 6-A · Verified), DS DEVANSH SHUKLA (701 · 6-A · Verified),
  AK AFJAL KHAN (702 · 6-A · Pending), VC VANSHIKA CHAUHAN (703 · 6-A · Pending),
  PR PRIYANSHI (704 · 6-A · Pending), SI SIDDI (705 · 6-A · Pending), AK ANAS KHAN (706 · 6-A · Pending),
  SU SUNDARI (707 · 6-A · Pending), JA JAINAV (709 · 6-A · Pending), etc. → the Students screen
  is NOT empty; 95 students are shown with real data. → FALSE POSITIVE.
  (The classdetail roster still returns 0 — see P1-3 — but the Students screen itself is fine.)
- P0-6 part: Receive cards + Notifications now WIRED (see P0-6 above) — partial false positive.

================================================================================
UNREACHABLE
--------------------------------------------------------------------------------
- T26 editprofile (P0-2): the only entry path (classdetail → Missing Fields Summary →
  "Improve Now") cannot be reached because the Missing Fields dialog is EMPTY — it shows only
  "No students in this class yet." + Close, with no student rows and no "Improve Now" button.
  The underlying cause is the empty classdetail 6-A roster (P1-3). This is a functional block,
  not a scope exclusion; it needs the class roster data fix before editprofile can be reached.

================================================================================
TABLE: screen | buttons tested | dead taps | missing | extra | verdict | evidence
--------------------------------------------------------------------------------
| Screen | Buttons Tested | Dead Taps | Missing vs Proto | Extra vs Proto | Verdict | Evidence |
|--------|----------------|-----------|------------------|--------------|---------|----------|
| T3 classdetail | All Students, Without Photo, Incomplete Data, Ready to Print, In Printing, Delivered, Missing Fields Summary | 6 (all status filters) | Filter taps produce no API/change; Missing Fields dialog empty (no Improve Now) | none | CONFIRMED P0 (P0-1) | TARGET: filters cy420-752 all in zone; API: all `API:- changed:false`; SCREEN: no change; Missing Fields dialog = "No students in this class yet." + Close |
| T26 editprofile | Missing Fields Summary → Improve Now | UNREACHABLE | No "Improve Now" node; dialog empty (0 students) | none | CONFIRMED P0 (UNREACHABLE, P0-2) | TARGET: Missing Fields cy849→cy533; dialog "No students in this class yet." [262x612]; Close cy780; no Improve Now |
| T2 classes | Open Class, Student List, Take Attendance, Verify Data, Review Proof, Proof PDF (6-A + 6-B) | 0 (with scroll-into-view) | 6-B buttons overlap navbar ONLY at natural position; scroll-into-view resolves | none | FALSE POSITIVE (P0-4 / P1-4) | TARGET: 6-B TA natural (114,804) → `API:-`; after scroll (114,578) → teacher/classes 200 + attendance/roster 200 + summary 200 + SCREEN_CHANGED true |
| T7 attendance | 6-A selector, 6-B selector, Mark All Present, Mark All Absent, Reset, per-student P/A/L | per-student rows absent; Mark All no API | Per-student P/A/L rows NOT rendered/exposed; Mark All no server write | none | CONFIRMED P0 (P0-5) | TARGET: 6-A selector cy188 `API:-`; summary "Unmarked 50" + Mark All cy554; scroll reveals no student rows; Mark All Present/Absent `API:-` but CHANGED true (no /attendance write) |
| More menu | Support, Receive cards, Notifications | 1 (Support) | Support dead `API:- changed:false` | Receive cards + Notifications now wired (false positive) | CONFIRMED P0 (P0-6, narrowed) | TARGET: Support cy478 `API:-`; Receive cards cy552 teacher/students 200; Notifications cy626 notices+notifications 200 |
| T9 verify | Verify, Request Correction, Next Student | Verify → POST /verify 400 (not persisted) | Verification write rejected (400) | Request Correction works (201) | CONFIRMED P0 (P0-7 / P1-5) | TARGET: Verify cy452 → `POST .../verify 400`; Request Correction cy508 → `POST /corrections 201`; Next Student cy619 → `API:-` CHANGED true |
| T5 students | Data → Students | 0 (data present) | none | 95 students shown (not empty) | FALSE POSITIVE (P1-2) | TARGET: "Student List / 95 students / Sort & filter"; roster: PRIYANSHU SHAKYA 699 6-A Verified, ALIYA 708, VISHNU SHUKLA 700, DEVANSH SHUKLA 701, AFJAL KHAN 702 Pending, ... |
| T1 home | N/A (semantics over-exposure) | N/A | merged header text exposed as full-screen tappable nodes | none | CONFIRMED P1 (P1-1) | Evidence: HOME header "MK Good evening Mr. Rajesh Kumar — Munni Devi..." as [390x844]/[390x708] nodes |

================================================================================
SUMMARY
--------------------------------------------------------------------------------
CONFIRMED P0: 5 — P0-1 (classdetail filters dead), P0-2 (editprofile UNREACHABLE — empty Missing
  Fields dialog), P0-5 (attendance per-student rows absent + Mark All no persistence), P0-6
  (Support dead; Receive cards + Notifications now pass), P0-7 (verify POST → 400, not persisted).
FALSE POSITIVE P0: 1 — P0-4 (6-B buttons work after scroll-into-view; natural-position overlap only).
CONFIRMED P1: 3 — P1-1 (over-exposed semantics), P1-3 (classdetail 0/0/0 + all filters 0 despite
  95 students / 50 unmarked), P1-5 (verify no server write — same as P0-7).
FALSE POSITIVE P1: 2 — P1-2 (Students screen shows 95 with data, not empty), P1-4 (same as P0-4).
UNREACHABLE: 1 — T26 editprofile (P0-2) — empty Missing Fields dialog; no "Improve Now".

P0 COUNT: 5 confirmed + 1 false positive (P0-4)
P1 COUNT: 3 confirmed + 2 false positive (P1-2, P1-4)
SCREENS: T2 classes PASS (P0-4/P1-4 now passing), T5 students PASS (P1-2 now passing);
  T3 classdetail FAIL, T7 attendance FAIL, T9 verify FAIL, More menu FAIL (Support), T26 editprofile
  NOT_REACHED (UNREACHABLE), T1 home FAIL (visual-polish P1-1).

NET CHANGES vs the earlier T12 report (bundle different):
- P0-4 / P1-4 (6-B navbar overlap): earlier CONFIRMED P0/P1 → now FALSE POSITIVE (works with
  scroll-into-view; only natural-position tap is over the navbar).
- P1-2 (students empty): earlier CONFIRMED P1 → now FALSE POSITIVE (95 students shown).
- P0-6 (More menu): earlier 3 dead → now only Support dead; Receive cards + Notifications wired.
- P0-7 / P1-5 (verify): mechanism changed — earlier "POST never called" → now "POST called but
  returns 400" (still NOT persisted).
- New finding: Mark All Present/Absent in attendance change UI but fire NO /attendance API (no
  persistence) — part of P0-5.

================================================================================
Final line: P0 count = 5 (confirmed) + 1 (false positive), P1 count = 3 (confirmed) + 2 (false
positive); screens PASS = 2 (T2 classes, T5 students), FAIL = 5 (T3 classdetail, T7 attendance,
T9 verify, More menu, T1 home), NOT_REACHED = 1 (T26 editprofile).
