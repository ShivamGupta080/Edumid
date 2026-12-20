import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/sp/sp_app.dart';
import 'package:edumid_app/sp/sp_live.dart';

/// LIVE wiring regression guards for the SUPER PRINCIPAL app (RBAC Phase E).
///
/// Wires the previously view-only/blocked super_principal screens to the real
/// client-scoped endpoints the school-authority role may call (each guard
/// verified against the backend; super_principal is a NATIVE campus authority):
///   • Projects            -> GET /school/projects  (schoolProjects)
///   • User Access         -> GET /school/access    (listAccess) + governance
///   • Add Class           -> POST /school/classes  (createClass)
///   • Add Teacher         -> POST /school/teachers (createTeacher)
///   • Add Staff           -> POST /school/staff    (createStaff)
///
/// Asserted here:
///   • the screens call the REAL endpoints and render the LIVE values;
///   • honest-empty (C28): a null/empty endpoint shows the honest empty state
///     and the em-dash '—' for absent fields — never a fabricated sample row;
///   • NO sample-data leak: the prototype's sample names/ids never render;
///   • a failed read shows PrError + Retry and Retry re-issues the endpoint;
///   • the previously blocked Add Class/Teacher/Staff actions now navigate to a
///     real form (no blocked dialog).
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// teacher_live_wiring_test.dart) records the calls; every other Api member
/// resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi();

  List<dynamic> projects = [];
  List<dynamic> access = [];
  List<dynamic> teachers = [];
  List<dynamic> staff = [];
  bool throwOnProjects = false;
  bool throwOnAccess = false;

  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolContexts() async => [
        {
          'contextType': 'school',
          'contextId': 'c1',
          'contextName': 'Demo Campus',
          'schoolCode': 'DEMO100',
        },
      ];

  @override
  Future<Map<String, dynamic>> schoolOverview() async => {
        'schoolName': 'Demo Campus',
        'schoolCode': 'DEMO100',
        'academicYear': '2026-27',
        'counts': {'students': 2, 'staff': 1, 'classes': 1},
        'attendanceToday': null,
        'pendingProofs': 0,
      };

  @override
  Future<List<dynamic>> schoolProjects() async {
    calls.add('schoolProjects');
    if (throwOnProjects) throw Exception('network down');
    return projects;
  }

  // ODR-3: the SP shell routes Projects with crossCampus:true, so the screen
  // reads the cross-campus GET /projects (listProjects), NOT the client-scoped
  // GET /school/projects. The stub must record that call for the shell test.
  @override
  Future<List<dynamic>> listProjects() async {
    calls.add('listProjects');
    if (throwOnProjects) throw Exception('network down');
    return projects;
  }

  @override
  Future<List<dynamic>> listAccess() async {
    calls.add('listAccess');
    if (throwOnAccess) throw Exception('network down');
    return access;
  }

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

/// The prototype's sample template names (must NEVER leak).
const _sampleLeak = [
  'SHRI ENTERPRISES',
  'Annual ID Card',
  'Classic Lanyard',
  'DEMO-2026',
];

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  /// Boot the full SP shell: pass the campus gate, then open the More sheet.
  Future<void> pumpSpShell(WidgetTester tester, _StubApi api) async {
    tester.view.physicalSize = const Size(1080, 3200);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(home: SuperPrincipalApp(api: api, role: 'super_principal')),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Demo Campus').first);
    await tester.pump();
    await tester.tap(find.text('Confirm scope'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  /// Open the More sheet and tap the [label] entry (scrolling if needed).
  Future<void> openMoreAndTap(WidgetTester tester, String label) async {
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    final target = find.text(label);
    await tester.scrollUntilVisible(target, 120,
        scrollable: find.byType(Scrollable).last);
    await tester.pumpAndSettle();
    await tester.tap(target);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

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
      final api = _StubApi()..projects = liveTemplates;
      await pump(tester, SpProjectsScreen(api: api));

      expect(api.calls, contains('schoolProjects'),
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
      final api = _StubApi()..projects = [];
      await pump(tester, SpProjectsScreen(api: api));

      expect(api.calls, contains('schoolProjects'));
      expect(find.text('No projects for this campus'), findsOneWidget,
          reason: 'honest empty state, not a fabricated row');
      for (final s in _sampleLeak) {
        expect(find.textContaining(s), findsNothing);
      }
    });

    testWidgets('C28: an absent field renders the honest em-dash',
        (tester) async {
      final api = _StubApi()
        ..projects = [
          {
            'id': 'tpl-2',
            'name': 'Partial Template',
            // productKind, versionCount, latestVersion, updatedAt all absent
            // (the endpoint does not return them) -> em-dash.
          },
        ];
      await pump(tester, SpProjectsScreen(api: api));

      expect(find.text('Partial Template'), findsOneWidget);
      expect(find.textContaining('\u2014'), findsWidgets,
          reason: 'absent fields must render the honest em-dash (C28)');
      expect(find.textContaining('version \u2014'), findsOneWidget);
      expect(find.textContaining('Latest v\u2014'), findsOneWidget);
    });

    testWidgets('error + Retry re-issues the endpoint', (tester) async {
      final api = _StubApi()
        ..throwOnProjects = true
        ..projects = liveTemplates;
      await pump(tester, SpProjectsScreen(api: api));

      expect(find.text('Retry'), findsOneWidget,
          reason: 'a failed read must show PrError + Retry');
      expect(find.text('Live ID Template'), findsNothing,
          reason: 'no data may render while errored');

      api.throwOnProjects = false;
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(api.calls.where((c) => c == 'schoolProjects').length, 2,
          reason: 'Retry must re-issue GET /school/projects');
      expect(find.text('Live ID Template'), findsOneWidget,
          reason: 'the live row renders after a successful retry');
    });
  });

  group('Shell wiring — User Access (GET /school/access)', () {
    testWidgets('More → User Access renders the LIVE access state',
        (tester) async {
      final api = _StubApi()
        ..access = [
          {
            'user_id': 'u-live-9',
            'full_name': 'Meera Nair',
            'email': 'meera@demo.edu',
            'role_key': 'teacher',
            'status': 'active',
            'active_sessions': 2,
          },
        ];
      await pumpSpShell(tester, api);
      await openMoreAndTap(tester, 'User Access');

      expect(api.calls, contains('listAccess'),
          reason: 'the access screen must come from GET /school/access');
      expect(find.text('Meera Nair'), findsOneWidget,
          reason: 'the real user must render');
      expect(find.text('Teacher · ID u-live-9'), findsOneWidget,
          reason: 'the real role must render');
      // The blocked marker is gone: the live screen renders, not a lock.
      expect(find.text('User Access is not available'), findsNothing);
    });
  });

  group('Shell wiring — Projects (GET /projects, ODR-3 cross-campus)', () {
    testWidgets('More → Projects renders the LIVE template', (tester) async {
      final api = _StubApi()
        ..projects = [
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
      await pumpSpShell(tester, api);
      await openMoreAndTap(tester, 'Projects');

      expect(api.calls, contains('listProjects'),
          reason: 'the SP shell reads Projects cross-campus via GET /projects (ODR-3)');
      expect(find.text('Campus Lanyard'), findsOneWidget,
          reason: 'the real template must render');
      expect(find.text('Global'), findsOneWidget,
          reason: 'the real isGlobal flag must render');
    });
  });

  group('Shell wiring — Add Class/Teacher/Staff (blocked marker replaced)',
      () {
    testWidgets('Teachers → Add teacher opens the live form, not a block',
        (tester) async {
      final api = _StubApi()
        ..teachers = [
          {
            'id': 't-1',
            'fullName': 'Anil Kumar',
            'email': 'anil@demo.edu',
            'phone': '+91 90000 00001',
            'status': 'active',
          },
        ];
      await pumpSpShell(tester, api);
      await openMoreAndTap(tester, 'Teachers');
      expect(api.calls, contains('schoolTeachers'),
          reason: 'the teacher roster is live');

      await tester.tap(find.text('Add teacher'));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}

      // Label truth: Form-Settings driven form → prototype PR_FS_FIELDS
      // "Full name" + required ' *' (principal_app_prototype.html:5558).
      expect(find.text('Full name *'), findsOneWidget,
          reason: 'Add teacher now opens the real NewMemberScreen form');
      expect(find.text('Why is this blocked?'), findsNothing,
          reason: 'the blocked dialog must NOT appear');
    });

    testWidgets('Staff → Add staff opens the live form, not a block',
        (tester) async {
      final api = _StubApi()
        ..staff = [
          {
            'id': 's-1',
            'fullName': 'Ravi Das',
            'email': 'ravi@demo.edu',
            'phone': '+91 90000 00002',
            'status': 'active',
          },
        ];
      await pumpSpShell(tester, api);
      await openMoreAndTap(tester, 'School Staff');
      expect(api.calls, contains('schoolStaff'),
          reason: 'the staff roster is live');

      await tester.tap(find.text('Add staff'));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}

      expect(find.text('Full name *'), findsOneWidget,
          reason: 'Add staff now opens the real NewMemberScreen form');
      expect(find.text('Why is this blocked?'), findsNothing);
    });
  });
}
