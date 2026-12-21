// Principal app — light/dark visual evidence for the Hermes theme pass
// (role 4 of 8). NOT part of `flutter test` (it lives under tool/, so CI never
// picks it up). Run:
//
//   flutter test tool/principal_shots.dart --update-goldens
//
// Produces tool/shots/principal_home_{light,dark}.png at 360x800 logical
// (1080x2400 px @3x). Data comes from a canned stub — the same live-shaped
// rows the wiring test uses — so the shot proves the THEME, not the backend.
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show FontLoader;
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/core/perf/perf_governor.dart';
import 'package:edumid_app/core/theme/hermes_theme.dart';
import 'package:edumid_app/principal/principal_app.dart';

/// Goldens run with the Ahem test font (every glyph a solid box) unless the
/// real families are loaded — load the SAME bundled fonts the app ships so the
/// shot is real UI, not boxes.
Future<void> _loadFont(String family, List<String> paths) async {
  final loader = FontLoader(family);
  for (final p in paths) {
    final bytes = File(p).readAsBytesSync();
    loader.addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)));
  }
  await loader.load();
}

class _ShotApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async => const [];

  @override
  Future<List<dynamic>> clientShipments() async => const [];

  @override
  Future<List<dynamic>> reprintRequests() async => const [];

  @override
  Future<List<dynamic>> schoolComplaints() async => const [];

  @override
  Future<List<dynamic>> transportDrivers() async => const [];

  @override
  Future<Map<String, dynamic>> schoolProfile() async => const {};

  @override
  Future<Map<String, dynamic>> attendanceSummary(
          Map<String, dynamic> query) async =>
      {
        'classes': [
          {'classId': 'c1', 'className': 'Grade 6 - A', 'present': 30, 'total': 34},
        ],
      };

  @override
  Future<Map<String, dynamic>> schoolOverview() async => {
        'schoolName': 'EdumID Demo School',
        'principalName': 'Demo Principal',
        'academicYear': '2026-27',
        'counts': {'students': 428, 'staff': 27, 'classes': 14},
        'attendanceToday': {'present': 401, 'total': 428},
        'pendingProofs': 2,
      };

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => [
        {'id': 'c1', 'name': 'Grade 6 - A', 'studentCount': 34},
        {'id': 'c2', 'name': 'Grade 6 - B', 'studentCount': 31},
      ];

  @override
  Future<List<dynamic>> clientOrders() async => [
        {'id': 'o1', 'orderNo': 'PO-1', 'projectName': 'ID Cards 2026', 'status': 'in_production'},
        {'id': 'o3', 'orderNo': 'PO-3', 'projectName': 'Staff Cards', 'status': 'dispatched'},
      ];

  @override
  Future<List<dynamic>> schoolAttendanceTrend({int days = 14}) async => [
        {'date': '2026-12-15', 'present': 401, 'total': 428},
        {'date': '2026-12-16', 'present': 412, 'total': 428},
        {'date': '2026-12-17', 'present': 396, 'total': 428},
      ];

  @override
  Future<List<dynamic>> schoolNotices() async => [
        {'id': 'n1', 'title': 'Annual Day rehearsal', 'body': 'Grade 6-8', 'createdAt': '2026-12-18'},
      ];
}

void main() {
  setUpAll(() async {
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

  Future<void> shot(WidgetTester tester, Brightness brightness, double height,
      String file) async {
    tester.view.physicalSize = Size(1080, height * 3);
    tester.view.devicePixelRatio = 3.0;
    addTearDown(tester.view.reset);
    // PerfGovernor default = Full tier → every motion layer renders (that is
    // what the screenshots must prove; the Ultra/flat tier is proven by the
    // widget tests, not here).
    await tester.pumpWidget(
      PerfScope(
        governor: PerfGovernor(),
        child: MaterialApp(
          debugShowCheckedModeBanner: false,
          theme: buildHermesTheme(brightness, PerfTier.full),
          home: PrincipalApp(api: _ShotApi(), role: 'school_admin'),
        ),
      ),
    );
    // No pumpAndSettle: the Full tier runs looping IconMotion/CountUp, so
    // settle would never return. Pump a fixed window instead.
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 60));
    await tester.pump(const Duration(milliseconds: 900));
    // No exception swallowing: a RenderFlex overflow must FAIL the shot run.
    expect(tester.takeException(), isNull);
    await expectLater(find.byType(MaterialApp), matchesGoldenFile(file));
  }

  for (final brightness in [Brightness.light, Brightness.dark]) {
    final name = brightness == Brightness.light ? 'light' : 'dark';
    testWidgets('principal home · $name', (tester) async {
      await shot(tester, brightness, 800, 'shots/principal_home_$name.png');
    });
  }

  // One tall frame so the whole dashboard (stat grid, quick actions, attendance
  // week, notices) is in the evidence, not just the fold.
  testWidgets('principal home · light · full dashboard', (tester) async {
    await shot(tester, Brightness.light, 1600,
        'shots/principal_home_light_full.png');
  });
}
