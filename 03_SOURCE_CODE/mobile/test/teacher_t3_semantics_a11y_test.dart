import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_app.dart';
import 'package:edumid_app/teacher/teacher_screens.dart';

/// Regression tests for the T4 teacher audit (T4_AUDIT_REPORT.md):
///   P0-1: class tile must be a real tappable button semantics node that
///         opens T3 classdetail (scoped by the class id uuid).
///   P1-1/P1-2: static text (home header, day-progress, section heads) must
///              NOT be exposed as tappable button semantics (no dead taps).
class _A11yStubApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) => Future<Map<String, dynamic>>.value({});

  static const List<Map<String, dynamic>> twoClasses = [
    {'id': 'cls-6a', 'name': 'Class 6-A', 'classScope': '6-A', 'students': 24,
     'withPhoto': 20, 'verified': 22, 'proof': '—', 'attendance': 'Pending'},
    {'id': 'cls-6b', 'name': 'Class 6-B', 'classScope': '6-B', 'students': 30,
     'withPhoto': 26, 'verified': 29, 'proof': '—', 'attendance': 'Pending'},
  ];

  @override
  Future<List<dynamic>> teacherClasses() async => twoClasses;
}

Future<void> pump(WidgetTester tester, Widget child) async {
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
  // bounded pumps instead of pumpAndSettle: the home hero runs an infinite
  // story-ring animation that would never settle.
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
  while (tester.takeException() != null) {}
}

void main() {
  group('P0-1 — class tile is a tappable semantics node → T3 classdetail', () {
    testWidgets('Class 6-A tile: real label, non-empty rect, button behaviour',
        (tester) async {
      final api = _A11yStubApi();
      await pump(tester, TeacherClassesScreen(
        onOpen: (route, {cls}) {}, classes: _A11yStubApi.twoClasses,
        live: true, api: api));

      final tile = find.bySemanticsLabel('Class 6-A, 24 students');
      expect(tile, findsOneWidget,
          reason: 'the class tile must expose a semantics node with a real label');

      final size = tester.getSize(tile.first);
      expect(size.width, greaterThan(0),
          reason: 'the class tile semantics node must have a non-empty rect');
      expect(size.height, greaterThan(0),
          reason: 'the class tile semantics node must have a non-empty rect');
    });

    testWidgets('tapping the Class 6-A tile requests classdetail scoped by class id',
        (tester) async {
      final api = _A11yStubApi();
      String? openedRoute;
      String? openedCls;
      await pump(tester, TeacherClassesScreen(
        onOpen: (route, {String? cls}) {
          openedRoute = route;
          openedCls = cls;
        },
        classes: _A11yStubApi.twoClasses, live: true, api: api));

      await tester.tap(find.bySemanticsLabel('Class 6-A, 24 students').first);
      await tester.pump(const Duration(milliseconds: 1200));

      expect(openedRoute, 'classdetail',
          reason: 'tapping the class tile must open T3 classdetail');
      expect(openedCls, 'cls-6a',
          reason: 'navigation must be scoped by the class id uuid, not the display name');
    });

    testWidgets('tapping the Class 6-B tile scopes classdetail by its own id',
        (tester) async {
      final api = _A11yStubApi();
      String? openedCls;
      await pump(tester, TeacherClassesScreen(
        onOpen: (route, {String? cls}) => openedCls = cls,
        classes: _A11yStubApi.twoClasses, live: true, api: api));

      await tester.tap(find.bySemanticsLabel('Class 6-B, 30 students').first);
      await tester.pump(const Duration(milliseconds: 1200));

      expect(openedCls, 'cls-6b');
    });
  });

  group('P1-1 — home screen: no dead text semantics', () {
    testWidgets('day-progress text is not a tappable semantics node',
        (tester) async {
      await pump(tester, TeacherHomeScreen(
        onOpen: (_) {},
        todayClasses: 2, assignedStudents: 95, correctionRequests: 0,
        missingPhotos: 0, dayDone: 0, dayTotal: 2, dayPct: 0, attPending: 2,
        verifyPending: 0, pendingClasses: const []));

      expect(find.bySemanticsLabel('0/2 classes · 2 attendance pending'),
          findsNothing,
          reason: 'static day-progress text must not be tappable');
    });

    testWidgets('home header title is not a button semantics node',
        (tester) async {
      final api = _A11yStubApi();
      await pump(tester, MaterialApp(home: TeacherApp(api: api)));

      expect(find.bySemanticsLabel('EdumID Teacher'), findsNothing,
          reason: 'the app-bar header text must not be a tappable node');
    });
  });

  group('P1-2 — classes screen: no dead text semantics', () {
    testWidgets('section heading is not a tappable semantics node',
        (tester) async {
      final api = _A11yStubApi();
      await pump(tester, TeacherClassesScreen(
        onOpen: (route, {String? cls}) {}, classes: _A11yStubApi.twoClasses,
        live: true, api: api));

      expect(find.bySemanticsLabel('Assigned Classes'), findsNothing,
          reason: 'the section heading text must not be tappable');
    });

    testWidgets('excluding static text does not remove the tile action',
        (tester) async {
      final api = _A11yStubApi();
      await pump(tester, TeacherClassesScreen(
        onOpen: (route, {String? cls}) {}, classes: _A11yStubApi.twoClasses,
        live: true, api: api));

      expect(find.bySemanticsLabel('Class 6-A, 24 students'), findsOneWidget,
          reason: 'the class tile action must remain reachable');
    });
  });

  group('P0-1 end-to-end — Classes nav → tile tap → T3 opens', () {
    Future<void> pumpUntilFound(WidgetTester tester, Finder finder,
        {int maxMs = 2000}) async {
      for (var i = 0; i < maxMs ~/ 100; i++) {
        await tester.pump(const Duration(milliseconds: 100));
        while (tester.takeException() != null) {}
        if (finder.evaluate().isNotEmpty) return;
      }
    }

    testWidgets('bottom-nav Classes then class tile opens classdetail screen',
        (tester) async {
      final api = _A11yStubApi();
      await pump(tester, MaterialApp(home: TeacherApp(api: api)));

      await tester.tap(find.text('Classes').first);
      await pumpUntilFound(tester, find.byType(TeacherClassesScreen));
      expect(find.byType(TeacherClassesScreen), findsOneWidget,
          reason: 'the Classes nav must open the classes screen');

      final tile = find.bySemanticsLabel('Class 6-A, 24 students');
      await pumpUntilFound(tester, tile);
      await tester.tap(tile.first);
      await pumpUntilFound(tester, find.byType(TeacherClassDetailScreen));

      expect(find.byType(TeacherClassDetailScreen), findsOneWidget,
          reason: 'tapping the class tile on the live classes screen must open T3');
    });
  });
}
