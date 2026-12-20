import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/student/student_screens.dart';

/// Wiring regression guard for the STUDENT HOME hero identity + attendance
/// summary, which now load the REAL student-scoped server values:
///
///   GET /student/profile    -> [Api.studentProfile]   (hero name/class/roll)
///   GET /student/attendance -> [Api.studentAttendance] (attendance summary counts)
///
/// The hero used to render the prototype sample student (Aarav Sharma /
/// Class 10 · Section A / Roll 23) and the attendance card hardcoded the demo
/// 93% / present-absent-leave-late counts under a blanket "backend feature not
/// wired" banner. Honesty rules asserted here (C28):
///   • real endpoint values are shown verbatim (hero name, className, roll);
///   • the attendance summary is DERIVED from the live attendance rows (never a
///     hardcoded sample number), and an empty backend renders the honest
///     `no-attendance-rows` note;
///   • the false blanket "backend feature not wired" banner is GONE.
/// A hand-rolled `implements Api` stub (no mocktail) records calls; every other
/// Api member resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({this.emptyProfile = false, this.emptyAttendance = false});

  bool emptyProfile;
  bool emptyAttendance;
  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> studentProfile() async {
    calls.add('studentProfile');
    if (emptyProfile) return {};
    return {
      'id': 'stu-uuid-1',
      'fullName': 'Diya Realname',
      'admissionNo': 'ADM-2024-0902',
      'rollNo': '9B-07',
      'classId': 'cls-9b',
      'className': 'Class 9-B',
      'status': 'active',
      'profile': {'session': '2026-27'},
      'customFields': {},
    };
  }

  @override
  Future<Map<String, dynamic>> studentAttendance() async {
    calls.add('studentAttendance');
    if (emptyAttendance) {
      return {
        'data': <dynamic>[],
        'meta': {'available': false, 'reason': 'no-attendance-rows'},
      };
    }
    return {
      'data': [
        {'attDate': '2026-11-03', 'period': null, 'status': 'present'},
        {'attDate': '2026-11-04', 'period': null, 'status': 'present'},
        {'attDate': '2026-11-05', 'period': null, 'status': 'absent'},
      ],
      'meta': {'available': true},
    };
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Widget screen) async {
    tester.view.physicalSize = const Size(1080, 6000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: screen)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  void _noop(String a, String b) {}

  testWidgets('HOME loads /student/profile + /student/attendance and shows the '
      'REAL hero identity + derived attendance counts (never the sample)',
      (tester) async {
    final api = _StubApi();
    await pump(
        tester,
        StudentHomeScreen(
            api: api, schoolName: 'Green Valley', onBlocked: _noop));

    // Both live reads fired.
    expect(api.calls, contains('studentProfile'));
    expect(api.calls, contains('studentAttendance'));
    // Real hero identity from the endpoint, not the prototype sample. The
    // prototype's `.hero-name` is `Hi, <first name>` (student.name.split(' ')[0]).
    expect(find.textContaining('Hi, Diya'), findsWidgets);
    expect(find.textContaining('Class 9-B'), findsWidgets);
    expect(find.textContaining('9B-07'), findsWidgets);
    expect(find.textContaining('Aarav'), findsNothing);
    // Attendance summary derived from the live rows: 2 present / 1 absent.
    expect(find.textContaining('Present 2'), findsWidgets);
    expect(find.textContaining('Absent 1'), findsWidgets);
    // The false blanket banner is gone.
    expect(find.textContaining('backend feature not wired'), findsNothing);
  });

  testWidgets('HOME empty backend renders honest empty (names meta.reason), '
      'never a hardcoded sample count', (tester) async {
    final api = _StubApi(emptyProfile: true, emptyAttendance: true);
    await pump(
        tester,
        StudentHomeScreen(
            api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('studentAttendance'));
    // Honest empty attendance note naming the reason; no invented totals.
    expect(find.textContaining('no-attendance-rows'), findsWidgets);
    expect(find.textContaining('93%'), findsNothing);
  });
}
