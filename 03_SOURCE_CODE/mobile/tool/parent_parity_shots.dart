// Parent app — PROTOTYPE PARITY screenshots (one per screen, 390x844).
// NOT part of `flutter test` (lives under tool/, CI never picks it up). Run:
//
//   flutter test tool/parent_parity_shots.dart --update-goldens
//
// Produces tool/shots/parent_parity_<screen>_app.png at 390x844 logical
// (1170x2532 px @3x) — the exact viewport the prototype is captured at
// (`parent_parity_<screen>_proto.png`), so the two can be diffed side by side.
// Every screen is reached through the REAL shell (bottom nav + quick actions),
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
import 'package:edumid_app/parent/parent_app.dart';
import 'package:edumid_app/parent/parent_live_screens.dart';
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
        {
          'id': 'ward-uuid-2',
          'full_name': 'Diya Sharma',
          'class_name': 'Class 7-B',
          'admission_no': 'ADM-2024-0902',
          'roll_no': '7B-14',
          'status': 'active',
          'class_id': 'cls-2',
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
    SharedPreferences.setMockInitialValues({});
    // ParentApp subscribes to connectivity_plus for the offline notice; in a
    // widget test that channel has no implementation and throws, failing the
    // golden. Stub it (the offline notice is not part of the layout evidence).
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
            const MethodChannel('dev.fluttercommunity.plus/connectivity_status'),
            (call) async => null);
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

  /// Boots the REAL ParentApp shell at 390x844 (the prototype's viewport).
  Future<void> boot(WidgetTester tester) async {
    tester.view.physicalSize = const Size(1170, 2532);
    tester.view.devicePixelRatio = 3.0;
    addTearDown(tester.view.reset);
    final gov = PerfGovernor();
    await tester.pumpWidget(PerfScope(
      governor: gov,
      child: MaterialApp(
        debugShowCheckedModeBanner: false,
        // Default theme is LIGHT (`app_theme_store.dart`), and the prototype
        // truth is `<html data-theme="light">` (`parent_app_hermes.html:2`), so
        // the shot must boot light — otherwise the parity sheet compares a dark
        // build against a light prototype.
        theme: buildHermesTheme(Brightness.light, PerfTier.full),
        home: ParentApp(api: _ShotApi()),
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
    await expectLater(find.byType(MaterialApp),
        matchesGoldenFile('shots/parent_parity_${screen}_app.png'));
  }

  /// Taps a widget by its text, scrolling the VERTICAL list until it is really
  /// on screen, then proves the tap landed.
  ///
  /// History: this used to `scrollUntilVisible(f, 220, scrollable: first)` and
  /// tap with `warnIfMissed: false`. The first `Scrollable` on the home screen
  /// is a horizontal one, so for the six quick actions below the fold the scroll
  /// did nothing, the tap MISSED silently, and six sheets (bus, correction,
  /// attendance, notices, wards, social) all captured the same scrolled home —
  /// byte-identical PNGs. Hence: pick the vertical scrollable, `ensureVisible`,
  /// and then assert the destination screen is actually on top.
  Future<void> tapText(WidgetTester tester, String text) async {
    final f = find.text(text);
    final vertical = find.byWidgetPredicate(
        (w) => w is Scrollable && w.axisDirection == AxisDirection.down);
    if (f.evaluate().isEmpty) {
      await tester.scrollUntilVisible(f, 200,
          scrollable: vertical.first, maxScrolls: 80);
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
    expect(find.byType(ParentHomeScreen), findsOneWidget);
    await shot(tester, 'home');
  });

  testWidgets('parity shot — idcard', (tester) async {
    await boot(tester);
    await tapText(tester, 'ID Card');
    expect(find.byType(ParentIdCardScreen), findsOneWidget,
        reason: 'the shot must be the ID card, not the screen we came from');
    await shot(tester, 'idcard');
  });

  testWidgets('parity shot — verify', (tester) async {
    await boot(tester);
    await tapText(tester, 'Verify');
    expect(find.byType(ParentVerifyScreen), findsOneWidget);
    await shot(tester, 'verify');
  });

  testWidgets('parity shot — more', (tester) async {
    await boot(tester);
    await tapText(tester, 'More');
    expect(find.byType(ParentMoreScreen), findsOneWidget);
    await shot(tester, 'more');
  });

  testWidgets('parity shot — notifications', (tester) async {
    await boot(tester);
    await tapText(tester, 'See all');
    expect(find.byType(ParentNotificationsLiveScreen), findsOneWidget);
    await shot(tester, 'notifications');
  });

  testWidgets('parity shot — wards', (tester) async {
    await boot(tester);
    await tapText(tester, 'My Wards');
    expect(find.byType(ParentWardsScreen), findsOneWidget);
    await shot(tester, 'wards');
  });

  testWidgets('parity shot — ward-dash', (tester) async {
    await boot(tester);
    await tapText(tester, 'My Wards');
    expect(find.byType(ParentWardsScreen), findsOneWidget);
    await tapText(tester, 'Aarav Sharma');
    expect(find.byType(ParentWardDashScreen), findsOneWidget);
    await shot(tester, 'ward_dash');
  });

  testWidgets('parity shot — bus', (tester) async {
    await boot(tester);
    await tapText(tester, 'Live Bus Tracking');
    expect(find.byType(ParentBusScreen), findsOneWidget);
    await shot(tester, 'bus');
  });

  testWidgets('parity shot — correction', (tester) async {
    await boot(tester);
    await tapText(tester, 'Correction Request');
    expect(find.byType(ParentCorrectionScreen), findsOneWidget);
    await shot(tester, 'correction');
  });

  testWidgets('parity shot — attendance', (tester) async {
    await boot(tester);
    await tapText(tester, 'Ward Attendance');
    expect(find.byType(ParentAttendanceScreen), findsOneWidget);
    await shot(tester, 'attendance');
  });

  testWidgets('parity shot — notices', (tester) async {
    await boot(tester);
    await tapText(tester, 'Ward Notices');
    expect(find.byType(ParentNoticesScreen), findsOneWidget);
    await shot(tester, 'notices');
  });

  testWidgets('parity shot — social', (tester) async {
    await boot(tester);
    await tapText(tester, 'Recognition');
    expect(find.byType(ParentSocialScreen), findsOneWidget);
    await shot(tester, 'social');
  });
}
