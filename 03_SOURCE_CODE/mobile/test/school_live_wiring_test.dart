import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/school/school_live.dart';
import 'package:edumid_app/vice_principal/vice_principal_app.dart';

/// LIVE wiring regression guards for the SCHOOL (Vice Principal) app
/// (RBAC Phase E).
///
/// Wires the previously view-only/blocked school screens to the real
/// client-scoped endpoints the school-authority role may call (each guard
/// verified against the backend; vice_principal is in the backend's
/// SCHOOL_AUTHORITY_ROLES set):
///   • Projects            -> GET /school/projects  (schoolProjects)
///   • Add Class           -> POST /school/classes  (createClass)
///   • Add Teacher         -> POST /school/teachers (createTeacher)
///   • Add Staff           -> POST /school/staff    (createStaff)
///
/// NOT wired (stay honest-blocked for the VP — verified native-authority or
/// delegation-gated server-side):
///   • User Access (GET /school/access -> 403 NOT_DELEGATOR for a non-native
///     role; the VP is not a NATIVE campus authority)
///   • Proof sign-off (POST /school/proofs/:id/sign-off is @Abac
///     delegation-gated — the VP is not a native authority)
///   • Settings save (the VP holds `settings.view` but not `settings.manage`)
///   • Checkout (finance C22 — the VP has no finance scope)
///
/// Asserted here:
///   • the Projects screen calls the REAL endpoint and renders the LIVE values;
///   • honest-empty (C28): a null/empty endpoint shows the honest empty state
///     and the em-dash '—' for absent fields — never a fabricated sample row;
///   • NO sample-data leak: the prototype's sample project/design names never
///     render;
///   • a failed read shows PrError + Retry and Retry re-issues the endpoint;
///   • the previously blocked Add Class/Teacher/Staff actions now navigate to a
///     real form (no blocked dialog).
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// sp_live_wiring_test.dart) records the calls; every other Api member
/// resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi();

  List<dynamic> projects = [];
  List<dynamic> teachers = [];
  List<dynamic> staff = [];
  bool throwOnProjects = false;

  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async => {
        'schoolName': 'Demo School',
        'schoolCode': 'DEMO100',
        'academicYear': '2026-27',
        'counts': {'students': 0, 'staff': 0, 'classes': 0},
        'attendanceToday': null,
        'pendingProofs': 0,
      };

  @override
  Future<List<dynamic>> schoolProjects() async {
    calls.add('schoolProjects');
    if (throwOnProjects) throw Exception('network down');
    return projects;
  }

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async =>
      const [];

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async {
    calls.add('schoolClasses');
    return const [];
  }

  @override
  Future<List<dynamic>> clientOrders() async => const [];

  @override
  Future<List<dynamic>> clientShipments() async => const [];

  @override
  Future<List<dynamic>> reprintRequests() async => const [];

  @override
  Future<List<dynamic>> schoolComplaints() async => const [];

  @override
  Future<List<dynamic>> transportDrivers() async => const [];

  @override
  Future<List<dynamic>> schoolAttendanceTrend({int days = 14}) async =>
      const [];

  @override
  Future<List<dynamic>> schoolNotices() async => const [];

  @override
  Future<Map<String, dynamic>> attendanceSummary(Map<String, dynamic> body) async =>
      const {};

  @override
  Future<List<dynamic>> schoolTeachers() async {
    calls.add('schoolTeachers');
    return teachers;
  }

  @override
  Future<List<dynamic>> schoolStaff() async {
    calls.add('schoolStaff');
    return staff;
  }
}

/// The prototype's sample project/design names (must NEVER leak).
const _sampleLeak = [
  'Annual ID Card 2026–27',
  'New Admission Batch 2026',
  'Staff Identity Cards 2026',
  'Doraemon Fun',
  'Classic Blue',
];

void main() {
  // The stub is shared across the shell tests; reset in setUp before each.
  late _StubApi stub;

  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  /// Boot the full VP shell, then open the More sheet and tap [label].
  /// The More sheet is a modal OVER the dashboard, and the dashboard renders
  /// some of the same labels (e.g. a 'Classes' KPI), so every sheet finder is
  /// scoped to the [BottomSheet] — never a match on the page behind.
  Future<void> openMoreAndTap(WidgetTester tester, String label) async {
    tester.view.physicalSize = const Size(1080, 3200);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(home: VicePrincipalApp(api: stub, role: 'vice_principal')),
    );
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();

    Finder inSheet(Finder f) =>
        find.descendant(of: find.byType(BottomSheet), matching: f);
    final target = inSheet(find.text(label));
    await tester.scrollUntilVisible(target, 120,
        scrollable: inSheet(find.byType(Scrollable)).first);
    await tester.pumpAndSettle();
    await tester.tap(target);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  // The stub is shared across the shell tests below; reset between groups.
  setUp(() => stub = _StubApi());

  group('Projects — live GET /school/projects', () {
    final liveTemplates = [
      {
        'id': 'tpl-live-1',
        'name': 'Live ID Template',
        'productKind': 'idcard',
        'isGlobal': false,
        'versionCount': 3,
        'latestVersion': 3,
        'updatedAt': '2026-12-01T09:00:00Z',
      },
    ];

    testWidgets('renders the LIVE template (no prototype sample leak)',
        (tester) async {
      stub.projects = liveTemplates;
      await pump(tester, SchoolProjectsScreen(api: stub));

      expect(stub.calls, contains('schoolProjects'),
          reason: 'the list must come from GET /school/projects');
      expect(find.text('Live ID Template'), findsOneWidget,
          reason: 'the real template name must render');
      expect(find.textContaining('idcard'), findsOneWidget,
          reason: 'the real product kind must render');
      expect(find.textContaining('version 3'), findsOneWidget,
          reason: 'the real version count must render');
      for (final s in _sampleLeak) {
        expect(find.textContaining(s), findsNothing,
            reason: 'the prototype sample "$s" must NOT leak');
      }
    });

    testWidgets('honest-empty: an empty list shows the empty state, no sample',
        (tester) async {
      stub.projects = [];
      await pump(tester, SchoolProjectsScreen(api: stub));

      expect(stub.calls, contains('schoolProjects'));
      expect(find.text('No projects for your school'), findsOneWidget,
          reason: 'honest empty state, not a fabricated row');
      for (final s in _sampleLeak) {
        expect(find.textContaining(s), findsNothing);
      }
    });

    testWidgets('C28: an absent field renders the honest em-dash',
        (tester) async {
      stub.projects = [
        {
          'id': 'tpl-2',
          'name': 'Partial Template',
          // productKind, versionCount, latestVersion, updatedAt all absent
          // (the endpoint does not return them) -> em-dash.
        },
      ];
      await pump(tester, SchoolProjectsScreen(api: stub));

      expect(find.text('Partial Template'), findsOneWidget);
      expect(find.textContaining('\u2014'), findsWidgets,
          reason: 'absent fields must render the honest em-dash (C28)');
      expect(find.textContaining('version \u2014'), findsOneWidget);
      expect(find.textContaining('Latest v\u2014'), findsOneWidget);
    });

    testWidgets('error + Retry re-issues the endpoint', (tester) async {
      stub
        ..throwOnProjects = true
        ..projects = liveTemplates;
      await pump(tester, SchoolProjectsScreen(api: stub));

      expect(find.text('Retry'), findsOneWidget,
          reason: 'a failed read must show PrError + Retry');
      expect(find.text('Live ID Template'), findsNothing,
          reason: 'no data may render while errored');

      stub.throwOnProjects = false;
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(stub.calls.where((c) => c == 'schoolProjects').length, 2,
          reason: 'Retry must re-issue GET /school/projects');
      expect(find.text('Live ID Template'), findsOneWidget,
          reason: 'the live row renders after a successful retry');
    });
  });

  group('Shell wiring — Projects (GET /school/projects)', () {
    testWidgets('More → Projects renders the LIVE template', (tester) async {
      stub.projects = [
        {
          'id': 'tpl-7',
          'name': 'Campus Lanyard',
          'productKind': 'lanyard',
          'isGlobal': true,
          'versionCount': 2,
          'latestVersion': 2,
          'updatedAt': '2026-11-20T08:00:00Z',
        },
      ];
      await openMoreAndTap(tester, 'Projects');

      expect(stub.calls, contains('schoolProjects'),
          reason: 'the projects screen must come from GET /school/projects');
      expect(find.text('Campus Lanyard'), findsOneWidget,
          reason: 'the real template must render');
      expect(find.text('Global'), findsOneWidget,
          reason: 'the real isGlobal flag must render');
      // The blocked marker is gone: the live screen renders, not a lock.
      expect(find.text('Projects is not available'), findsNothing);
    });
  });

  group('Shell wiring — Add Class/Teacher/Staff (blocked marker replaced)', () {
    testWidgets('Teachers → Add teacher opens the live form, not a block',
        (tester) async {
      stub.teachers = [
        {
          'id': 't-1',
          'fullName': 'Anil Kumar',
          'email': 'anil@demo.edu',
          'phone': '+91 90000 00001',
          'status': 'active',
        },
      ];
      await openMoreAndTap(tester, 'Teachers');
      expect(stub.calls, contains('schoolTeachers'),
          reason: 'the teacher roster is live');

      await tester.tap(find.text('Add teacher'));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}

      // Label truth: the Add-member form is Form-Settings driven now, and the
      // field label is the prototype's PR_FS_FIELDS name label "Full name"
      // (principal_app_prototype.html:5558) + the required ' *' — the old
      // hardcoded capital-N "Full Name *" no longer exists.
      expect(find.text('Full name *'), findsOneWidget,
          reason: 'Add teacher now opens the real NewMemberScreen form');
      expect(find.text('Why is this blocked?'), findsNothing,
          reason: 'the blocked dialog must NOT appear');
    });

    testWidgets('Staff → Add staff opens the live form, not a block',
        (tester) async {
      stub.staff = [
        {
          'id': 's-1',
          'fullName': 'Ravi Das',
          'email': 'ravi@demo.edu',
          'phone': '+91 90000 00002',
          'status': 'active',
        },
      ];
      await openMoreAndTap(tester, 'Staff');
      expect(stub.calls, contains('schoolStaff'),
          reason: 'the staff roster is live');

      await tester.tap(find.text('Add staff'));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}

      expect(find.text('Full name *'), findsOneWidget,
          reason: 'Add staff now opens the real NewMemberScreen form');
      expect(find.text('Why is this blocked?'), findsNothing);
    });

    testWidgets('Classes → Add Class opens the live form, not a block',
        (tester) async {
      await openMoreAndTap(tester, 'Classes');
      expect(stub.calls, contains('schoolClasses'),
          reason: 'the class roster is live');

      await tester.tap(find.text('Add Class'));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}

      expect(find.text('Class details'), findsOneWidget,
          reason: 'Add Class now opens the real AddClassScreen form');
      expect(find.text('Save class'), findsOneWidget,
          reason: 'the live save action is present');
      expect(find.text('Why is this blocked?'), findsNothing);
    });
  });
}
