import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_screens.dart';

/// Prototype-parity guards for the 3 teacher gaps found by the side-by-side
/// audit (prototype `teacher_app_hermes.html` is the source of truth, PRS rule):
///
/// 1. `datahome-subtitle` — hero sub is `<campus> · <classes>`
///    (prototype :2951 `sAddr = T_teacher.campus + ' · ' + classes`).
/// 2. `datahome-myclasses` — the 'My Classes' stat is the teacher's ASSIGNMENT
///    count (prototype :2966 `T_teacher.classes.length`), a different source
///    from the class-row count behind the 'Classes' stat (`T_classes.length`),
///    never the school-wide `/school/overview` `counts.classes`.
/// 3. `classes-chips` — the class action row is Open Class · Student List ·
///    Take Attendance · Verify Data · Review Proof (prototype :2984-2990);
///    'Proof PDF' is NOT a prototype action.
class _FakeApi implements Api {
  _FakeApi({
    this.overview,
    this.classes = const [],
    this.roster = const [],
  });

  final Map<String, dynamic>? overview;
  final List<dynamic> classes;
  final List<dynamic> roster;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async =>
      overview ?? <String, dynamic>{};

  @override
  Future<List<dynamic>> teacherClasses() async => classes;

  @override
  Future<List<dynamic>> teacherStudents() async => roster;
}

/// Value text of a `_stat(value, label)` pair: the sibling Text above `label`.
String statValue(WidgetTester tester, String label) {
  final col = find
      .ancestor(of: find.text(label), matching: find.byType(Column))
      .first;
  final texts = tester
      .widgetList<Text>(find.descendant(of: col, matching: find.byType(Text)))
      .toList();
  return texts.first.data ?? '';
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  final twoClasses = [
    {'id': 'c1', 'name': 'Class 10-A', 'classScope': '10-A'},
    {'id': 'c2', 'name': 'Class 10-B', 'classScope': '10-B'},
  ];

  testWidgets(
      'datahome-subtitle: hero sub renders `<campus> · <classes>` '
      '(prototype :2951)', (tester) async {
    final api = _FakeApi(
      overview: {'schoolName': 'Live Green Valley'},
      classes: twoClasses,
    );
    await pump(tester, TeacherDataHomeScreen(onOpen: (_) {}, api: api));

    expect(
        find.text('Main Campus \u00b7 Class 10-A, Class 10-B'), findsOneWidget,
        reason: 'prototype :2951 renders campus + " \u00b7 " + classes; the '
            'live /school/overview has no campus key yet, so the documented '
            'fallback is the prototype campus "Main Campus"');
  });

  testWidgets(
      'datahome-subtitle: a live campus name wins over the fallback '
      '(prototype :2951)', (tester) async {
    final api = _FakeApi(
      overview: {'schoolName': 'Live Green Valley', 'campusName': 'Kothrud'},
      classes: [twoClasses.first],
    );
    await pump(tester, TeacherDataHomeScreen(onOpen: (_) {}, api: api));

    expect(find.text('Kothrud \u00b7 Class 10-A'), findsOneWidget,
        reason: 'when the backend adds a campus field the hero must use it');
  });

  testWidgets(
      'datahome-myclasses: My Classes = assigned-classes count, not the '
      'school-wide counts.classes (prototype :2966)', (tester) async {
    final api = _FakeApi(
      overview: {
        'schoolName': 'Live Green Valley',
        'counts': {'students': 40, 'staff': 6, 'classes': 12},
      },
      classes: twoClasses,
      roster: [
        {'id': 's1', 'fullName': 'Asha', 'className': 'Class 10-A'},
      ],
    );
    await pump(tester, TeacherDataHomeScreen(onOpen: (_) {}, api: api));

    expect(statValue(tester, 'Classes'), '2',
        reason: 'Classes stat = class rows (prototype T_classes.length)');
    expect(statValue(tester, 'My Classes'), '2',
        reason: 'My Classes = assignment count (prototype '
            'T_teacher.classes.length), NOT overview counts.classes');
    expect(find.text('12'), findsNothing,
        reason: 'the school-wide classes count must not leak into the '
            'assigned-classes-scope data home (C24 · BR-047)');
  });

  testWidgets(
      'datahome-myclasses: My Classes = distinct assigned class codes '
      '(prototype :2966), while Classes = class rows', (tester) async {
    // Two class rows can share a name (the same class code in two projects),
    // exactly like the prototype's T_teacher.classes (distinct codes) vs
    // T_classes (class tiles).
    final api = _FakeApi(
      overview: {'schoolName': 'Live Green Valley'},
      classes: [
        {'id': 'c1', 'name': 'Class 5-A', 'projectId': 'p1'},
        {'id': 'c2', 'name': 'Class 5-A', 'projectId': 'p2'},
      ],
    );
    await pump(tester, TeacherDataHomeScreen(onOpen: (_) {}, api: api));

    expect(statValue(tester, 'Classes'), '2',
        reason: 'Classes stat = class rows (prototype T_classes.length)');
    expect(statValue(tester, 'My Classes'), '1',
        reason: 'My Classes = the teacher\'s assigned class codes '
            '(prototype T_teacher.classes.length), computed separately');
  });

  testWidgets(
      'classes-chips: Open Class · Student List · Take Attendance · Verify '
      'Data · Review Proof, no Proof PDF (prototype :2984-2990)',
      (tester) async {
    final opened = <String>[];
    await pump(
        tester,
        TeacherClassesScreen(
          onOpen: (route, {String? cls}) => opened.add('$route:${cls ?? ''}'),
          classes: [twoClasses.first],
          live: true,
        ));

    expect(find.text('Open Class'), findsOneWidget);
    expect(find.text('Student List'), findsOneWidget,
        reason: 'prototype :2986 has a Student List chip');
    expect(find.text('Take Attendance'), findsOneWidget);
    expect(find.text('Verify Data'), findsOneWidget);
    expect(find.text('Review Proof'), findsOneWidget);
    expect(find.text('Proof PDF'), findsNothing,
        reason: 'Proof PDF is not a prototype action (:2984-2990)');

    await tester.tap(find.text('Student List'));
    await tester.pump();
    expect(opened.last, 'students:Class 10-A',
        reason: 'prototype :2986 opens the student list scoped to the class');
  });
}
