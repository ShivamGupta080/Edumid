import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_app.dart';
import 'package:edumid_app/teacher/teacher_screens.dart';
import 'package:edumid_app/principal/principal_extras.dart';

/// T4 parity guard — the teacher 'students' screen must render the SAME ID-card
/// tracker the principal app ports natively (`IdCardTrackerScreen`), matching
/// the prototype's `T_screenStudents()` tracker iframe
/// (teacher_app_hermes.html:3004, `?role=teacher&scope=<classes>`), NOT the old
/// custom roster list (`TeacherStudentsScreen`).
///
/// The tracker is teacher-scoped: it reads `GET /teacher/students`
/// (`teacherEndpoint:true`) — never the whole-school `GET /school/students`.
///
/// Class scoping: the tracker filters rows by `classId`; the class tile chips
/// pass a class NAME via `cls`, so `_TeacherAppState._classFilterId` resolves
/// the name to the matching `GET /school/classes` row id before the tracker
/// receives it (a name passed as classFilter would filter every row out).
class _FakeApi implements Api {
  _FakeApi({required this.classes, required this.roster});

  final List<dynamic> classes;
  final List<dynamic> roster;
  bool teacherStudentsCalled = false;
  bool schoolStudentsCalled = false;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async =>
      <String, dynamic>{'schoolName': 'Live Green Valley'};

  @override
  Future<List<dynamic>> teacherClasses() async => classes;

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => classes;

  @override
  Future<List<dynamic>> teacherStudents() async {
    teacherStudentsCalled = true;
    return roster;
  }

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async {
    schoolStudentsCalled = true;
    return roster;
  }

  @override
  Future<List<dynamic>> teacherProofQueue() async => const [];

  @override
  Future<List<dynamic>> teacherVerifyQueue() async => const [];

  @override
  Future<List<dynamic>> clientShipments() async => const [];
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: child));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  final twoClasses = [
    {'id': 'c1', 'name': 'Class 10-A', 'classScope': '10-A'},
    {'id': 'c2', 'name': 'Class 10-B', 'classScope': '10-B'},
  ];
  final roster = [
    {'id': 's1', 'fullName': 'Asha', 'classId': 'c1', 'className': 'Class 10-A'},
    {'id': 's2', 'fullName': 'Ravi', 'classId': 'c2', 'className': 'Class 10-B'},
  ];

  testWidgets(
      'students-route: Data -> Students renders the ID-card tracker '
      '(teacherEndpoint), not the old custom roster', (tester) async {
    final api = _FakeApi(classes: twoClasses, roster: roster);
    await pump(tester, TeacherApp(api: api));

    // Bottom nav 'Data' -> the data home hub.
    await tester.tap(find.text('Data').last);
    await tester.pumpAndSettle();

    // Tap the 'Students' card (there is also a 'Students' stat label, so use
    // the last one — the card is below the stats row).
    await tester.tap(find.text('Students').last);
    await tester.pumpAndSettle();

    expect(find.byType(IdCardTrackerScreen), findsOneWidget,
        reason: 'T4 must render the shared ID-card tracker (prototype :3004)');
    expect(find.byType(TeacherStudentsScreen), findsNothing,
        reason: 'the old custom roster list must be gone from the students route');
    expect(api.teacherStudentsCalled, isTrue,
        reason: 'the tracker reads the teacher-scoped GET /teacher/students');
    expect(api.schoolStudentsCalled, isFalse,
        reason: 'a teacher must never hit the whole-school GET /school/students');
  });

  testWidgets(
      'students-route: a class tile Student List chip scopes the tracker by the '
      'resolved class id (not the class name)', (tester) async {
    final api = _FakeApi(classes: twoClasses, roster: roster);
    await pump(tester, TeacherApp(api: api));

    // Bottom nav 'Classes' -> the assigned-classes list.
    await tester.tap(find.text('Classes').last);
    await tester.pumpAndSettle();

    // Tap the 'Student List' chip on the first class tile -> navigates to the
    // tracker scoped to that class.
    await tester.tap(find.text('Student List').first);
    await tester.pumpAndSettle();

    final tracker =
        tester.widget<IdCardTrackerScreen>(find.byType(IdCardTrackerScreen));
    expect(tracker.classFilter, 'c1',
        reason: 'the class NAME "Class 10-A" must resolve to the class row id '
            '"c1"; passing the name would filter every row out');
    expect(tracker.className, 'Class 10-A',
        reason: 'the display name is the class name, not the id');
  });
}
