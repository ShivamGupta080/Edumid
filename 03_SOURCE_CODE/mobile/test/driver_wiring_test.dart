import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/driver/driver_app.dart';

/// Driver lane live-wiring tests — Profile + Vehicle must render the driver's
/// OWN registry row from GET /transport/driver/me (the Route screen already
/// does). The blanket "no driver-scoped data endpoint" banner is a factual lie
/// for these screens: /transport/driver/me IS driver-scoped
/// (`transport.driver.view_own`, migration 0031).
///
/// A hand-rolled `implements Api` stub records the calls; every other Api
/// member resolves via noSuchMethod.
class _StubApi implements Api {
  _StubApi({this.driver, this.throwOnDriver = false});

  final Map<String, dynamic>? driver;
  bool throwOnDriver;

  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> transportDriverMe() async {
    calls.add('transportDriverMe');
    if (throwOnDriver) throw Exception('network down');
    return driver ?? _realDriver;
  }

  // Mirrors TransportService.driverMe() row shape.
  static final Map<String, dynamic> _realDriver = {
    'id': 'drv-real-1',
    'name': 'Ramesh Kumar (real)',
    'driver_code': 'DRV-REAL-77',
    'mobile': '9876500001',
    'vehicle': 'HR-26-REAL-9',
    'route': 'Route 9 (real)',
    'license': 'DL-REAL-000111',
    'status': 'active',
    'gps_enabled': false,
  };
}

void main() {
  Widget host(Api api) => MaterialApp(
        locale: const Locale('en'),
        supportedLocales: const [Locale('en'), Locale('hi')],
        localizationsDelegates: const [
          DefaultWidgetsLocalizations.delegate,
          DefaultMaterialLocalizations.delegate,
        ],
        home: DriverApp(api: api),
      );

  Future<void> pumpAndDrain(WidgetTester tester, {int frames = 3}) async {
    for (var i = 0; i < frames; i++) {
      await tester.pump(const Duration(milliseconds: 300));
      while (tester.takeException() != null) {}
    }
  }

  Future<void> boot(WidgetTester tester, Api api) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(api));
    await pumpAndDrain(tester);
  }

  // Navigate via the More sheet (Profile) or a Home quick-action (Vehicle).
  Future<void> go(WidgetTester tester, String label) async {
    if (label == 'Profile') {
      await tester.tap(find.text('More').last);
      await pumpAndDrain(tester);
    }
    await tester.tap(find.text(label).last);
    await pumpAndDrain(tester);
  }

  testWidgets('shell loads GET /transport/driver/me on boot', (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(api.calls, contains('transportDriverMe'),
        reason: 'the driver shell must load its own registry row');
  });

  testWidgets('Profile renders the REAL driver name + code, not the seed',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);

    // Profile is reachable from Home (top-right avatar) or the More sheet.
    await go(tester, 'Profile');

    expect(find.textContaining('Ramesh Kumar (real)'), findsWidgets,
        reason: 'live driver name must render on Profile');
    expect(find.textContaining('DRV-REAL-77'), findsWidgets,
        reason: 'live driver code must render on Profile');
  });

  testWidgets('Vehicle renders the REAL vehicle plate, not the seed',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);

    await go(tester, 'Vehicle');

    expect(find.textContaining('HR-26-REAL-9'), findsWidgets,
        reason: 'live vehicle plate must render on Vehicle');
  });

  testWidgets('a failed /transport/driver/me read keeps the seed and the '
      'honest sample banner (no crash, no fabricated live row)',
      (tester) async {
    final api = _StubApi(throwOnDriver: true);
    await boot(tester, api);

    await go(tester, 'Profile');
    expect(tester.takeException(), isNull);
    // Seed identity is the honest fallback.
    expect(find.textContaining('Sample data'), findsWidgets);
  });

  // The blanket "no driver-scoped data endpoint (transport is client-scoped)"
  // line is a FACTUAL LIE: GET /transport/driver/me exists and IS driver-scoped
  // (transport.driver.view_own, migration 0031). Trip/Students/Incident/Social
  // genuinely lack a backing endpoint for their OWN content, but the reason must
  // name THAT, never deny the driver scope. Guard every driver screen against
  // regressing to the blanket lie.
  // Bottom-nav tabs: Trip + Students. Incident + Social live under the More
  // sheet as ListTiles ("Report incident" / "Social & Recognition").
  Future<void> goScreen(WidgetTester tester, String screen) async {
    switch (screen) {
      case 'Incident':
        await tester.tap(find.text('More').last);
        await pumpAndDrain(tester);
        await tester.tap(find.text('Report incident').last);
        await pumpAndDrain(tester);
        break;
      case 'Social':
        await tester.tap(find.text('More').last);
        await pumpAndDrain(tester);
        await tester.tap(find.text('Social & Recognition').last);
        await pumpAndDrain(tester);
        break;
      default:
        await tester.tap(find.text(screen).last);
        await pumpAndDrain(tester);
    }
  }

  testWidgets('no driver screen shows the FALSE blanket '
      '"no driver-scoped data endpoint" line', (tester) async {
    final api = _StubApi();
    await boot(tester, api);

    for (final screen in ['Trip', 'Students', 'Incident', 'Social']) {
      await goScreen(tester, screen);
      expect(
          find.textContaining('no driver-scoped data endpoint'), findsNothing,
          reason:
              '$screen must not carry the false blanket "no driver-scoped data '
              'endpoint" line — /transport/driver/me IS driver-scoped.');
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('Trip/Students/Incident/Social each name their OWN honest reason',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);

    final reasons = {
      'Trip': 'trip lifecycle is not persisted',
      'Students': 'student-roster',
      'Incident': 'incident-submission endpoint',
      'Social': 'recognition/share endpoint',
    };
    for (final entry in reasons.entries) {
      await goScreen(tester, entry.key);
      expect(find.textContaining(entry.value), findsWidgets,
          reason:
              '${entry.key} must state its real blocker (${entry.value}) '
              'instead of denying the driver scope.');
      expect(tester.takeException(), isNull);
    }
  });
}
