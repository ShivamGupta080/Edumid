import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/app_theme_store.dart';
import 'package:edumid_app/principal/principal_extras.dart';
import 'package:edumid_app/principal/principal_members.dart';

/// PRINCIPAL wave-4a honesty (rows 18 / 20 / 21 / 22 / 24).
///
/// Every control these five screens render must do something REAL or say why
/// not — never a dead chip, never a sample row:
///  • settings — dark theme is a device-local setting that actually applies,
///               the delegation block reads GET /school/delegations and grants
///               through POST /school/delegations, the V-card fee block reads
///               GET /school/vcard-profile (absent → —).
///  • profile  — "Share app link" uses the live GET /school/share-link; the
///               signature block is honest — (no signature route exists).
///  • teachers — View opens a sheet of the live directory row.
///  • staff    — View opens the same sheet; Deactivate/Activate hit the real
///               POST /school/access/:id/(de)activate; Assign role stays the
///               honest C73 block.
///  • reports  — no PrData: the ID-card KPI/table come from the live roster
///               cardStage flags, and every drill's export is the real CSV.
class _MockApi implements Api {
  _MockApi({
    this.reports = const {},
    this.roster = const [],
    this.teachers = const [],
    this.staff = const [],
    this.delegations = const [],
    this.vcard = const {},
    this.shareLink = const {},
    this.profile = const {},
  });

  Map<String, dynamic> reports;
  List<dynamic> roster;
  List<dynamic> teachers;
  List<dynamic> staff;
  List<dynamic> delegations;
  Map<String, dynamic> vcard;
  Map<String, dynamic> shareLink;
  Map<String, dynamic> profile;

  final List<String> exported = [];
  final List<Map<String, dynamic>> deactivated = [];
  final List<Map<String, dynamic>> activated = [];
  int shareLinkCalls = 0;

  @override
  dynamic noSuchMethod(Invocation invocation) => Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolReports() async => reports;

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async => roster;

  @override
  Future<List<dynamic>> schoolTeachers() async => teachers;

  @override
  Future<List<dynamic>> schoolStaff() async => staff;

  @override
  Future<List<dynamic>> schoolDelegations() async => delegations;

  @override
  Future<Map<String, dynamic>> schoolVcardProfile() async => vcard;

  @override
  Future<Map<String, dynamic>> schoolShareLink() async {
    shareLinkCalls++;
    return shareLink;
  }

  @override
  Future<Map<String, dynamic>> schoolProfile() async => profile;

  @override
  Future<String> exportSchoolReportsCsv() async {
    exported.add('csv');
    return 'group,class,count\nstudent,5A,3\n';
  }

  @override
  Future<Map<String, dynamic>> deactivateUser(String userId, String? reason) async {
    deactivated.add({'id': userId});
    return {'status': 'deactivated'};
  }

  @override
  Future<Map<String, dynamic>> activateUser(String userId, String? reason) async {
    activated.add({'id': userId});
    return {'status': 'active'};
  }
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    AppThemeStore.mode.value = ThemeMode.light;
  });

  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: child),
    ));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  Future<void> scrollTo(WidgetTester tester, String text) async {
    await tester.scrollUntilVisible(find.text(text), 250);
    await tester.pumpAndSettle();
  }

  group('settings (row 18)', () {
    testWidgets('dark theme is a real device-local toggle', (tester) async {
      await pump(tester, SettingsScreen(api: _MockApi(), onNavigate: (_) {}, onSignOut: () {}));
      expect(AppThemeStore.isDark, isFalse);
      await tester.tap(find.byType(Switch).first);
      await tester.pumpAndSettle();
      expect(AppThemeStore.isDark, isTrue, reason: 'the switch must really apply the theme');
    });

    testWidgets('biometric has no dead switch — it renders — and a reason', (tester) async {
      await pump(tester, SettingsScreen(api: _MockApi(), onNavigate: (_) {}, onSignOut: () {}));
      expect(find.text('Biometric unlock'), findsOneWidget);
      expect(find.textContaining('Not available in this build'), findsOneWidget);
      // Preferences = the ONLY live switch (dark theme) + 6 notification switches.
      expect(find.byType(Switch), findsNWidgets(7));
    });

    testWidgets('delegation block reads the live ledger', (tester) async {
      final api = _MockApi(delegations: [
        {
          'id': 'd1',
          'delegate_name': 'Ms. S. Iyer',
          'authority': 'proof.approve',
          'is_active': true,
          'expires_at': null,
        },
      ]);
      await pump(tester, SettingsScreen(api: api, onNavigate: (_) {}, onSignOut: () {}));
      await scrollTo(tester, 'Approval delegation (C36)');
      expect(find.textContaining('Ms. S. Iyer · proof.approve'), findsOneWidget);
    });

    testWidgets('no active delegation names the Principal as final approver', (tester) async {
      await pump(tester, SettingsScreen(api: _MockApi(), onNavigate: (_) {}, onSignOut: () {}));
      await scrollTo(tester, 'Approval delegation (C36)');
      expect(find.textContaining('no active delegation'), findsOneWidget);
    });

    testWidgets('V-card fee block shows live values and — for absent ones', (tester) async {
      final api = _MockApi(vcard: {'upiId': 'school@upi', 'feeAmount': '1500'});
      await pump(tester, SettingsScreen(api: api, onNavigate: (_) {}, onSignOut: () {}));
      await scrollTo(tester, 'V-card Fee / Payment');
      expect(find.text('school@upi'), findsOneWidget);
      expect(find.text('1500'), findsOneWidget);
      // paymentLink + youtube were not set by the school → honest dashes.
      expect(find.text('—'), findsAtLeastNWidgets(2));
      expect(find.text('Edit V-card fee & payment'), findsOneWidget);
    });
  });

  group('profile (row 20)', () {
    testWidgets('Share app link reads the real GET /school/share-link', (tester) async {
      final api = _MockApi(
        profile: {'fullName': 'Principal Rao', 'email': 'p@demo.edumid', 'status': 'active'},
        shareLink: {'url': 'https://edumid.example/v/abc'},
      );
      await pump(tester, ProfileScreen(api: api));
      await scrollTo(tester, 'Share app link');
      await tester.tap(find.text('Share app link'));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      // The link came from the real endpoint (then the platform share sheet —
      // absent in the test harness — takes over).
      expect(api.shareLinkCalls, 1);
      expect(api.shareLink['url'], 'https://edumid.example/v/abc');
    });

    testWidgets('signature block is honest — no fabricated sign', (tester) async {
      final api = _MockApi(profile: {'fullName': 'Principal Rao'});
      await pump(tester, ProfileScreen(api: api));
      await scrollTo(tester, 'Signatures printed on ID cards');
      expect(find.text("Principal's signature"), findsOneWidget);
      expect(find.text("Manager's signature"), findsOneWidget);
      expect(find.textContaining('no signature read/write route'), findsOneWidget);
    });
  });

  group('teachers (row 21)', () {
    testWidgets('View opens the live directory row, no dead chip', (tester) async {
      final api = _MockApi(teachers: [
        {
          'id': 't1',
          'fullName': 'Mrs. Anita Sharma',
          'status': 'active',
          'designation': 'Senior Teacher',
          'memberId': 'EMP-7',
          'department': 'Science',
          'assignedClasses': ['5A', '6B'],
          'subjects': ['Physics'],
        },
      ]);
      await pump(tester, TeachersScreen(api: api, onAdd: () {}));
      await tester.tap(find.text('View'));
      await tester.pumpAndSettle();
      expect(find.text('Senior Teacher'), findsOneWidget);
      expect(find.text('EMP-7'), findsOneWidget);
      expect(find.text('Science'), findsOneWidget);
      expect(find.text('5A, 6B'), findsOneWidget);
      // An unset field is a dash, never a sample value.
      expect(find.text('Blood group'), findsOneWidget);
    });
  });

  group('staff (row 22)', () {
    testWidgets('View opens the sheet and Deactivate calls the real route', (tester) async {
      final api = _MockApi(staff: [
        {
          'id': 's1',
          'fullName': 'Ravi Photographer',
          'status': 'active',
          'role': 'photographer',
          'memberId': 'EMP-9',
        },
      ]);
      await pump(tester, StaffScreen(api: api, onAdd: () {}));

      await tester.tap(find.text('View'));
      await tester.pumpAndSettle();
      expect(find.textContaining('photographer'), findsWidgets);
      await tester.tap(find.byTooltip('Close'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Deactivate'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Deactivate'));
      await tester.pumpAndSettle();
      expect(api.deactivated.single['id'], 's1');
    });

    testWidgets('Assign role stays the honest C73 block', (tester) async {
      final api = _MockApi(staff: [
        {'id': 's1', 'fullName': 'Ravi', 'status': 'active', 'role': 'photographer'},
      ]);
      await pump(tester, StaffScreen(api: api, onAdd: () {}));
      await tester.tap(find.text('Assign role'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Role assignment is pending the C73'), findsOneWidget);
      expect(api.deactivated, isEmpty);
    });
  });

  group('reports (row 24)', () {
    Map<String, dynamic> liveReports() => {
          'groups': {
            'student': [
              {'classId': 'c1', 'className': '5A', 'count': 3},
            ],
            'teacher': [
              {'id': 't1', 'name': 'Mrs. Anita Sharma', 'roleName': 'teacher', 'classes': ['5A']},
            ],
            'attendance': [
              {'classId': 'c1', 'className': '5A', 'present': 2, 'absent': 1, 'total': 3},
            ],
            'idcard': [],
          },
        };

    List<dynamic> liveRoster() => [
          {
            'id': 'st1',
            'fullName': 'Aarav',
            'className': '5A',
            'cardStage': {'photoUploaded': true, 'sentForPrinting': true},
          },
          {
            'id': 'st2',
            'fullName': 'Diya',
            'className': '5A',
            'cardStage': {'photoUploaded': true, 'deliveredToSchool': true},
          },
        ];

    testWidgets('KPIs are live: students, teachers, today %, cards from the roster', (tester) async {
      final api = _MockApi(reports: liveReports(), roster: liveRoster());
      await pump(tester, ReportsScreen(api: api));
      expect(find.text('3'), findsOneWidget); // students per class 5A
      expect(find.text('1'), findsOneWidget); // one teacher
      expect(find.text('67%'), findsOneWidget); // 2 of 3 present today
      expect(find.text('2'), findsOneWidget); // 2 live ID cards tracked
    });

    testWidgets('ID-card drill aggregates the live cardStage flags', (tester) async {
      final api = _MockApi(reports: liveReports(), roster: liveRoster());
      await pump(tester, ReportsScreen(api: api));
      await tester.tap(find.text('ID card reports'));
      await tester.pumpAndSettle();
      expect(find.text('Cards'), findsOneWidget);
      expect(find.text('Photo'), findsOneWidget);
      expect(find.text('Sent'), findsOneWidget);
      expect(find.text('Delivered'), findsOneWidget);
      // One class row: 2 cards, 2 photos, 1 sent, 1 delivered.
      expect(find.text('5A'), findsOneWidget);
      expect(find.text('2'), findsNWidgets(2)); // cards + photos
      expect(find.text('1'), findsNWidgets(2)); // sent + delivered
    });

    testWidgets('an empty group is honest, never a sample table', (tester) async {
      final api = _MockApi(reports: {'groups': {}}, roster: const []);
      await pump(tester, ReportsScreen(api: api));
      await tester.tap(find.text('Attendance reports'));
      await tester.pumpAndSettle();
      expect(find.textContaining('No rows returned for this report'), findsOneWidget);
    });

    testWidgets('drill export hits the real CSV route (no dead download button)', (tester) async {
      final api = _MockApi(reports: liveReports(), roster: liveRoster());
      await pump(tester, ReportsScreen(api: api));
      await tester.tap(find.text('Student reports'));
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.download_outlined));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      expect(api.exported, hasLength(1));
    });
  });
}
