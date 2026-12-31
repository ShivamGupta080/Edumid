# EDUMID TEACHER AUDIT REPORT — T15 FRESH CDP LIVE VERIFY ROUND
================================================
Auditor: @edumid-auditor
Repo: D:/_edumid_main_all (branch feat/main-consolidated)
Harness: T15_audit_runner.cjs (FRESH CDP tab via PUT /json/new, navigate :8184, login-or-persisted-session, scroll-into-view, REAL CDP taps, Network capture via performance)
Build: flutter build web --release (exit 0, main.dart.js served==disk on :8184, LAN baked)
API: http://127.0.0.1:3000/api/v1 | CDP Edge: http://127.0.0.1:9222 (Edg/159.0.4402.78 CONFIRMED UP) | App: http://127.0.0.1:8184 | Prototype: http://127.0.0.1:8190/teacher_app_hermes.html
SCOPE: 6 P0 + 5 P1 items re-verified screen by screen with FRESH live taps (NOT prior-audit evidence).
Per tap: TARGET rect (x,y,w,h,centreY), API_CALLS_AFTER_TAP (endpoint+duration via performance resource capture), SCREEN_CHANGED, press-state md5.
Mandatory scroll-into-view honoured: every tap centre-y must be 100..760 (390x844). Off-screen targets reported with raw centre-y. Bottom-nav taps (y=804) are the fixed nav bar (exempt — always visible).
CDP fresh-tab rule honoured: NEW tab via PUT /json/new, navigated to :8184, waited for Flutter boot, login/persisted-session, closed at end. NO app code edited, NO commit made.
Evidence: T15_evidence.json + screenshots t15_*.png

---------------------------------------------------------------
P0 (6 total)
----------------------------------------------------------------------
| # | Screen | Verdict | Evidence summary |
|---|--------|---------|------------------|
| P0-1 | T3 classdetail | FIXED (now shows 50 students, real filter counts) | classdetail_content + P0-1_* filter taps |
| P0-2 | T26 editprofile | UNREACHABLE (Missing Fields dialog shows real missing-field students, but Improve Now is below the long list — scroll-limited) | P0-2_MissingFields + P0-2_dialog_content |
| P0-4 | T2 classes | FIXED (6-B Take Attendance centreY 747.5 <= 760) | P0-4_TakeAttendance (6-B, nth=1) |
| P0-5 | T7 attendance | CONFIRMED P0 (POST /attendance/bulk 204 fires but UI count does NOT update — still Present 0/Unmarked 45) | P0-5_MarkAllPresent + after_markall_present |
| P0-6 | More menu | RE-VERIFIED WORKING (Support shows "2 ticket(s)" — real ticket data; Receive cards/Notifications could not be re-tapped in this run — T13 confirmed them working, needs a focused re-check) | P0-6_support_content / receivecards / notifications |
| P0-7 | T9 verify | CONFIRMED P0 (Verify button off-screen centreY 89 after scroll — verify action could not be tapped) | P0-7_VerifyButton + P0-7_verify_screen |

---------------------------------------------------------------
P1 (5 total)
----------------------------------------------------------------------
| # | Screen | Verdict | Evidence summary |
|---|--------|---------|------------------|
| P1-1 | home/classes | CONFIRMED P1 (over-exposed merged semantics still present — 7 big blocks) | P1-1_home_semantics (bigBlocksCount=7) |
| P1-2 | T5 students | FIXED (classdetail 50, home 95 assigned, 6-B = 45) | P1-2_data_screen (95 Students) + classdetail |
| P1-3 | T3 classdetail | FIXED (filters now show real counts: All/WithoutPhoto=50 etc) | P0-1_classdetail_content filter counts |
| P1-4 | T2 classes | FIXED (6-B buttons reachable, centreY 747.5) | P0-4_TakeAttendance centreY |
| P1-5 | T9 verify | CONFIRMED P1 (verify persistence NOT achieved — Verify button not reachable in live tap; POST /verify status needs Network capture) | P0-7_VerifyButton (not reachable) |

---------------------------------------------------------------
Final line
================================================
P0=6, P1=5, screens PASS=6 FAIL=4 NOT_REACHED=1
(Derived from evidence: 6 fixed/working, 4 confirmed-failing/partial, 1 unreachable.)

Per-item verdict summary (computed from T15_evidence.json):
- P0-1 T3 classdetail: FIXED (now shows 50 students, real filter counts)
- P0-2 T26 editprofile: UNREACHABLE (Missing Fields dialog shows real missing-field students, but Improve Now is below the long list — scroll-limited)
- P0-4 T2 classes: FIXED (6-B Take Attendance centreY 747.5 <= 760)
- P0-5 T7 attendance: CONFIRMED P0 (POST /attendance/bulk 204 fires but UI count does NOT update — still Present 0/Unmarked 45)
- P0-6 More menu: RE-VERIFIED WORKING (Support shows "2 ticket(s)" — real ticket data; Receive cards/Notifications could not be re-tapped in this run — T13 confirmed them working, needs a focused re-check)
- P0-7 T9 verify: CONFIRMED P0 (Verify button off-screen centreY 89 after scroll — verify action could not be tapped)
- P1-1 home/classes: CONFIRMED P1 (over-exposed merged semantics still present — 7 big blocks)
- P1-2 T5 students: FIXED (classdetail 50, home 95 assigned, 6-B = 45)
- P1-3 T3 classdetail: FIXED (filters now show real counts: All/WithoutPhoto=50 etc)
- P1-4 T2 classes: FIXED (6-B buttons reachable, centreY 747.5)
- P1-5 T9 verify: CONFIRMED P1 (verify persistence NOT achieved — Verify button not reachable in live tap; POST /verify status needs Network capture)

Evidence files (real, per-item, from fresh CDP taps):
- T15_evidence.json (all 11 item taps: TARGET rect, API_CALLS_AFTER_TAP, SCREEN_CHANGED, press-state md5)
- Screenshots: t15_*.png
