import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/student/student_screens.dart';

/// Wiring regression guards for the STUDENT console endpoints that already had
/// [Api] client methods but were NOT wired to any screen:
///
///   GET /student/profile    -> [Api.studentProfile]    (profile screen)
///   GET /student/timetable  -> [Api.studentTimetable]  (timetable, honest-empty)
///   GET /student/documents  -> [Api.studentDocuments]  (documents, honest-empty)
///
/// The screens used to render prototype sample data from `student_data.dart`
/// (Aarav Sharma / Class 10 · Section A / the demo timetable + document rows).
/// They now load the REAL server values. Honesty rules asserted here (C28):
///   • real endpoint values are shown verbatim (fullName, className, rollNo,
///     admissionNo, status, and the `profile` JSONB detail fields);
///   • fields the endpoint does NOT return (school/campus, guardians, address,
///     photo workflow, section, house, class teacher) render the honest empty
///     marker `—` — never the old sample values;
///   • honest-empty sections (timetable / documents — `data: []` with a
///     `meta.reason`) show the honest unavailable state naming the exact
///     `meta.reason`, never invented rows;
///   • a failed profile read shows a hard error + Retry, and Retry reloads.
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// teacher/staff/parent wiring tests) records the calls; every other Api
/// member resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({this.emptyProfile = false, this.throwOnProfile = false});

  bool emptyProfile;
  bool throwOnProfile;
  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> studentProfile() async {
    calls.add('studentProfile');
    if (throwOnProfile) throw Exception('network down');
    if (emptyProfile) return {};
    return {
      'id': 'stu-uuid-1',
      'fullName': 'Aarav Realname',
      'admissionNo': 'ADM-2024-0871',
      'rollNo': '10A-23',
      'classId': 'cls-1',
      'className': 'Class 10-A',
      'status': 'active',
      'profile': {
        'gender': 'Male',
        'dob': '14 Aug 2009',
        'bloodGroup': 'B+',
        'session': '2026-27',
      },
      'customFields': {},
    };
  }

  @override
  Future<Map<String, dynamic>> studentTimetable() async {
    calls.add('studentTimetable');
    return {
      'data': <dynamic>[],
      'meta': {'available': false, 'reason': 'no-timetable-table'},
    };
  }

  @override
  Future<Map<String, dynamic>> studentDocuments() async {
    calls.add('studentDocuments');
    return {
      'data': <dynamic>[],
      'meta': {'available': false, 'reason': 'no-student-documents-table'},
    };
  }
}

void main() {
  const kEmpty = '\u2014';

  Future<void> pump(WidgetTester tester, Api api, Widget screen) async {
    // Tall viewport so the lazy ListView builds every profile section
    // (hero, personal, admission, guardians, address) for the assertions.
    tester.view.physicalSize = const Size(1080, 12000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
        MaterialApp(home: Scaffold(body: screen)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  void _noop(String a, String b) {}

  testWidgets('PROFILE loads GET /student/profile and shows the REAL identity '
      '+ honest markers (never the prototype sample)', (tester) async {
    final api = _StubApi();
    await pump(tester, api,
        StudentProfileScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    // Real endpoint was read.
    expect(api.calls, contains('studentProfile'));
    // Real identity from the endpoint, not the prototype sample.
    expect(find.text('Aarav Realname'), findsWidgets,
        reason: 'hero + personal row must show the real fullName');
    expect(find.text('Class 10-A · Roll 10A-23'), findsOneWidget,
        reason: 'hero must show the real className + rollNo');
    expect(find.text('Admission ADM-2024-0871 · 2026-27'), findsOneWidget,
        reason: 'hero must show the real admissionNo + session (from JSONB)');
    expect(find.text('Male'), findsOneWidget,
        reason: 'gender from the profile JSONB must be shown');
    expect(find.text('14 Aug 2009'), findsOneWidget,
        reason: 'DOB from the profile JSONB must be shown');
    expect(find.text('active'), findsOneWidget,
        reason: 'the real enrollment status must be shown verbatim');
    // Prototype sample identity must be gone.
    expect(find.text('Aarav Sharma'), findsNothing,
        reason: 'the prototype sample student name must be gone');
    // Honest empty (C28): fields the endpoint does not return render —.
    expect(find.text('$kEmpty · $kEmpty'), findsOneWidget,
        reason: 'school/campus is not returned -> honest empty marker');
    expect(find.text('No guardian details'), findsOneWidget,
        reason: 'guardians not returned -> honest empty state, never sample');
    expect(find.text('No address details'), findsOneWidget,
        reason: 'address not returned -> honest empty state, never sample');
  });

  testWidgets('PROFILE shows the honest empty markers when the endpoint returns '
      'a sparse map (no fabricated values)', (tester) async {
    final api = _StubApi(emptyProfile: true);
    await pump(tester, api,
        StudentProfileScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('studentProfile'));
    // Nothing is fabricated — the sample name and values are absent.
    expect(find.text('Aarav Sharma'), findsNothing);
    expect(find.text('Male'), findsNothing);
    // Honest empty markers everywhere.
    expect(find.text(kEmpty), findsWidgets);
  });

  testWidgets('PROFILE shows a hard error + Retry on a failed read, and Retry '
      'reloads', (tester) async {
    final api = _StubApi(throwOnProfile: true);
    await pump(tester, api,
        StudentProfileScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(find.text('Profile could not be loaded'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);
    expect(find.text('Aarav Sharma'), findsNothing,
        reason: 'no sample data on an error — only the honest error state');

    // Retry after the network recovers reloads the real profile.
    api.throwOnProfile = false;
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('Aarav Realname'), findsWidgets,
        reason: 'Retry must reload the profile');
  });

  testWidgets('TIMETABLE loads GET /student/timetable and shows the HONEST '
      'empty state naming the meta.reason (never invented rows)', (tester) async {
    final api = _StubApi();
    await pump(tester, api,
        StudentTimetableScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('studentTimetable'));
    expect(find.text('Timetable not available yet'), findsOneWidget,
        reason: 'honest-empty endpoint must show the empty state');
    expect(find.textContaining('no-timetable-table'), findsOneWidget,
        reason: 'the exact meta.reason must be named');
    expect(find.text('Mathematics'), findsNothing,
        reason: 'the prototype sample period must not be fabricated');
  });

  testWidgets('DOCUMENTS loads GET /student/documents and shows the HONEST '
      'empty state naming the meta.reason (never invented rows)', (tester) async {
    final api = _StubApi();
    await pump(tester, api,
        StudentDocumentsScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('studentDocuments'));
    expect(find.text('Documents not available yet'), findsOneWidget,
        reason: 'honest-empty endpoint must show the empty state');
    expect(find.textContaining('no-student-documents-table'), findsOneWidget,
        reason: 'the exact meta.reason must be named');
    expect(find.text('Student ID Card'), findsNothing,
        reason: 'the prototype sample document must not be fabricated');
  });
}
