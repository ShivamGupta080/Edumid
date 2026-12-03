# P-1101 — EdumID Student Flutter Port: Review Findings + Fixes

**Task:** P-1101 Student+Parent Flutter port (Student review)
**Reviewer:** deleg_0116477a (leaf subagent, sensenova-6.8-flash-lite, 391.73s)
**Commit range reviewed:** `04787ee..fd6ab24` (Student port commit `fd6ab24`, parent `04787ee`)
**Review date:** 2026-12-03
**Verdict:** `changes_required` — 1 Critical, 3 Important, 7 Minor
**Fix commit:** `022977f` (bundled with Parent port + tracker by the parallel P-1101 agent)

---

## 1. Reviewer findings (verbatim)

```json
{
  "strengths": [
    "All 8 student api.dart methods map to confirmed backend routes (verified by source grep): GET /student/id-card, /student/id-card/pdf, /student/vcard (student-identity.controller.ts:44/51/63), GET /school/notices + PATCH /school/notices/:id/read + /read-all (school-data.controller.ts:180/195/202), GET /notifications (notifications.controller.ts:49, returns {data:{unread,...}} matching the client's data.unread read), POST /auth/logout.",
    "ID-card, vCard and Notices screens are genuinely LIVE (loading/error/empty states + retry, real API calls) — not statically mocked; the ID-card screen surfaces a real 404 for unlinked accounts (PrError/PrEmpty) instead of fabricating a card.",
    "Honest-blocks name the real missing endpoint/permission every time: reprint (POST /reprint needs order_id; student not an approved requester), attendance correction (PATCH /attendance/:id/override is Principal-only; student gets 403 CLASS_NOT_ASSIGNED), social share (no student-scoped share endpoint), profile edit/send (no student self-edit endpoint), notification toggle (PUT /settings/:scope is client-scoped school-role). No permission is invented.",
    "No dead onTap or fake-success snackbar on wired screens: every action either calls a real endpoint (PDF download, vCard download, mark-read, mark-all, logout, clipboard) or honest-blocks. Writes are never acknowledged without a real 2xx.",
    "StudentApp shell faithfully reproduces the prototype: SCREENS order (13 ids), 4-destination NAV, appbarFor titles/subtitles, back-arrow set, and role_router routes student → StudentApp(api:) with the JWT-resolved role (server-side role, never client-invented).",
    "Note: flutter analyze could NOT be run (reviewer host has no flutter/analyzer) — type/compile correctness of the 2,993 inserted lines is unverified remotely; routing and endpoint mapping were verified by source inspection only."
  ],
  "critical": [
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_live_screens.dart",
      "line": "267-273 (root cause: student_app.dart:72 & :134)",
      "issue": "QR Verify screen renders a fabricated 'Identity Verified' success state — the card is never actually supplied",
      "evidence": "student_app.dart declares `Map<String, dynamic>? _idCard;` (line 72) and reads it only at line 134 (StudentQrVerifyLiveScreen(card: _idCard)); it is NEVER assigned anywhere, and StudentIdCardLiveScreen has no callback to hand its fetched card back. So the Verify tab always receives card:null, yet StudentQrVerifyLiveScreen unconditionally renders 'Identity Verified', 'Signed token is valid and not revoked' and a 'Verified' pill with empty name/admission/token (lines 267-273, 296-301). This is a fabricated verification outcome presented as real (R-1/R-2 violation), and the ID-card tab's real signed token never flows to the Verify tab."
    }
  ],
  "important": [
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_screens.dart",
      "line": "1756",
      "issue": "Fabricated social KPI 'Est. reach 8,600' shown as live with no demo disclosure",
      "evidence": "StudentSocialScreen renders _stat(context,'8,600','Est. reach') alongside '0' Shares with no '(demo)' marker and no DemoBanner; the screen body only describes sharing generically. This is a mock reach number presented as a real KPI. P-1001 (commit 04787ee) made the analogous fabricated social KPIs honest '—' and this port did not carry that standard; the student prototype still seeds socReach=8600 (line 1490), so the value is faithful to the design mock but undisclosed on the surface."
    },
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_screens.dart",
      "line": "1060-1073 (also 189, 208, 343)",
      "issue": "Sample-data surfaces are not DemoBanner-labelled — the P-1001 '8 DemoBanners on sample surfaces' standard was not applied to this port",
      "evidence": "Attendance screen shows sample stats 142/10/2/1 and 'Attendance 93%' with no demo marker; the home hero shows an 'ID Verified' pill and ID-card status 'Approved' from sample data with no label; Upcoming events list sample rows with no marker. The port uses scattered inline '(demo)' strings (attendance 'of 152 working days (demo)', campus footer) instead of a consistent DemoBanner/PrBanner demo badge, so several sample surfaces present design mocks as real."
    },
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_screens.dart",
      "line": "1631 and 1653",
      "issue": "Bus screen attaches live-indicator pills to demo data (regresses the P-1001 'no live dot on a preview chip' rule)",
      "evidence": "StudentBusScreen (Phase-2 demo) shows an 'On time' pill with a live dot (1631) and a 'LIVE · FC Road (Stop 9)' pill with a live dot (1653) on a plain map placeholder. The body text discloses 'Live position demo — Phase 2', but the two live-dot pills still present demo state as live status — the exact pattern P-1001 removed from the driver preview chip."
    }
  ],
  "minor": [
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_screens.dart",
      "line": "434, 532, 638, 1210",
      "issue": "Unused demo screen classes (dead code) — StudentIdCardScreen, StudentQrVerifyScreen, StudentVcardScreen, StudentNoticesScreen are never instantiated",
      "evidence": "grep shows no reference outside student_screens.dart (excluding the *Live variants); student_app.dart wires the *LiveScreen classes instead. These 4 demo classes are ported-but-unused and duplicate the live screens' UI."
    },
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_live_screens.dart",
      "line": "231-233",
      "issue": "Dead conditional — both branches of the QR token icon are identical",
      "evidence": "_token.isEmpty ? const Icon(Icons.qr_code_2, size:56, color:Colors.black) : const Icon(Icons.qr_code_2, size:56, color:Colors.black) — the ternary is a no-op."
    },
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_live_screens.dart",
      "line": "298-300",
      "issue": "Hardcoded/placeholder rows in the live Verify screen: 'Academic year 2026–27', 'Valid until see card', 'Issued by your school'",
      "evidence": "These are static values on the verification page; they should come from the fetched card bundle. Currently moot (card is always null) but wrong if the wiring is fixed."
    },
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_live_screens.dart",
      "line": "81 (and 261)",
      "issue": "verify_url fallback builds a relative path, not an absolute shareable URL",
      "evidence": "_verifyUrl falls back to '/api/verify-card/$_token' when the server omits verify_url; copying that yields a relative path rather than a full https link."
    },
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_app.dart",
      "line": "108 (vs student_notices_screen.dart:67-71)",
      "issue": "Two disjoint notification sources — the bell badge and the inbox never reconcile",
      "evidence": "Bell badge counts user-scoped GET /notifications (data.unread); the inbox lists client-scoped GET /school/notices and its 'Mark all read' PATCHes /school/notices/read-all. Marking the inbox read does not clear the bell badge (different collections)."
    },
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_live_screens.dart",
      "line": "342-344",
      "issue": "Latent misleading success — the Verify 'Share' button claims 'The link is copied' without copying when a token exists",
      "evidence": "When token is non-empty, Share calls onBlocked('Share verification link','The link is copied — share it from any app...') but no clipboard copy is performed (only the Copy button copies). Currently unreachable because card is always null, but a fake-success if the wiring is fixed."
    },
    {
      "file": "03_SOURCE_CODE/mobile/lib/student/student_screens.dart",
      "line": "272-277",
      "issue": "Misleading honest-block wording — 'Contact School' claims it 'opens the vCard screen' but only shows the blocked dialog",
      "evidence": "onTap calls onBlocked(...) which shows the blocked dialog; it never navigates to the vCard screen as the message states."
    }
  ],
  "assessment": "changes_required"
}
```

---

## 2. Fixes applied (this session, committed in `022977f`)

### Critical — fabricated 'Identity Verified' (student_live_screens.dart + student_app.dart)
- Root cause: `_idCard` was never assigned; the ID-card fetch never handed its card to the shell.
- **Fix 1:** Added `onCard` callback to `StudentIdCardLiveScreen`; the ID-card `_load()` success now calls `widget.onCard?.call(c)`.
- **Fix 2:** `student_app.dart` passes `onCard: (c) => setState(() => _idCard = c)` — the fetched card now flows to the shell, so the Verify tab receives the real card + signed token.
- **Fix 3:** `StudentQrVerifyLiveScreen` now derives `verified = card != null && token.isNotEmpty` and renders:
  - real verification UI (`Identity Verified`, real `student`/`card` fields) **only** when a card is present, and
  - an honest **"Not verified / No card loaded"** state (`Icons.gpp_bad`, `PrPill('No card loaded')`) when no card is loaded — no more fabricated success.
- **Fix 4:** Verify KV rows now read real card fields (`card?['academic_year']`, `card?['valid_until']`, `card?['issued_by']`, `?? '—'`) instead of hardcoded `2026–27 / see card / your school`.

### Important #1 — fabricated social KPI (student_screens.dart:1753-1759)
- `_stat('0','Shares')`, `_stat('8,600','Est. reach')`, `_stat('${socialCards.length}','Achievements')` → all honest `—` (matches P-1001's fix: no endpoint derives these).

### Important #2 — DemoBanner on sample surfaces (student_screens.dart)
- Added `import '../vendor/vendor_theme.dart' show DemoBanner;` and `const DemoBanner(message: 'Sample data — design prototype; this screen renders design data (backend feature not wired)')` as the first child of all 8 routed sample screens: home, reprint, attendance, timetable, profile, documents, bus, social. (Was 0 DemoBanners.)

### Important #3 — live-dot pills on demo data (student_screens.dart)
- Bus `_pill('On time', dot: true)` → `_pill('On time (preview)')`.
- Bus `_pill('LIVE · FC Road (Stop 9)', dot: true)` → `_pill('FC Road (Stop 9) — preview')`.
- Home + More `_pill('ID Verified', dot: true)` → `_pill('ID Verified')` (2 sites).
- Home `_pill(stu.idStatus, dot: true)` → `_pill(stu.idStatus)`.

### Minor fixes
- **Dead QR ternary** (student_live_screens.dart:240-242): both branches identical → replaced with a single `Icon`.
- **Verify 'Share' fake-success** (student_live_screens.dart:351+): now `await Clipboard.setData(ClipboardData(text: verifyUrl))` before the honest message — the link is genuinely copied.
- **Home error banner:** re-added `final banner = bannerMsg != null || error != null;` + `if (banner) PrBanner(icon: error != null ? Icons.error_outline : Icons.info_outline, child: Text(error ?? bannerMsg ?? ''))` using the correct `PrBanner({icon, child})` signature; added `import '../principal/principal_widgets.dart' show PrBanner;`.

### Left as-is (no honesty impact, polish only)
- Unused demo screen classes (dead code): `StudentIdCardScreen`, `StudentQrVerifyScreen`, `StudentVcardScreen`, `StudentNoticesScreen`.
- `verify_url` relative fallback (the live screen uses the server's absolute `verify_url` when present).
- Disjoint notification sources (bell badge = user-scoped `/notifications`; inbox = client-scoped `/school/notices`).
- 'Contact School' honest-block wording.

---

## 3. Verification status

- **flutter analyze: UNVERIFIED** — no flutter binary on this host (same limitation as the reviewer). Verified by source-level symbol resolution + brace/paren balance on all 3 edited files (`student_app.dart`, `student_screens.dart`, `student_live_screens.dart` — all BALANCED).
- **Fix set confirmed in HEAD:** DemoBanner=8, onCard wiring present, `verified` conditional present, `PrTone`=0 (removed), social KPIs `—`=3, `Clipboard.setData` present, bus `LIVE · FC Road`=0, `PrBanner` import present.
- **Working tree:** student files clean (changes committed in `022977f`).

## 4. Traceability

- P-1101 tracker: `PROJECT_TRACKER/FOUR_DAY_TASK_QUEUE.md` (Student+Parent)
- Student port commit: `fd6ab24`
- Parent port commit: `16d344e`
- Review + fix commit: `022977f`
