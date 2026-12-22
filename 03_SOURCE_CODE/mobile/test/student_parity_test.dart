// STUDENT parity + wiring tests.
//
// Every expectation cites the prototype line it mirrors
// (`D:\EDUMID\02_DESIGN\Mobile_Design\student_app_hermes.html`) and the Flutter
// widget that now implements it. The pixel sheets are produced by
// `tool/student_parity_shots.dart` + `tool/student_proto_shots.js` →
// `tool/shots/student_parity_<screen>_{app,proto,sbs}.png`.
//
// The stubs are shaped like the REAL backend responses (student.service.ts
// `home()` / `attendance()` / `documents()`), so a wrong field name in a screen
// fails here instead of silently rendering `—` in production.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/core/perf/perf_governor.dart';
import 'package:edumid_app/core/theme/hermes_theme.dart';
import 'package:edumid_app/student/student_attendance_screen.dart';
import 'package:edumid_app/student/student_documents_screen.dart';
import 'package:edumid_app/student/student_home_screen.dart';
import 'package:edumid_app/student/student_parity.dart';
import 'package:edumid_app/student/student_screens.dart';
import 'package:edumid_app/student/student_timetable_screen.dart';

/// Real-shaped student API.
class _StubApi implements Api {
  _StubApi({this.emptyHome = false});

  final bool emptyHome;

  /// Calls the screens actually made (asserted by the wiring tests).
  final List<String> calls = [];
  final List<Map<String, dynamic>> corrections = [];
  final List<Map<String, dynamic>> reprints = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> studentHome() async {
    calls.add('home');
    if (emptyHome) return {'data': <String, dynamic>{}, 'meta': {'available': false}};
    return {
      'data': {
        'student': {
          'id': 'stu-1',
          'fullName': 'Aarav Sharma',
          'admissionNo': 'ADM-2024-0871',
          'rollNo': '10A-23',
          'className': 'Class 10-A',
          'schoolName': 'Green Valley Public School',
          'schoolCode': 'GVPS01',
          'hasPhoto': true,
          'profile': {'session': '2026-27'},
        },
        'idCard': {
          'stage': 'approved',
          'stageLabel': 'Approved',
          'steps': [
            {'key': 'photo', 'label': 'Photo', 'state': 'done'},
            {'key': 'proof', 'label': 'Proof', 'state': 'done'},
            {'key': 'approved', 'label': 'Approved', 'state': 'current'},
            {'key': 'printing', 'label': 'Printing', 'state': 'todo'},
            {'key': 'delivered', 'label': 'Delivered', 'state': 'todo'},
          ],
          'available': true,
        },
        'attendance': {
          'months': [
            {'month': '2026-12', 'present': 17, 'absent': 2, 'late': 1,
             'leave': 0, 'workingDays': 21, 'marks': 20, 'percent': 85},
            {'month': '2026-11', 'present': 18, 'absent': 3, 'late': 0,
             'leave': 0, 'workingDays': 21, 'marks': 21, 'percent': 86},
          ],
          'term': {'present': 35, 'absent': 5, 'late': 1, 'leave': 0,
                   'workingDays': 42, 'marks': 41, 'percent': 85},
          'available': true,
        },
        'notices': {
          'items': [
            {'title': 'Annual Sports Day', 'body': 'On 27 Dec 2026',
             'targetScope': 'school', 'createdAt': '2026-12-18T09:00:00.000Z'},
            {'title': 'Fee reminder', 'body': 'Term 2 due',
             'targetScope': 'class', 'createdAt': '2026-12-15T09:00:00.000Z'},
          ],
          'unread': 2,
          'total': 2,
        },
        'events': {'items': [], 'available': false, 'reason': 'no-events-table'},
        'achievements': {'count': 0, 'shared': 0, 'available': false,
                         'reason': 'no-social-cards-table'},
        'timetable': {
          'today': [
            {'period': 1, 'startTime': '08:00:00', 'endTime': '08:45:00',
             'subject': 'Mathematics', 'room': '12', 'teacherName': 'Ms. Iyer'},
          ],
          'dayOfWeek': 1,
          'available': true,
        },
        'fees': {'upiId': 'greenvalley@upi', 'feeAmount': '4500'},
      },
      'meta': {'available': true},
    };
  }

  @override
  Future<Map<String, dynamic>> studentAttendance({String? month}) async {
    calls.add('attendance:${month ?? ''}');
    return {
      'data': month == '2026-11'
          ? [
              {'id': 'a1', 'attDate': '2026-11-03', 'status': 'present'},
            ]
          : [
              {'id': 'a1', 'attDate': '2026-12-01', 'status': 'present'},
              {'id': 'a2', 'attDate': '2026-12-02', 'status': 'absent'},
              {'id': 'a3', 'attDate': '2026-12-03', 'status': 'present'},
              {'id': 'a4', 'attDate': '2026-12-04', 'status': 'late'},
            ],
      'meta': {
        'months': [
          {'month': '2026-12', 'present': 17, 'absent': 2, 'late': 1,
           'leave': 0, 'workingDays': 21, 'marks': 20, 'percent': 85},
          {'month': '2026-11', 'present': 18, 'absent': 3, 'late': 0,
           'leave': 0, 'workingDays': 21, 'marks': 21, 'percent': 86},
        ],
        'term': {'percent': 85, 'workingDays': 42},
        'leaveSupported': false,
      },
    };
  }

  @override
  Future<Map<String, dynamic>> studentProfile() async => {
        'id': 'stu-1',
        'fullName': 'Aarav Sharma',
        'admissionNo': 'ADM-2024-0871',
        'rollNo': '10A-23',
        'className': 'Class 10-A',
        'status': 'active',
        'hasPhoto': true,
        'photoUrl': null,
        'profile': {'session': '2026-27'},
        'customFields': <String, dynamic>{},
      };

  @override
  Future<Map<String, dynamic>> studentDocuments() async => {
        'data': [
          {'docKind': 'id_card', 'title': 'School ID Card',
           'visibility': 'authorised',
           'url': '/api/v1/student/id-card?student_id=stu-1'},
          {'docKind': 'circular', 'title': 'Winter Uniform Circular',
           'visibility': 'authorised',
           'url': '/api/v1/files/circular-12.pdf',
           'createdAt': '2026-12-10T09:00:00.000Z'},
        ],
        'meta': {'available': true},
      };

  @override
  Future<Map<String, dynamic>> studentTimetable() async => {
        'data': [
          {'period': 1, 'startTime': '08:00:00', 'endTime': '08:45:00',
           'subject': 'Mathematics', 'room': '12', 'teacherName': 'Ms. Iyer'},
        ],
        'meta': {'dayOfWeek': 1, 'available': true},
      };

  @override
  Future<Map<String, dynamic>> studentReprints() async => {
        'data': [],
        'meta': {'available': false, 'reason': 'no-reprint-rows'},
      };

  @override
  Future<Map<String, dynamic>> studentReprint(String reason,
      {int? quantity, String? note}) async {
    reprints.add({'reason': reason, 'quantity': quantity, 'note': note});
    return {'id': 'r-1', 'reason': reason, 'quantity': quantity ?? 1,
            'status': 'pending'};
  }

  @override
  Future<Map<String, dynamic>> raiseCorrection({
    required String studentId,
    required String field,
    String? oldValue,
    String? newValue,
    String? note,
    String? raisedByRole,
    String? faultParty,
  }) async {
    corrections.add({
      'student_id': studentId,
      'field': field,
      'old_value': oldValue,
      'new_value': newValue,
      'raised_by_role': raisedByRole,
    });
    return {'id': 'c-1', 'status': 'pending'};
  }

  @override
  Future<Map<String, dynamic>> transportLiveMe() async =>
      {'data': null, 'meta': {'available': false, 'reason': 'no-assignment'}};
}

/// Mounts one student screen at the prototype viewport (390x844) in the
/// prototype's light theme (`student_app_hermes.html:2`).
Future<void> _mount(WidgetTester tester, Widget screen) async {
  SharedPreferences.setMockInitialValues({});
  tester.view.physicalSize = const Size(1170, 2532);
  tester.view.devicePixelRatio = 3.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(PerfScope(
    governor: PerfGovernor(),
    child: MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: buildHermesTheme(Brightness.light, PerfTier.full),
      home: Scaffold(body: screen),
    ),
  ));
  await _settle(tester);
}

/// Full tier keeps looping motion → never `pumpAndSettle`.
Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 120));
  }
  while (tester.takeException() != null) {}
}

void main() {
  testWidgets('HOME — hero + stage flow + quick actions come from /student/home',
      (tester) async {
    final api = _StubApi();
    await _mount(
        tester,
        StudentHomeScreen(
            api: api, schoolName: 'Green Valley Public School'));
    // Hero `.id-hero` (:2726): greeting, class/roll line, admission chip.
    expect(find.text('Hi, Aarav'), findsOneWidget);
    expect(find.text('Class 10-A · Roll 10A-23'), findsOneWidget);
    expect(find.text('ADM-2024-0871'), findsOneWidget);
    // statusFlow() card (:2795): the pill carries the backend's stageLabel.
    expect(find.text('ID Card Status'), findsOneWidget);
    expect(find.text('Approved'), findsWidgets);
    // Quick actions (:2740) — the prototype's five cards (+ Timetable).
    expect(find.text('View ID Card'), findsOneWidget);
    expect(find.text('Contact School'), findsOneWidget);
    // Attendance ring + bars (:2751).
    expect(find.byType(StudentAttRing), findsOneWidget);
    expect(find.text('85%'), findsWidgets);
    // Notices (:2772) — real titles + the unread pill.
    expect(find.text('Annual Sports Day'), findsOneWidget);
    expect(find.text('2 new'), findsOneWidget);
    // Timetable (:2783) — today's period with the prototype's meta line.
    expect(find.text('Mathematics'), findsOneWidget);
    expect(find.text('Ms. Iyer · Room 12'), findsOneWidget);
    expect(api.calls, contains('home'));
  });

  testWidgets('HOME — a missing block renders — (never hidden, never faked)',
      (tester) async {
    final api = _StubApi(emptyHome: true);
    await _mount(
        tester,
        StudentHomeScreen(api: api, schoolName: 'Green Valley Public School'));
    // No identity → the dash, and the honest event reason.
    expect(find.text('Hi, —'), findsOneWidget);
    expect(find.textContaining('No events'), findsOneWidget);
    expect(find.textContaining('—'), findsWidgets);
  });

  testWidgets('ATTENDANCE — month chips, 4 stat tiles, calendar + legend',
      (tester) async {
    final api = _StubApi();
    await _mount(
        tester,
        StudentAttendanceScreen(
            api: api, schoolName: 'Green Valley Public School'));
    // `.month-chips` (:760) — the backend's month list, newest first.
    expect(find.text('Dec 2026'), findsWidgets);
    expect(find.text('Nov 2026'), findsOneWidget);
    // `.att-stats` (:763) — the four tiles.
    for (final label in ['Present', 'Absent', 'Leave', 'Late']) {
      expect(find.text(label), findsWidgets);
    }
    // Calendar + its legend (:3986-4006).
    expect(find.byType(StudentCalendar), findsOneWidget);
    expect(find.text('Weekend'), findsOneWidget);
    expect(find.text('Total working days: 21'), findsOneWidget);
    expect(find.text('Attendance 85%'), findsOneWidget);

    // Selecting another month re-reads with `?month=` (:3991).
    await tester.tap(find.text('Nov 2026'));
    await _settle(tester);
    expect(api.calls, contains('attendance:2026-11'));
  });

  testWidgets('ATTENDANCE — correction request posts to /corrections as student',
      (tester) async {
    final api = _StubApi();
    await _mount(
        tester,
        StudentAttendanceScreen(
            api: api, schoolName: 'Green Valley Public School'));
    await tester.tap(find.text('Correction request'));
    await _settle(tester);
    expect(find.text('Attendance correction request'), findsOneWidget);
    await tester.enterText(
        find.widgetWithText(TextField, 'Date (YYYY-MM-DD)'), '2026-12-02');
    await tester.tap(find.text('Submit'));
    await _settle(tester);
    expect(api.corrections, hasLength(1));
    expect(api.corrections.single['raised_by_role'], 'student');
    expect(api.corrections.single['student_id'], 'stu-1');
    expect(api.corrections.single['new_value'], 'Marked absent in error');
  });

  testWidgets('REPRINT — the dialog posts reason + quantity to the real route',
      (tester) async {
    final api = _StubApi();
    await _mount(
        tester,
        StudentReprintScreen(
            api: api, schoolName: 'Green Valley Public School'));
    await tester.tap(find.text('New reprint request'));
    await _settle(tester);
    expect(find.text('New reprint request'), findsWidgets);
    await tester.enterText(find.widgetWithText(TextField, 'Quantity'), '2');
    await tester.enterText(
        find.widgetWithText(TextField, 'Notes (optional)'), 'Photo looks old');
    await tester.tap(find.text('Submit'));
    await _settle(tester);
    expect(api.reprints, hasLength(1));
    expect(api.reprints.single['reason'], 'Damaged card');
    expect(api.reprints.single['quantity'], 2);
    expect(api.reprints.single['note'], 'Photo looks old');
  });

  testWidgets('DOCUMENTS — real docKind/title keys, search filter, clear',
      (tester) async {
    final api = _StubApi();
    await _mount(
        tester,
        StudentDocumentsScreen(
            api: api, schoolName: 'Green Valley Public School'));
    expect(find.text('School ID Card'), findsOneWidget);
    expect(find.text('Winter Uniform Circular'), findsOneWidget);
    // The permission pill comes from `visibility` (:3600).
    expect(find.text('Authorised'), findsWidgets);

    await tester.enterText(
        find.widgetWithText(TextField, 'Search documents'), 'uniform');
    await _settle(tester);
    expect(find.text('Winter Uniform Circular'), findsOneWidget);
    expect(find.text('School ID Card'), findsNothing);

    await tester.enterText(
        find.widgetWithText(TextField, 'Search documents'), 'zzz');
    await _settle(tester);
    expect(find.textContaining('No document matches'), findsOneWidget);
    await tester.tap(find.text('Clear search'));
    await _settle(tester);
    expect(find.text('School ID Card'), findsOneWidget);
  });

  testWidgets('TIMETABLE — today’s real rows + honest weekly note',
      (tester) async {
    final api = _StubApi();
    await _mount(
        tester,
        StudentTimetableScreen(
            api: api, schoolName: 'Green Valley Public School'));
    expect(find.text('Mathematics'), findsOneWidget);
    expect(find.text('Ms. Iyer · Room 12'), findsOneWidget);
    expect(find.textContaining('Weekly view pending'), findsOneWidget);
  });
}
