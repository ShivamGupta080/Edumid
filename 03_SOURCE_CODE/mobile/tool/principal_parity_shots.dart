// Principal app — PROTOTYPE PARITY screenshots (one per screen, 390x844).
// NOT part of `flutter test` (lives under tool/, CI never picks it up). Run:
//
//   flutter test tool/principal_parity_shots.dart --update-goldens
//
// Produces tool/shots/principal_parity_<screen>_app.png at 390x844 logical
// (1170x2532 px @3x) — the exact viewport the prototype is captured at
// (`tool/principal_proto_shots.js` → `principal_parity_<screen>_proto.png`), so
// the two can be diffed side by side (`tool/principal_sbs.py`).
// Every screen is reached through the REAL shell (bottom nav + More sheet +
// quick actions), never by instantiating a screen directly, so the app bar /
// nav / spacing are part of the evidence. Data comes from a canned
// live-shaped stub: these shots prove LAYOUT parity, not the backend.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/core/perf/perf_governor.dart';
import 'package:edumid_app/core/theme/hermes_theme.dart';
import 'package:edumid_app/principal/principal_app.dart';
import 'package:edumid_app/principal/principal_extras.dart';
import 'package:edumid_app/principal/principal_home.dart';
import 'package:edumid_app/principal/principal_members.dart';
import 'package:edumid_app/principal/principal_ops.dart';
import 'package:edumid_app/principal/principal_studio.dart';

Future<void> _loadFont(String family, List<String> paths) async {
  final loader = FontLoader(family);
  for (final p in paths) {
    final bytes = File(p).readAsBytesSync();
    loader.addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)));
  }
  await loader.load();
}

/// Live-shaped rows (the same field names the real reads return) so the shot
/// shows the real layout with content, not an empty state.
class _ShotApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async => {
        'schoolName': 'Green Valley Public School',
        'principalName': 'Dr. Rajesh Khanna',
        'academicYear': '2026-27',
        'counts': {'students': 431, 'staff': 6, 'classes': 10, 'teachers': 12},
        'attendanceToday': {'present': 399, 'total': 431},
        'pendingProofs': 5,
      };

  @override
  Future<Map<String, dynamic>> schoolProfile() async => {
        'schoolName': 'Green Valley Public School',
        'campusName': 'Main Campus · Noida',
        'counts': {'students': 431, 'teachers': 12, 'classes': 10, 'staff': 6},
      };

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async => [
        {
          'id': 's1', 'fullName': 'Ishita Rao', 'admissionNo': 'ADM-2024-0661',
          'className': '10A', 'rollNo': '10A-12', 'status': 'active',
        },
        {
          'id': 's2', 'fullName': 'Aryan Gupta', 'admissionNo': 'ADM-2024-0802',
          'className': '9A', 'rollNo': '9A-26', 'status': 'active',
        },
      ];

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => [
        {'id': 'c1', 'name': 'Class 6A', 'section': 'A', 'studentCount': 1},
        {'id': 'c2', 'name': 'Class 6B', 'section': 'B', 'studentCount': 0},
      ];

  @override
  Future<List<dynamic>> schoolTeachers() async => [
        {
          'id': 't1', 'fullName': 'Anita Desai', 'designation': 'TGT',
          'subject': 'Mathematics', 'employeeNo': 'TCH-0101',
          'phone': '+91 98200 10001', 'status': 'active',
        },
        {
          'id': 't2', 'fullName': 'Rohit Kulkarni', 'designation': 'TGT',
          'subject': 'Science', 'employeeNo': 'TCH-0102',
          'phone': '+91 98200 10002', 'status': 'active',
        },
      ];

  @override
  Future<List<dynamic>> schoolStaff() async => [
        {'id': 'st1', 'fullName': 'Sunita Rao', 'designation': 'Admin', 'status': 'active'},
      ];

  @override
  Future<Map<String, dynamic>> attendanceSummary(Map<String, dynamic> query) async => {
        'total': 431,
        'present': 399,
        'absent': 32,
        'classes': [
          {'classId': 'c1', 'className': '6A', 'present': 40, 'total': 42},
          {'classId': 'c2', 'className': '6B', 'present': 35, 'total': 38},
        ],
      };

  @override
  Future<List<dynamic>> schoolAttendanceTrend({int days = 14}) async => [
        {'date': '2026-12-15', 'present': 405, 'total': 431},
        {'date': '2026-12-16', 'present': 398, 'total': 431},
        {'date': '2026-12-17', 'present': 411, 'total': 431},
      ];

  @override
  Future<List<dynamic>> schoolNotices() async => [
        {
          'id': 'n1', 'title': 'Proof review window open — Annual ID Cards',
          'body': 'v2 proofs for Class 10 & 9 pending your approval.',
          'createdAt': '2026-12-21T09:40:00Z', 'category': 'Proof',
        },
        {
          'id': 'n2', 'title': 'Annual Sports Day — schedule released',
          'body': 'Events run 20 Dec. Class-wise practice starts Monday.',
          'createdAt': '2026-12-20T15:12:00Z', 'category': 'Event',
        },
      ];

  @override
  Future<List<dynamic>> schoolProofs() async => [
        {
          'id': 'PF-3301', 'status': 'pending', 'version': 2,
          'createdAt': '2026-12-18T06:30:00Z', 'designName': 'Eco Green',
          'studentId': null, 'studentName': null, 'admissionNo': null,
        },
      ];

  @override
  Future<List<dynamic>> schoolDelegations() async => const [];

  @override
  Future<List<dynamic>> schoolDesignProjects() async => [
        {
          'id': 'p1', 'name': 'Annual ID Card 2026–27', 'status': 'in_review',
          'designCount': 5, 'dueAt': '2026-12-15',
        },
      ];

  @override
  Future<List<dynamic>> schoolComplaints() async => const [];

  @override
  Future<List<dynamic>> transportDrivers() async => const [];

  @override
  Future<List<dynamic>> reprintRequests() async => const [];

  @override
  Future<List<dynamic>> clientShipments() async => const [];

  @override
  Future<List<dynamic>> clientOrders() async => [
        {
          'id': 'o1', 'orderNo': 'PO-1', 'projectName': 'Annual ID Cards 2026-27',
          'productKind': 'ID Card', 'status': 'in_production',
        },
      ];

  @override
  Future<Map<String, dynamic>> schoolReports() async => {
        'attendance': {'pct': 93},
      };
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

  /// Boots the REAL PrincipalApp shell at 390x844 (the prototype's viewport).
  Future<void> boot(WidgetTester tester) async {
    tester.view.physicalSize = const Size(1170, 2532);
    tester.view.devicePixelRatio = 3.0;
    addTearDown(tester.view.reset);
    final gov = PerfGovernor();
    await tester.pumpWidget(PerfScope(
      governor: gov,
      child: MaterialApp(
        debugShowCheckedModeBanner: false,
        // Default theme is LIGHT (`app_theme_store.dart`) and the prototype
        // truth is `<html data-theme="light">`, so the shot must boot light.
        theme: buildHermesTheme(Brightness.light, PerfTier.full),
        home: PrincipalApp(api: _ShotApi(), role: 'school_admin'),
      ),
    ));
    // Full tier keeps looping motion → never pumpAndSettle.
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }
    while (tester.takeException() != null) {}
  }

  Future<void> shot(WidgetTester tester, String screen) async {
    await tester.pump(const Duration(milliseconds: 400));
    // Text dump next to the PNG: the same viewport text the prototype capture
    // writes (`principal_<screen>_proto.txt`), so the two can be diffed without
    // eyes (vision_analyze 404s on this host).
    final texts = find
        .byType(Text)
        .evaluate()
        .map((e) => (e.widget as Text).data)
        .whereType<String>()
        .toList();
    File('tool/shots/principal_${screen}_app.txt')
        .writeAsStringSync(texts.join('\n'));
    await expectLater(find.byType(MaterialApp),
        matchesGoldenFile('shots/principal_parity_${screen}_app.png'));
  }

  /// Taps a widget by its text, scrolling the VERTICAL list until it is really
  /// on screen, then proves the tap landed (a silent miss produced identical
  /// PNGs in the parent round — same guard here).
  ///
  /// `last: true` picks the LAST match: the datahome hero and its section card
  /// both print "Students"/"Teachers"/"Classes", and only the section card is
  /// the tappable one; on the home screen the More-sheet item sits after the
  /// screen's own copies of the same label.
  Future<void> tapText(WidgetTester tester, String text, {bool last = false}) async {
    final f = find.text(text);
    final target = last ? f.last : f.first;
    if (f.evaluate().isEmpty) {
      // Drag the innermost ListView (the More sheet's list sits above the
      // screen's own list) until the label is really built, then tap.
      final list = find.byType(ListView).last;
      for (var i = 0; i < 8 && f.evaluate().isEmpty; i++) {
        await tester.drag(list, const Offset(0, -220), warnIfMissed: false);
        await tester.pump(const Duration(milliseconds: 120));
      }
    } else {
      await tester.ensureVisible(target);
    }
    await tester.pump(const Duration(milliseconds: 120));
    await tester.tap(target, warnIfMissed: true);
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }
    while (tester.takeException() != null) {}
  }

  testWidgets('parity shot — home', (tester) async {
    await boot(tester);
    expect(find.byType(PrincipalHomeScreen), findsOneWidget);
    await shot(tester, 'home');
  });

  testWidgets('parity shot — datahome', (tester) async {
    await boot(tester);
    await tapText(tester, 'Data');
    expect(find.byType(DataHomeScreen), findsOneWidget);
    await shot(tester, 'datahome');
  });

  testWidgets('parity shot — students', (tester) async {
    await boot(tester);
    await tapText(tester, 'Data');
    expect(find.byType(DataHomeScreen), findsOneWidget);
    await tapText(tester, 'Students', last: true);
    expect(find.byType(IdCardTrackerScreen), findsOneWidget,
        reason: 'the shot must be the student roster, not the hub');
    await shot(tester, 'students');
  });

  testWidgets('parity shot — classes', (tester) async {
    await boot(tester);
    await tapText(tester, 'Data');
    expect(find.byType(DataHomeScreen), findsOneWidget);
    await tapText(tester, 'Classes', last: true);
    expect(find.byType(ClassesScreen), findsOneWidget);
    await shot(tester, 'classes');
  });

  testWidgets('parity shot — teachers', (tester) async {
    await boot(tester);
    await tapText(tester, 'More');
    await tapText(tester, 'Teachers', last: true);
    expect(find.byType(TeachersScreen), findsOneWidget);
    await shot(tester, 'teachers');
  });

  testWidgets('parity shot — attendance', (tester) async {
    await boot(tester);
    await tapText(tester, 'Attendance');
    expect(find.byType(AttendanceScreen), findsOneWidget);
    await shot(tester, 'attendance');
  });

  testWidgets('parity shot — notices', (tester) async {
    await boot(tester);
    await tapText(tester, 'More');
    await tapText(tester, 'Notices', last: true);
    expect(find.byType(NoticesScreen), findsOneWidget);
    await shot(tester, 'notices');
  });

  testWidgets('parity shot — proofs', (tester) async {
    await boot(tester);
    await tapText(tester, 'Correction requests');
    expect(find.byType(ProofsScreen), findsOneWidget);
    await shot(tester, 'proofs');
  });

  testWidgets('parity shot — studio', (tester) async {
    await boot(tester);
    // The Design Studio quick action sits below the fold: scroll the home list
    // until the tile is really built, then tap it.
    final homeList = find.byType(ListView).first;
    for (var i = 0; i < 8 && find.text('Design Studio').evaluate().isEmpty; i++) {
      await tester.drag(homeList, const Offset(0, -250), warnIfMissed: false);
      await tester.pump(const Duration(milliseconds: 120));
    }
    await tapText(tester, 'Design Studio', last: true);
    expect(find.byType(StudioScreen), findsOneWidget);
    await shot(tester, 'studio');
  });

  testWidgets('parity shot — profile', (tester) async {
    await boot(tester);
    await tapText(tester, 'More');
    await tapText(tester, 'My Profile', last: true);
    expect(find.byType(ProfileScreen), findsOneWidget);
    await shot(tester, 'profile');
  });
}
