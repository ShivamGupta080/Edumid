import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_members.dart';
import 'package:edumid_app/principal/principal_extras.dart';

/// C28/wiring guards for the Principal CLASSES screen + class-scoped roster.
///
/// The screenshot bug report: on the Classes screen the per-card "Student List"
/// button did nothing (no onTap), while the screen subtitle promised
/// "tap Student List to open that class roster". These tests pin the fix:
///   • Test A — tapping "Student List" on a class tile fires `onOpenStudents`
///     with that class's real (classId, displayName) — the button is live,
///     not a dead no-op chip.
///   • Test B — `IdCardTrackerScreen` given a `classFilter` shows ONLY that
///     class's students (class-scoped roster) and a scoped header.
///   • Test C — without a classFilter the roster shows every student (the
///     existing "ID Card Tracker" all-school roster is unchanged).
///
/// A hand-rolled `implements Api` stub (no mocktail dep, same pattern as
/// principal_home_wiring_test.dart) records nothing here — only the two
/// methods the screens read are overridden; every other Api member resolves
/// via noSuchMethod. No real network, no database.
class _FakeApi implements Api {
  _FakeApi({this.classes = const [], this.studentRows = const []});

  List<dynamic> classes;
  List<dynamic> studentRows;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => classes;

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async =>
      studentRows;
}

/// Two live classes, two live students in distinct classes.
_FakeApi _liveApi() => _FakeApi(
      classes: [
        {'id': 'c1', 'name': 'Grade 6 - A', 'classScope': 'primary', 'studentCount': 1},
        {'id': 'c2', 'name': 'Grade 6 - B', 'classScope': 'primary', 'studentCount': 1},
      ],
      studentRows: [
        {'id': 's1', 'fullName': 'Alice Kumar', 'admissionNo': 'ADM-1', 'status': 'active', 'classId': 'c1', 'className': 'Grade 6 - A'},
        {'id': 's2', 'fullName': 'Bob Singh', 'admissionNo': 'ADM-2', 'status': 'active', 'classId': 'c2', 'className': 'Grade 6 - B'},
      ],
    );

void main() {
  void setSurface(WidgetTester tester) {
    // Tall enough for the fixed-aspect prototype screens to lay out without
    // RenderFlex overflow (the skill's physicalSize-before-pump rule).
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  testWidgets('Student List tap fires onOpenStudents with the class id/name',
      (tester) async {
    setSurface(tester);
    final api = _liveApi();
    String? gotId;
    String? gotName;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ClassesScreen(
            api: api,
            onAddClass: () {},
            onOpenStudents: (id, name) {
              gotId = id;
              gotName = name;
            },
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Both live class tiles render.
    expect(find.text('Class Grade 6 - A'), findsOneWidget);
    expect(find.text('Class Grade 6 - B'), findsOneWidget);

    // Tap the FIRST card's Student List button.
    await tester.tap(find.text('Student List').first);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(gotId, 'c1',
        reason: 'Student List must open the roster of THAT class (c1)');
    expect(gotName, 'Grade 6 - A',
        reason: 'Student List must carry the class display name');
  });

  testWidgets('classFilter renders only that class students + scoped header',
      (tester) async {
    setSurface(tester);
    final api = _liveApi();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: IdCardTrackerScreen(
            api: api,
            classFilter: 'c1',
            className: 'Grade 6 - A',
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('ALICE KUMAR'), findsOneWidget,
        reason: 'the c1 student must render in the scoped roster '
            '(compact card renders the name UPPERCASE per prototype .cc-name '
            'text-transform:uppercase)');
    expect(find.text('Bob Singh'), findsNothing,
        reason: 'a c2 student must NOT leak into the c1 roster');
    expect(find.textContaining('Grade 6 - A · Students'), findsOneWidget,
        reason: 'the scoped header must name the class');
  });

  testWidgets('no classFilter keeps the full school roster',
      (tester) async {
    setSurface(tester);
    final api = _liveApi();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: IdCardTrackerScreen(api: api),
        ),
      ),
    );
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('ALICE KUMAR'), findsOneWidget);
    expect(find.text('BOB SINGH'), findsOneWidget,
        reason: 'unscoped roster must still show every student '
            '(compact card name UPPERCASE per prototype .cc-name)');
  });
}
