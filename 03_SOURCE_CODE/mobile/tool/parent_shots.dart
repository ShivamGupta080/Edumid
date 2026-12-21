// Parent app — visual/motion evidence for the Hermes UI bundle
// (HERMES_UI_HANDOFF.md §10). NOT part of `flutter test` (it lives under tool/,
// so CI never picks it up). Run:
//
//   flutter test tool/parent_shots.dart --update-goldens
//
// Produces tool/shots/parent_*.png at 360x800 logical (1080x2400 px @3x):
//   parent_home_dark_t0.png / _t06.png / _t12.png — the dashboard 0.6 s apart
//     (aurora drift + entrance stagger + count-up move between frames);
//   parent_splash_t0.png / _t1.png                — the Full splash, start + 1 s;
//   parent_home_ultra.png                         — Ultra tier (flat, hairline);
//   parent_tier_chip.png                          — the "Animations · …" chip.
// Data comes from a canned stub (same live-shaped rows as the wiring test), so
// the shots prove the THEME + MOTION, not the backend.
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show FontLoader;
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/core/perf/perf_governor.dart';
import 'package:edumid_app/core/theme/hermes_theme.dart';
import 'package:edumid_app/features/splash/hermes_splash.dart';
import 'package:edumid_app/parent/parent_data.dart';
import 'package:edumid_app/parent/parent_hermes.dart';
import 'package:edumid_app/parent/parent_live.dart';
import 'package:edumid_app/parent/parent_screens.dart';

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
  Future<Map<String, dynamic>> parentProfile() async => {
        'data': {
          'id': 'u-1',
          'fullName': 'Rakesh Sharma',
          'phone': '+91 98123 45543',
          'role': 'parent',
        }
      };

  @override
  Future<List<dynamic>> parentWards() async => [
        {
          'id': 'ward-uuid-1',
          'full_name': 'Aarav Sharma',
          'class_name': 'Class 10-A',
          'admission_no': 'ADM-2024-0871',
          'roll_no': '10A-23',
          'status': 'active',
          'class_id': 'cls-1',
        },
      ];

  @override
  Future<List<dynamic>> parentAttendance({int limit = 60}) async => [
        {
          'id': 'a1', 'studentId': 'ward-uuid-1', 'classId': 'cls-1',
          'date': '2026-11-03T00:00:00Z', 'period': '1', 'status': 'present',
          'studentName': 'Aarav Sharma',
        },
        {
          'id': 'a2', 'studentId': 'ward-uuid-1', 'classId': 'cls-1',
          'date': '2026-11-04T00:00:00Z', 'period': '1', 'status': 'absent',
          'studentName': 'Aarav Sharma',
        },
      ];

  @override
  Future<List<dynamic>> parentIdCardStatus() async => [
        {
          'id': 'ward-uuid-1',
          'fullName': 'Aarav Sharma',
          'admissionNo': 'ADM-2024-0871',
          'hasPhoto': true,
        },
      ];

  @override
  Future<List<dynamic>> parentProofs() async => [
        {
          'id': 'p1', 'projectId': 'pr-1', 'version': 2, 'status': 'sent',
          'createdAt': '2026-11-21T14:32:00Z', 'studentId': 'ward-uuid-1',
          'studentName': 'Aarav Sharma',
        },
      ];

  @override
  Future<List<dynamic>> parentNotices() async => [
        {
          'id': 'n1', 'title': 'Mid-Term Examination Schedule Released',
          'body': 'Class 10 mid-term exams begin 12 Jan 2027.',
          'createdAt': '2026-12-01T09:40:00Z',
        },
      ];

  @override
  Future<List<dynamic>> parentCorrections() async => const [];

  @override
  Future<Map<String, dynamic>> parentTransport() async => {
        'data': [
          {
            'studentId': 'ward-uuid-1',
            'studentName': 'Aarav Sharma',
            'route': 'Route 7 · North Campus',
            'driverName': 'Manoj Verma',
            'vehicle': 'MH-12 AB 9021',
            'tripActive': true,
          },
        ],
      };

  @override
  Future<Map<String, dynamic>> transportLiveMe() async => {
        'data': [
          {
            'studentId': 'ward-uuid-1',
            'studentName': 'Aarav Sharma',
            'status': 'active',
            'tripActive': true,
            'route': 'Route 7 · North Campus',
            'vehicle': 'MH-12 AB 9021',
            'driverName': 'Manoj Verma',
            'fix': null,
            'stops': <dynamic>[],
            'etaSeconds': 240,
            'school': {'name': 'EdumID Demo Public School'},
          },
        ],
      };

  @override
  Future<Map<String, dynamic>> notifications() async => {
        'notifications': [
          {
            'id': 'nt-1', 'title': 'ID card proof ready for review',
            'body': 'Front and back proof v2 is ready.', 'status': 'unread',
          },
        ],
        'unread': 1,
      };
}

void main() {
  setUpAll(() async {
    // No platform channels in a widget test: give the governor a fake store so
    // setPref() resolves instead of hanging on a MissingPluginException.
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

  Future<ParLiveController> loadLive() async {
    final c = ParLiveController(_ShotApi());
    await c.load();
    return c;
  }

  Widget dashboard(ParLiveController c, Api api) => Scaffold(
        body: ParentHomeScreen(
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          onSelectWard: (_) {},
          live: c,
          api: api,
        ),
      );

  Future<WidgetTester> boot(WidgetTester tester, PerfGovernor gov,
      PerfTier tier, Widget home) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 3.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(PerfScope(
      governor: gov,
      child: MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: buildHermesTheme(Brightness.dark, tier),
        home: home,
      ),
    ));
    return tester;
  }

  testWidgets('parent dashboard — 3 frames 0.6 s apart (motion proof)',
      (tester) async {
    final gov = PerfGovernor(); // auto → Full (no probe in tests)
    final api = _ShotApi();
    final live = await loadLive();
    await boot(tester, gov, PerfTier.full, dashboard(live, api));
    // Full tier runs looping icons + aurora: never pumpAndSettle.
    // First pump fires the stagger delays (they are zero-ish timers, so the
    // controllers only start on the NEXT frame). Then frame 1 lands mid count-up.
    await tester.pump(const Duration(milliseconds: 60));
    await tester.pump(const Duration(milliseconds: 360));
    await expectLater(
        find.byType(MaterialApp), matchesGoldenFile('shots/parent_home_dark_1.png'));
    await tester.pump(const Duration(milliseconds: 600));
    await expectLater(
        find.byType(MaterialApp), matchesGoldenFile('shots/parent_home_dark_2.png'));
    await tester.pump(const Duration(milliseconds: 600));
    await expectLater(
        find.byType(MaterialApp), matchesGoldenFile('shots/parent_home_dark_3.png'));
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('parent splash — start + 1 s', (tester) async {
    final gov = PerfGovernor();
    await boot(
        tester,
        gov,
        PerfTier.full,
        HermesSplash(schoolName: 'EdumID Demo School', schoolCode: 'GVPS', onDone: () {}));
    await tester.pump(const Duration(milliseconds: 200));
    await expectLater(
        find.byType(MaterialApp), matchesGoldenFile('shots/parent_splash_t0.png'));
    await tester.pump(const Duration(milliseconds: 800));
    await expectLater(
        find.byType(MaterialApp), matchesGoldenFile('shots/parent_splash_t1.png'));
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('parent dashboard — Ultra tier is flat but complete',
      (tester) async {
    final gov = PerfGovernor();
    await gov.setPref(PerfPref.ultra);
    final api = _ShotApi();
    final live = await loadLive();
    await boot(tester, gov, PerfTier.ultra, dashboard(live, api));
    await tester.pump(const Duration(milliseconds: 200));
    await expectLater(find.byType(MaterialApp),
        matchesGoldenFile('shots/parent_home_ultra.png'));
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('parent tier chip names the active tier', (tester) async {
    final gov = PerfGovernor();
    await boot(
        tester,
        gov,
        PerfTier.full,
        const Scaffold(
          body: Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: ParTierChip(),
            ),
          ),
        ));
    await tester.pump(const Duration(milliseconds: 100));
    await expectLater(find.byType(MaterialApp),
        matchesGoldenFile('shots/parent_tier_chip.png'));
  });
}

void _noop(String _) {}
void _noop2(String a, String b) {}
