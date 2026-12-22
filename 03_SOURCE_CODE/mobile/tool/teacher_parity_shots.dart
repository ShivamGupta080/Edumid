// Teacher app — PROTOTYPE PARITY screenshots (one per screen, 390x844).
// NOT part of `flutter test` (lives under tool/, CI never picks it up). Run:
//
//   flutter test tool/teacher_parity_shots.dart --update-goldens
//   python tool/teacher_sbs.py            # compose the side-by-side sheets
//
// Produces tool/shots/teacher_parity_<screen>_app.png at 390x844 logical
// (1170x2532 px @3x) — the exact viewport the prototype is captured at
// (`teacher_parity_<screen>_proto.png`), so the two can be diffed side by side.
// Every screen is reached through the REAL shell (bottom nav + More sheet),
// never by instantiating a screen directly, so the app bar / nav / spacing are
// part of the evidence. Data comes from a canned live-shaped stub: these shots
// prove LAYOUT parity, not the backend.
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/core/perf/perf_governor.dart';
import 'package:edumid_app/core/theme/hermes_theme.dart';
import 'package:edumid_app/teacher/teacher_app.dart';
import 'package:edumid_app/teacher/teacher_screens.dart';

Future<void> _loadFont(String family, List<String> paths) async {
  final loader = FontLoader(family);
  for (final p in paths) {
    final bytes = File(p).readAsBytesSync();
    loader.addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)));
  }
  await loader.load();
}

/// Live-shaped stub: the same field names the real `/teacher/*` contract
/// returns, so the shot proves the LAYOUT, not the wire.
class _ShotApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async => {
        'schoolName': 'Green Valley Public School',
        'principalName': 'Priya Verma',
        'schoolCode': 'GVPS-01',
        'counts': {'students': 148, 'staff': 12, 'classes': 5},
      };

  @override
  Future<Map<String, dynamic>> teacherProfile() async => {
        'data': {
          'id': 'u-t-1',
          'fullName': 'Priya Verma',
          'phone': '+91 98110 22334',
          'role': 'teacher',
          'designation': null,
          'employeeId': null,
        }
      };

  @override
  Future<Map<String, dynamic>> teacherHome() async => {
        'data': {
          'teacher': {'id': 'u-t-1', 'fullName': 'Priya Verma'},
          'dayProgress': {
            'done': 1,
            'total': 2,
            'pct': 50,
            'attendancePending': 1,
          },
          'stats': {
            'todayClasses': 2,
            'assignedStudents': 42,
            'attendancePending': 1,
            'unverified': 3,
            'missingPhotos': 4,
            'correctionRequests': 1,
            'proofsPending': 2,
            'projectDeadlineDays': null,
          },
          'classes': _classes,
          'timetableToday': _tt,
          'notifications': [
            {
              'id': 'nt-1',
              'title': 'ID card proof ready for review',
              'body': 'Front and back proof v2 is ready.',
              'status': 'unread',
            },
          ],
        },
        'meta': {
          'available': true,
          'unread': 1,
          'deadlineAvailable': false,
          'deadlineReason': 'no-deadline-table',
        },
      };

  static final List<Map<String, dynamic>> _classes = [
    {
      'id': 'cls-1',
      'name': 'Class 10-A',
      'classScope': '10-A',
      'students': 24,
      'withPhoto': 20,
      'verified': 18,
      'markedToday': true,
      'attendance': 'Completed',
      'proofStatus': 'Sent',
      'subjectTeacher': null,
    },
    {
      'id': 'cls-2',
      'name': 'Class 10-B',
      'classScope': '10-B',
      'students': 18,
      'withPhoto': 12,
      'verified': 9,
      'markedToday': false,
      'attendance': 'Pending',
      'proofStatus': 'Pending',
      'subjectTeacher': null,
    },
  ];

  static const List<Map<String, dynamic>> _tt = [
    {
      'id': 'tt-1',
      'period': 1,
      'startTime': '08:30',
      'endTime': '09:15',
      'subject': 'Mathematics',
      'room': 'R-204',
      'classId': 'cls-1',
      'className': 'Class 10-A',
    },
    {
      'id': 'tt-2',
      'period': 3,
      'startTime': '10:15',
      'endTime': '11:00',
      'subject': 'Mathematics',
      'room': 'R-208',
      'classId': 'cls-2',
      'className': 'Class 10-B',
    },
  ];

  @override
  Future<List<dynamic>> teacherClasses() async => _classes;

  @override
  Future<List<dynamic>> teacherStudents() async => [
        for (var i = 1; i <= 8; i++)
          {
            'id': 'st-$i',
            'name': 'Student $i',
            'fullName': 'Student $i Sharma',
            'admissionNo': 'ADM-2024-08$i',
            'rollNo': '10A-0$i',
            'classId': 'cls-1',
            'className': 'Class 10-A',
            'dob': null,
            'gender': null,
            'bloodGroup': null,
            'guardian': null,
            'address': null,
            'parentMobile': null,
            'photo': i.isEven ? 'Available' : 'Pending',
            'verifiedAt': i <= 5 ? '2026-11-02T10:00:00Z' : null,
            'dataStatus': i <= 5 ? 'verified' : 'pending',
          },
      ];

  @override
  Future<List<dynamic>> teacherProofQueue() async => [
        {'id': 'pf-1', 'className': 'Class 10-A', 'status': 'sent', 'count': 24},
      ];

  @override
  Future<List<dynamic>> teacherVerifyQueue() async => [
        {'id': 'st-2', 'fullName': 'Student 2 Sharma', 'className': 'Class 10-A'},
        {'id': 'st-4', 'fullName': 'Student 4 Sharma', 'className': 'Class 10-A'},
        {'id': 'st-6', 'fullName': 'Student 6 Sharma', 'className': 'Class 10-A'},
      ];

  @override
  Future<Map<String, dynamic>> teacherNotifications() async => {
        'data': {
          'notifications': [
            {
              'id': 'nt-1',
              'title': 'ID card proof ready for review',
              'body': 'Front and back proof v2 is ready.',
              'status': 'unread',
            },
          ],
          'unread': 1,
        }
      };

  @override
  Future<Map<String, dynamic>> teacherTimetable() async =>
      {'data': _tt, 'meta': {'available': true}};

  @override
  Future<List<dynamic>> teacherNotices() async => [
        {
          'id': 'nc-1',
          'title': 'Annual day rehearsal',
          'body': 'Rehearsal at 2 PM in the auditorium.',
          'createdAt': '2026-12-20T09:00:00Z',
          'readAt': null,
          'targetScope': 'full_school',
        },
      ];

  @override
  Future<List<dynamic>> attendanceRoster(String classId) async => [
        for (var i = 1; i <= 6; i++)
          {
            'id': 'st-$i',
            'fullName': 'Student $i Sharma',
            'admissionNo': 'ADM-2024-08$i',
            'rollNo': '10A-0$i',
            'attendance': null,
          },
      ];

  @override
  Future<Map<String, dynamic>> attendanceSummary(Map<String, dynamic> q) async =>
      {'data': {'present': 0, 'absent': 0, 'late': 0, 'total': 6}};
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

  /// Boots the REAL TeacherApp shell at 390x844 (the prototype's viewport).
  Future<void> boot(WidgetTester tester) async {
    tester.view.physicalSize = const Size(1170, 2532);
    tester.view.devicePixelRatio = 3.0;
    addTearDown(tester.view.reset);
    final gov = PerfGovernor();
    await tester.pumpWidget(PerfScope(
      governor: gov,
      child: MaterialApp(
        debugShowCheckedModeBanner: false,
        // The prototype is `<html data-theme="light">` (`teacher_app_hermes.html:2`)
        // and the app's default is light, so the shot must boot light.
        theme: buildHermesTheme(Brightness.light, PerfTier.full),
        home: TeacherApp(api: _ShotApi()),
      ),
    ));
    // Full tier keeps looping motion → never pumpAndSettle.
    for (var i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }
    while (tester.takeException() != null) {}
  }

  Future<void> shot(WidgetTester tester, String screen) async {
    await tester.pump(const Duration(milliseconds: 500));
    await expectLater(find.byType(MaterialApp),
        matchesGoldenFile('shots/teacher_parity_${screen}_app.png'));
  }

  /// Taps a widget by its text, scrolling the VERTICAL list until it is really
  /// on screen, then proves the tap landed (same lesson as the parent harness:
  /// a silent miss captured six identical PNGs).
  Future<void> tapText(WidgetTester tester, String text) async {
    final f = find.text(text);
    if (f.evaluate().isEmpty) {
      final vertical = find.byWidgetPredicate(
          (w) => w is Scrollable && w.axisDirection == AxisDirection.down);
      // `.last` first: a modal bottom sheet (the More sheet) is pushed AFTER the
      // page list, so its scrollable is the later one.
      var done = false;
      if (vertical.evaluate().isNotEmpty) {
        try {
          await tester.scrollUntilVisible(f, 200,
              scrollable: vertical.last, maxScrolls: 60);
          done = true;
        } catch (_) {
          done = false;
        }
      }
      if (!done) {
        await tester.scrollUntilVisible(f, 200,
            scrollable: find.byType(Scrollable).last, maxScrolls: 60);
      }
    } else {
      await tester.ensureVisible(f.first);
    }
    await tester.pump(const Duration(milliseconds: 120));
    await tester.tap(f.first, warnIfMissed: true);
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }
    while (tester.takeException() != null) {}
  }

  testWidgets('parity shot — home', (tester) async {
    await boot(tester);
    expect(find.byType(TeacherHomeScreen), findsOneWidget);
    await shot(tester, 'home');
  });

  testWidgets('parity shot — classes', (tester) async {
    await boot(tester);
    await tapText(tester, 'Classes');
    expect(find.byType(TeacherClassesScreen), findsOneWidget,
        reason: 'the shot must be the classes screen, not the screen we came from');
    await shot(tester, 'classes');
  });

  testWidgets('parity shot — attendance', (tester) async {
    await boot(tester);
    await tapText(tester, 'Attendance');
    expect(find.byType(TeacherAttendanceScreen), findsOneWidget);
    await shot(tester, 'attendance');
  });

  testWidgets('parity shot — students', (tester) async {
    await boot(tester);
    await tapText(tester, 'Classes');
    await tapText(tester, 'Student List');
    expect(find.byType(TeacherStudentsScreen), findsOneWidget);
    await shot(tester, 'students');
  });

  testWidgets('parity shot — timetable', (tester) async {
    await boot(tester);
    await tapText(tester, 'More');
    await tapText(tester, 'Timetable');
    await shot(tester, 'timetable');
  });

  testWidgets('parity shot — profile', (tester) async {
    await boot(tester);
    await tapText(tester, 'More');
    await tapText(tester, 'Profile');
    expect(find.byType(TeacherProfileScreen), findsOneWidget);
    await shot(tester, 'profile');
  });
}
