import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_app.dart';
import 'package:edumid_app/principal/principal_home.dart';
import 'package:edumid_app/principal/principal_home_metrics.dart';
import 'package:edumid_app/principal/principal_studio.dart';

/// Regression guards for the Principal HOME "Design Studio" entry tile.
///
/// The prototype's home `quick` row carries the studio at its 3rd position
/// (`principal_app_prototype.html:3641` — `{ act:'design-studio',
/// icon:'palette', title:'Design Studio', sub:'Select · assign · lock' }`).
/// The built PR3 `StudioScreen` was routed (`principal_app.dart:48/207`) but the
/// home had no tile for it, so the user could only reach it 2 taps deep inside
/// Projects. These tests lock the tile, its copy, its tap and the route.
class _FakeApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async => {
        'schoolName': 'EdumID Demo Public School',
        'principalName': 'Profile Test',
        'academicYear': '2026-27',
        'counts': {'students': 14, 'staff': 3, 'classes': 0},
        'attendanceToday': null,
        'pendingProofs': 0,
      };

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async => [];

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => [];

  /// `StudioScreen.initState` -> `_loadProjects()`. An empty list keeps the
  /// studio in its honest empty state instead of a fake project.
  @override
  Future<List<dynamic>> schoolDesignProjects() async => [];
}

const _metrics = PrincipalHomeMetrics(
  activeProjects: null,
  inProduction: null,
  dispatched: null,
  delivered: null,
  openComplaints: null,
  pendingReprints: null,
  pendingDelivery: null,
  nDrivers: null,
);

void main() {
  Future<void> pumpHome(
    WidgetTester tester, {
    required ValueChanged<String> onQuickAction,
  }) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: PrincipalHomeScreen(
          metrics: _metrics,
          overview: const {},
          students: const [],
          loading: false,
          error: null,
          onRetry: () {},
          onOpenRoster: () {},
          onOpenData: () {},
          onOpenAttendance: () {},
          onOpenProofs: () {},
          onOpenNotices: () {},
          onOpenComplaints: () {},
          onOpenProjects: () {},
          onOpenOrders: () {},
          onOpenDelivery: () {},
          onOpenReprints: () {},
          onOpenProducts: () {},
          onOpenSocial: () {},
          onOpenStudio: () {},
          onOpenClasses: () {},
          onOpenTeachers: () {},
          onOpenStaff: () {},
          onOpenTransport: () {},
          onQuickAction: onQuickAction,
        ),
      ),
    ));
    await tester.pumpAndSettle();
  }

  testWidgets('home renders the prototype Design Studio quick tile',
      (tester) async {
    await pumpHome(tester, onQuickAction: (_) {});
    expect(find.text('Design Studio'), findsOneWidget,
        reason: 'prototype :3641 title must render on the home');
    expect(find.text('Select · assign · lock'), findsOneWidget,
        reason: 'prototype :3641 sub-line must render verbatim');
    expect(find.byIcon(Icons.palette_outlined), findsOneWidget,
        reason: 'prototype icon is `palette`');
  });

  testWidgets('Design Studio sits 3rd in the quick-action grid (prototype order)',
      (tester) async {
    await pumpHome(tester, onQuickAction: (_) {});
    final studio = tester.getTopLeft(find.text('Design Studio'));
    final addTeacher = tester.getTopLeft(find.text('Add Teacher'));
    final addStudent = tester.getTopLeft(find.text('Add Student'));
    expect(studio.dy, greaterThan(addTeacher.dy),
        reason: 'Design Studio comes after the 1st grid row');
    expect(studio.dy, addStudent.dy,
        reason: 'Design Studio shares the 2nd row with Add Student');
    expect(studio.dx, lessThan(addStudent.dx),
        reason: 'Design Studio is the left (3rd) tile of that row');
  });

  testWidgets("tile tap routes through onQuickAction('studio')", (tester) async {
    final calls = <String>[];
    await pumpHome(tester, onQuickAction: calls.add);
    final tile = find.text('Design Studio');
    await tester.ensureVisible(tile);
    await tester.pumpAndSettle();
    await tester.tap(tile);
    await tester.pumpAndSettle();
    expect(calls, ['studio'],
        reason: 'the tile must ask the shell for the registered studio route');
  });

  testWidgets("tapping the tile in the shell opens StudioScreen (route guard)",
      (tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(home: PrincipalApp(api: _FakeApi(), role: 'school_admin')),
    );
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    final tile = find.text('Design Studio');
    expect(tile, findsOneWidget);
    await tester.ensureVisible(tile);
    await tester.pumpAndSettle();
    await tester.tap(tile);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // `'studio'` must stay in PrincipalApp._screens: an unregistered id falls
    // through to the shell's stub screen instead of the real PR3 studio.
    expect(find.byType(StudioScreen), findsOneWidget,
        reason: 'studio route must resolve to the real StudioScreen');
    expect(find.text('Studio is managed on the web portal.'), findsNothing,
        reason: 'the shell stub (_StubScreen) must NOT be what opens');
  });
}
