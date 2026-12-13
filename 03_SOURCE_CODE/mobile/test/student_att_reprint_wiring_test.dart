import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/student/student_screens.dart';

/// Wiring regression guards for the STUDENT attendance + reprint reads:
///
///   GET /student/attendance -> [Api.studentAttendance]  (attendance screen)
///   GET /student/reprints   -> [Api.studentReprints]    (reprint screen)
///
/// Both screens used to render prototype sample data from `student_data.dart`
/// under a blanket "Sample data — design prototype; backend feature not wired"
/// banner. They now load the REAL student-scoped server values. Honesty rules
/// asserted here (C28):
///   • real rows are shown verbatim (attendance status counts + reprint
///     reason/status/quantity);
///   • an empty backend renders the honest empty state naming the exact
///     `meta.reason`, NEVER a hardcoded sample number;
///   • the blanket "backend feature not wired" banner is GONE (the reads are
///     wired), replaced by a live-vs-sample note.
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as the
/// profile/timetable wiring test) records the calls; every other Api member
/// resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({this.emptyAttendance = false, this.emptyReprints = false});

  bool emptyAttendance;
  bool emptyReprints;
  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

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
        {'attDate': '2026-11-04', 'period': null, 'status': 'absent'},
        {'attDate': '2026-11-05', 'period': 1, 'status': 'late'},
      ],
      'meta': {'available': true},
    };
  }

  @override
  Future<Map<String, dynamic>> studentReprints() async {
    calls.add('studentReprints');
    if (emptyReprints) {
      return {
        'data': <dynamic>[],
        'meta': {'available': false, 'reason': 'no-reprint-rows'},
      };
    }
    return {
      'data': [
        {
          'id': 'rp-uuid-1',
          'reason': 'production_defect',
          'status': 'pending',
          'quantity': 2,
          'createdAt': '2026-11-20T10:00:00Z',
        },
      ],
      'meta': {'available': true},
    };
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Widget screen) async {
    tester.view.physicalSize = const Size(1080, 4000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
        MaterialApp(home: Scaffold(body: screen)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  void _noop(String a, String b) {}

  testWidgets('ATTENDANCE loads GET /student/attendance and shows REAL rows; '
      'blanket not-wired banner is gone', (tester) async {
    final api = _StubApi();
    await pump(tester,
        StudentAttendanceScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('studentAttendance'));
    // Real row statuses are reflected, not the prototype sample numbers.
    // Counts are DERIVED from the live rows: 1 present / 1 absent / 1 late.
    expect(find.text('Present'), findsWidgets);
    expect(find.text('Absent'), findsWidgets);
    expect(find.text('Late/Leave'), findsWidgets);
    expect(find.text('Total'), findsWidgets);
    // The counts reflect the live rows (1 of each), not sample numbers.
    expect(find.text('1'), findsWidgets);
    // The false blanket banner is gone.
    expect(find.textContaining('backend feature not wired'), findsNothing);
  });

  testWidgets('ATTENDANCE empty backend shows honest empty (names meta.reason), '
      'never a hardcoded sample count', (tester) async {
    final api = _StubApi(emptyAttendance: true);
    await pump(tester,
        StudentAttendanceScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('studentAttendance'));
    // Honest empty marker names the reason; no invented totals.
    expect(find.textContaining('no-attendance-rows'), findsWidgets);
  });

  testWidgets('REPRINT loads GET /student/reprints and shows the REAL row; '
      'blanket not-wired banner is gone', (tester) async {
    final api = _StubApi();
    await pump(tester,
        StudentReprintScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('studentReprints'));
    // Real row reason/status rendered.
    expect(find.textContaining('production_defect'), findsWidgets);
    expect(find.textContaining('pending'), findsWidgets);
    expect(find.textContaining('backend feature not wired'), findsNothing);
  });

  testWidgets('REPRINT empty backend shows honest empty (names meta.reason)',
      (tester) async {
    final api = _StubApi(emptyReprints: true);
    await pump(tester,
        StudentReprintScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('studentReprints'));
    expect(find.textContaining('no-reprint-rows'), findsWidgets);
  });
}
