# Principal App — Screen Inventory (prototype ↔ app)

Authoritative source: `screenFor()` router in `principal_app_prototype.html` (49 distinct screens).
App coverage: `lib/principal/principal_app.dart` route map (44 routes) + `lib/auth_screens.dart`
/ `lib/login_screen.dart` (auth screens). **49/49 present, 0 missing.**

Legend — Wiring: LIVE = screen (or its host) calls `widget.api.*`; SAMPLE = honest sample/`PrData`
fallback (no endpoint or role-lacks-scope); PASSED = receives live data via constructor/callback.

| # | Prototype screen | App route → widget (file) | Wiring | Notes |
|---|---|---|---|---|
| 1 | principal | principal → PrincipalHomeScreen (home) | LIVE (via app.dart host) | home host aggregates schoolOverview + schoolStudents |
| 2 | projects | projects → ProjectsScreen (ops) | LIVE | |
| 3 | studio | studio → StudioScreen (studio) | SAMPLE/PASSED | design studio |
| 4 | datahome | datahome → DataHomeScreen (extras) | LIVE | |
| 5 | data | data → IdCardTrackerScreen (extras) | LIVE | ID-card tracking |
| 6 | classes | classes → ClassesScreen (members) | LIVE | schoolClasses |
| 7 | addclass | addclass → AddClassScreen (addclass) | LIVE | class CRUD + restore (policy) |
| 8 | student | student → StudentDetailScreen (extras) | LIVE | |
| 9 | attendance | attendance → AttendanceScreen (ops) | LIVE | |
| 10 | attalerts | attalerts → AttendanceAlertsScreen (addclass) | LIVE/SAMPLE | attalert config |
| 11 | attdetail | attdetail → AttDetailScreen (ops) | LIVE | |
| 12 | proofs | proofs → ProofsScreen (ops) | LIVE | schoolProofs |
| 13 | orders | orders → OrdersScreen (ops/vorder) | LIVE | clientOrders |
| 14 | delivery | delivery → DeliveryScreen (ops) | LIVE | clientShipments |
| 15 | reprints | reprints → ReprintsScreen (ops/vorder) | LIVE | reprintRequests |
| 16 | complaints | complaints → ComplaintsScreen (ops) | LIVE | schoolComplaints + status |
| 17 | notices | notices → NoticesScreen (ops) | LIVE | schoolNotices + createNotice |
| 18 | settings | settings → SettingsScreen (extras) | LIVE | settingsGet/Put |
| 19 | formset | formset → FormsetScreen (forms/vorder) | LIVE | forms |
| 20 | profile | profile → ProfileScreen (extras) | LIVE | schoolProfile |
| 21 | teachers | teachers → TeachersScreen (members) | LIVE | schoolTeachers + createTeacher |
| 22 | staff | staff → StaffScreen (members) | LIVE | schoolStaff + createStaff |
| 23 | transport | transport → TransportScreen (members) | LIVE | transportLocations |
| 24 | reports | reports → ReportsScreen + ReportDrill (members) | LIVE | schoolReports |
| 25 | products | products → ProductsScreen (vorder) | LIVE | catalog |
| 26 | product | product → ProductScreen (vorder) | LIVE | |
| 27 | pupdates | pupdates → PupdatesScreen (vorder) | LIVE | |
| 28 | social | social → SocialScreen (social) | SAMPLE | social feed/reel (no endpoint) |
| 29 | access | access → AccessScreen (access) | SAMPLE | RBAC/ABAC config UI |
| 30 | activity | activity → ActivityScreen (activity) | SAMPLE | activity/audit log |
| 31 | purchase | purchase → PurchaseScreen (vorder) | LIVE | |
| 32 | invoices | invoices → InvoicesScreen (vorder) | LIVE | clientInvoices |
| 33 | invoice | invoice → InvoiceScreen (vorder) | LIVE | |
| 34 | quotes | quotes → QuotesScreen (vorder) | LIVE | clientQuotes |
| 35 | quote | quote → QuoteScreen (vorder) | LIVE | |
| 36 | requests | requests → RequestsScreen (vorder) | LIVE | |
| 37 | newrequest | newrequest → NewRequestScreen (vorder) | LIVE | |
| 38 | newstudent | newstudent → NewStudentScreen (forms) | LIVE | createStudent |
| 39 | newteacher | newteacher → NewMemberScreen(teacher) (forms) | LIVE | createTeacher |
| 40 | newstaff | newstaff → NewMemberScreen(staff) (forms) | LIVE | createStaff |
| 41 | checkout | checkout → CheckoutScreen (vorder) | LIVE | |
| 42 | login | LoginScreen (auth) | LIVE | auth/login |
| 43 | forgot | ForgotScreen (auth) | LIVE | |
| 44 | otp | OtpScreen (auth) | LIVE | |
| 45 | resetpass | ResetPassScreen (auth) | LIVE | |
| 46 | signup | SignupScreen (auth) | LIVE | |
| 47 | signup-pending | SignupPendingScreen (auth) | LIVE | |
| 48 | credentials | CredentialsScreen (auth) | LIVE | |
| 49 | about | AboutScreen (auth) | LIVE | |

## Additional app screens (not in prototype router; reached by push)
- ReportDrillScreen (reports drill-down) — pushed from Reports.
- QrCodeScreen (`qrcode` route) — branded QR grid (`QrCodeScreen.qrGrid`).
- AssignClassTeacherScreen (`assignct`), ShareWebAppLinkScreen (`sharelink`).
- PrincipalRosterScreen / PrincipalStudentScreen (roster drill-downs).
- LiveTrackingScreen (`transport` GPS map, flutter_map).

## Drill-down coverage
Reports→ReportDrill ✓ · Attendance→AttDetail ✓ · Products/Invoices/Quotes→detail ✓ ·
Access→(RBAC/ABAC/Custom/Credentials/About sub-tabs) ✓ · auth chain Login→Forgot→OTP→ResetPass ✓
and Signup→SignupPending→Credentials ✓.

## Verdict (Stage A)
**49/49 prototype screens present; 0 missing.** ~38 screens live-wired, ~3 honest-sample
(social, access, activity — no client-scoped endpoint or UI-config screens), rest passed-data.
Remaining work = the 146 prototype `data-act` interactions (see BUTTON_INTERACTION_INVENTORY.md),
prototype UI compliance, and business-logic fidelity.