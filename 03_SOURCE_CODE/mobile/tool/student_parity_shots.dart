// Student app — PROTOTYPE PARITY screenshots (one per screen, 390x844).
// NOT part of `flutter test` (lives under tool/, CI never picks it up). Run:
//
//   flutter test tool/student_parity_shots.dart --update-goldens
//   node tool/student_proto_shots.js      # needs a local http server on :8199
//   python tool/student_sbs.py            # compose the side-by-side sheets
//
// Produces tool/shots/student_parity_<screen>_app.png at 390x844 logical
// (1170x2532 px @3x) — the exact viewport the prototype is captured at
// (`student_parity_<screen>_proto.png`), so the two can be diffed side by side.
//
// The shell chrome is reproduced from the prototype's own `appbarFor()` map
// (`student_app_hermes.html:3062-3078`: title, sub, back arrow) instead of
// booting `StudentApp`, because `StudentApp` → `principal_widgets` →
// `login_screen` → `role_router` → the parent lane, which was mid-refactor in
// this worktree. The screens themselves are the REAL widgets under test; only
// the app bar is a stand-in with the prototype's exact strings.
// Data comes from a canned live-shaped stub: these shots prove LAYOUT parity,
// not the backend.
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/core/perf/perf_governor.dart';
import 'package:edumid_app/core/theme/hermes_theme.dart';
import 'package:edumid_app/student/student_attendance_screen.dart';
import 'package:edumid_app/student/student_documents_screen.dart';
import 'package:edumid_app/student/student_home_screen.dart';
import 'package:edumid_app/student/student_more_screen.dart';
import 'package:edumid_app/student/student_timetable_screen.dart';

Future<void> _loadFont(String family, List<String> paths) async {
  final loader = FontLoader(family);
  for (final p in paths) {
    final bytes = File(p).readAsBytesSync();
    loader.addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)));
  }
  await loader.load();
}

/// Live-shaped stub: the same field names the real `/student/*` contract
/// returns, so the shot proves the LAYOUT, not the wire.
class _ShotApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async => {
        'schoolName': 'Green Valley Public School',
        'schoolCode': 'GVPS-01',
      };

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

  static const List<Map<String, dynamic>> _months = [
    {'month': '2026-12', 'present': 17, 'absent': 2, 'late': 1, 'leave': 0,
     'workingDays': 21, 'marks': 20, 'percent': 85},
    {'month': '2026-11', 'present': 18, 'absent': 3, 'late': 0, 'leave': 0,
     'workingDays': 21, 'marks': 21, 'percent': 86},
  ];

  @override
  Future<Map<String, dynamic>> studentHome() async => {
        'data': {
          'student': {
            'id': 'stu-1',
            'fullName': 'Aarav Sharma',
            'admissionNo': 'ADM-2024-0871',
            'rollNo': '10A-23',
            'className': 'Class 10-A',
            'schoolName': 'Green Valley Public School',
            'schoolCode': 'GVPS-01',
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
            'months': _months,
            'term': {'present': 35, 'absent': 5, 'late': 1, 'leave': 0,
                     'workingDays': 42, 'marks': 41, 'percent': 85},
            'available': true,
          },
          'notices': {
            'items': [
              {'title': 'Annual Sports Day', 'body': 'On 27 Dec 2026 at the main ground',
               'targetScope': 'school', 'createdAt': '2026-12-18T09:00:00.000Z'},
              {'title': 'Fee reminder · Term 2', 'body': 'Due before 31 Dec',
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
              {'period': 2, 'startTime': '08:50:00', 'endTime': '09:35:00',
               'subject': 'Science', 'room': '07', 'teacherName': 'Mr. Rao'},
              {'period': 3, 'startTime': '09:40:00', 'endTime': '10:25:00',
               'subject': 'English', 'room': '04', 'teacherName': 'Ms. Khan'},
            ],
            'dayOfWeek': 1,
            'available': true,
          },
          'fees': {'upiId': 'greenvalley@upi', 'feeAmount': '4500'},
        },
        'meta': {'available': true},
      };

  @override
  Future<Map<String, dynamic>> studentAttendance({String? month}) async => {
        'data': [
          for (var d = 1; d <= 20; d++)
            {
              'id': 'a$d',
              'attDate': '2026-12-${d.toString().padLeft(2, '0')}',
              'status': d % 7 == 0
                  ? 'absent'
                  : d % 5 == 0
                      ? 'late'
                      : 'present',
            },
        ],
        'meta': {'months': _months, 'term': {'percent': 85, 'workingDays': 42},
                 'leaveSupported': false},
      };

  @override
  Future<Map<String, dynamic>> studentTimetable() async => {
        'data': [
          {'period': 1, 'startTime': '08:00:00', 'endTime': '08:45:00',
           'subject': 'Mathematics', 'room': '12', 'teacherName': 'Ms. Iyer'},
          {'period': 2, 'startTime': '08:50:00', 'endTime': '09:35:00',
           'subject': 'Science', 'room': '07', 'teacherName': 'Mr. Rao'},
          {'period': 3, 'startTime': '09:40:00', 'endTime': '10:25:00',
           'subject': 'English', 'room': '04', 'teacherName': 'Ms. Khan'},
          {'period': 4, 'startTime': '10:45:00', 'endTime': '11:30:00',
           'subject': 'Hindi', 'room': '09', 'teacherName': 'Ms. Gupta'},
        ],
        'meta': {'dayOfWeek': 1, 'available': true},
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
          {'docKind': 'report_card', 'title': 'Term 1 Report Card',
           'visibility': 'authorised',
           'url': '/api/v1/files/report-t1.pdf',
           'createdAt': '2026-12-01T09:00:00.000Z'},
        ],
        'meta': {'available': true},
      };

  @override
  Future<Map<String, dynamic>> studentIdCard() async => {'data': {}};

  @override
  Future<Map<String, dynamic>> studentIdCardPayload() async => {'data': {}};

  @override
  Future<List<dynamic>> studentIdCardEvents() async => [];

  @override
  Future<Map<String, dynamic>> studentReprints() async => {
        'data': [],
        'meta': {'available': false, 'reason': 'no-reprint-rows'},
      };

  @override
  Future<Map<String, dynamic>> studentTransport() async =>
      {'data': null, 'meta': {'available': false, 'reason': 'no-assignment'}};

  @override
  Future<Map<String, dynamic>> transportLiveMe() async =>
      {'data': null, 'meta': {'available': false, 'reason': 'no-assignment'}};

  @override
  Future<List<dynamic>> studentNotices() async => [];

  @override
  Future<Map<String, dynamic>> studentSchoolExtras() async => {'data': {}};
}

void main() {
  setUpAll(() async {
    SharedPreferences.setMockInitialValues({});
    await _loadFont('Inter', [
      'assets/fonts/Inter-Regular.ttf',
      'assets/fonts/Inter-Medium.ttf',
      'assets/fonts/Inter-SemiBold.ttf',
      'assets/fonts/Inter-Bold.ttf',
    ]);
    await _loadFont('SpaceGrotesk', [
      'assets/fonts/SpaceGrotesk-Medium.ttf',
      'assets/fonts/SpaceGrotesk-Bold.ttf',
    ]);
    await _loadFont('RobotoFlex', ['assets/fonts/RobotoFlex-Variable.ttf']);
    await _loadFont('MaterialIcons', [
      'C:/flutter/bin/cache/artifacts/material_fonts/materialicons-regular.otf',
    ]);
  });

  /// Mounts a screen at 390x844 with the prototype's own app bar strings
  /// (`appbarFor()`, `:3062-3078`).
  Future<void> mount(
    WidgetTester tester,
    Widget screen, {
    required String title,
    required String sub,
    bool back = false,
  }) async {
    tester.view.physicalSize = const Size(1170, 2532);
    tester.view.devicePixelRatio = 3.0;
    addTearDown(tester.view.reset);
    final gov = PerfGovernor();
    await tester.pumpWidget(PerfScope(
      governor: gov,
      child: MaterialApp(
        debugShowCheckedModeBanner: false,
        // The prototype is `<html data-theme="light">` (`:2`).
        theme: buildHermesTheme(Brightness.light, PerfTier.full),
        home: Scaffold(
          appBar: AppBar(
            automaticallyImplyLeading: back,
            title: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(title, style: const TextStyle(fontSize: 17)),
                if (sub.isNotEmpty)
                  Text(sub,
                      style: const TextStyle(fontSize: 11, height: 1.2)),
              ],
            ),
          ),
          body: screen,
        ),
      ),
    ));
    // Full tier keeps looping motion → never pumpAndSettle.
    for (var i = 0; i < 14; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }
    while (tester.takeException() != null) {}
  }

  Future<void> shot(WidgetTester tester, String screen) async {
    await tester.pump(const Duration(milliseconds: 500));
    await expectLater(find.byType(MaterialApp),
        matchesGoldenFile('shots/student_parity_${screen}_app.png'));
  }

  testWidgets('parity shot — home', (tester) async {
    await mount(tester, StudentHomeScreen(api: _ShotApi(), schoolName: 'Green Valley Public School'),
        title: 'EdumID', sub: 'Green Valley Public School');
    expect(find.byType(StudentHomeScreen), findsOneWidget);
    await shot(tester, 'home');
  });

  // The ID-card screen lives in `student_live_screens.dart`, which imports
  // `principal_widgets.dart` → `login_screen.dart` → `role_router.dart` → the
  // parent lane. While that lane is mid-refactor this worktree cannot compile
  // it, so the idcard app shot is produced after it compiles:
  //
  //   flutter test tool/student_parity_shots.dart --update-goldens
  //
  // (uncomment the block below). The prototype side is already captured.
  //
  // testWidgets('parity shot — idcard', (tester) async {
  //   await mount(
  //       tester,
  //       StudentIdCardLiveScreen(
  //           api: _ShotApi(),
  //           onBlocked: (_, __) {},
  //           schoolName: 'Green Valley Public School',
  //           schoolCode: 'GVPS-01',
  //           onCard: (_) {}),
  //       title: 'Digital ID',
  //       sub: 'Watermarked PDF · QR',
  //       back: true);
  //   expect(find.byType(StudentIdCardLiveScreen), findsOneWidget);
  //   await shot(tester, 'idcard');
  // });

  testWidgets('parity shot — attendance', (tester) async {
    await mount(tester, StudentAttendanceScreen(api: _ShotApi(), schoolName: 'Green Valley Public School'),
        title: 'Attendance', sub: '2026-27', back: true);
    expect(find.byType(StudentAttendanceScreen), findsOneWidget);
    await shot(tester, 'attendance');
  });

  testWidgets('parity shot — timetable', (tester) async {
    await mount(tester, StudentTimetableScreen(api: _ShotApi(), schoolName: 'Green Valley Public School'),
        title: 'Timetable', sub: 'Class 10-A', back: true);
    expect(find.byType(StudentTimetableScreen), findsOneWidget);
    await shot(tester, 'timetable');
  });

  testWidgets('parity shot — more', (tester) async {
    await mount(
        tester,
        const StudentMoreScreen(
            schoolName: 'Green Valley Public School',
            schoolCode: 'GVPS-01',
            studentName: 'Aarav Sharma'),
        title: 'More', sub: 'Settings & account');
    expect(find.byType(StudentMoreScreen), findsOneWidget);
    await shot(tester, 'more');
  });

  testWidgets('parity shot — documents', (tester) async {
    await mount(tester, StudentDocumentsScreen(api: _ShotApi(), schoolName: 'Green Valley Public School'),
        title: 'Documents', sub: 'Permission-controlled', back: true);
    expect(find.byType(StudentDocumentsScreen), findsOneWidget);
    await shot(tester, 'documents');
  });
}
