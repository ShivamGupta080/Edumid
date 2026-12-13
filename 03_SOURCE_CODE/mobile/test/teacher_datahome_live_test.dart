import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_app.dart';
import 'package:edumid_app/teacher/teacher_screens.dart';

/// §23.9 wiring guards for the teacher LIVE data home + home verify counter.
///
/// 1. `datahome-live`  — Data home renders the LIVE school name (GET
///                       /school/overview), the LIVE assigned class names
///                       (GET /teacher/classes) and the LIVE roster count
///                       (GET /teacher/students) — never the [TData] sample
///                       ('Green Valley Public School' / sample classes).
/// 2. `datahome-empty` — when /school/overview fails, the hero renders the
///                       honest em-dash (C28), never the sample school.
/// 3. `home-verify`    — the home 'Verify Students' counter reads the LIVE
///                       GET /teacher/verify-queue length, not TData sample.
///
/// Same hand-rolled `implements Api` stub pattern as teacher_home_hero_live_test.dart.
class _FakeApi implements Api {
  _FakeApi({
    this.overview,
    this.classes = const [],
    this.roster = const [],
    this.verify = const [],
    this.throwOverview = false,
  });

  final Map<String, dynamic>? overview;
  final List<dynamic> classes;
  final List<dynamic> roster;
  final List<dynamic> verify;
  final bool throwOverview;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async {
    if (throwOverview) throw Exception('schoolOverview 500');
    return overview ?? <String, dynamic>{};
  }

  @override
  Future<List<dynamic>> teacherClasses() async => classes;

  @override
  Future<List<dynamic>> teacherStudents() async => roster;

  @override
  Future<List<dynamic>> teacherVerifyQueue() async => verify;
}

void main() {
  Future<void> pump(
      WidgetTester tester, Widget child, {bool settle = true}) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    if (settle) await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  testWidgets(
      'datahome-live: Data home renders the LIVE school, class names and '
      'roster count — never the TData sample', (tester) async {
    final api = _FakeApi(
      overview: {'schoolName': 'Live Green Valley'},
      classes: [
        {'id': 'c1', 'name': 'Class 10-A', 'classScope': '10-A'},
        {'id': 'c2', 'name': 'Class 10-B', 'classScope': '10-B'},
      ],
      roster: [
        {'id': 's1', 'fullName': 'Asha', 'className': 'Class 10-A'},
        {'id': 's2', 'fullName': 'Ravi', 'className': 'Class 10-A'},
        {'id': 's3', 'fullName': 'Meera', 'className': 'Class 10-B'},
      ],
    );
    await pump(tester, TeacherDataHomeScreen(onOpen: (_) {}, api: api));

    // LIVE school name + live class names in the hero.
    expect(find.text('Live Green Valley'), findsOneWidget,
        reason: 'hero school must come from the live /school/overview');
    expect(find.text('Class 10-A, Class 10-B'), findsOneWidget,
        reason: 'hero classes must come from the live /teacher/classes');
    // LIVE roster count (3 students, not the TData sample count).
    expect(find.text('3'), findsWidgets,
        reason: 'Students stat must be the live /teacher/students length');
    // The TData SAMPLE school must be gone (C28).
    expect(find.text('Green Valley Public School'), findsNothing,
        reason: 'the TData sample school must not render on the data home');
  });

  testWidgets(
      'datahome-empty: Data home renders honest em-dash (never sample) when '
      '/school/overview is unavailable', (tester) async {
    final api = _FakeApi(
      throwOverview: true,
      classes: [
        {'id': 'c1', 'name': 'Class 10-A', 'classScope': '10-A'},
      ],
      roster: [
        {'id': 's1', 'fullName': 'Asha', 'className': 'Class 10-A'},
      ],
    );
    await pump(tester, TeacherDataHomeScreen(onOpen: (_) {}, api: api));

    expect(find.text('Green Valley Public School'), findsNothing,
        reason: 'absent live school must not fall back to the sample');
    expect(find.text('\u2014'), findsWidgets,
        reason: 'an absent school renders the honest em-dash (C28)');
  });

  testWidgets(
      'home-verify: the home Verify counter reads the LIVE /teacher/verify-queue '
      'length, not the TData sample', (tester) async {
    final api = _FakeApi(
      overview: {'schoolName': 'Live School', 'principalName': 'Live Teacher'},
      classes: [
        {'id': 'c1', 'name': 'Class 10-A', 'classScope': '10-A'},
      ],
      roster: [
        {'id': 's1', 'fullName': 'Asha', 'className': 'Class 10-A'},
      ],
      verify: [
        {'id': 'v1', 'fullName': 'Asha'},
        {'id': 'v2', 'fullName': 'Ravi'},
        {'id': 'v3', 'fullName': 'Meera'},
      ],
    );
    await pump(tester, TeacherApp(api: api));

    expect(find.text('3 pending'), findsWidgets,
        reason: 'the live verify queue (3) must drive the home counter');
  });
}
