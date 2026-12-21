import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:edumid_app/driver/driver_app.dart';
import 'package:edumid_app/api.dart';

/// Fake Api returning the production driver/me row shape (transport.service.ts
/// driverMe: id, name, driver_code, mobile, vehicle, route, license, status,
/// gps_enabled, lat/lng/speed/heading/ts/stale) so the widget test locks the
/// real live wiring, not a fabricated shape.
class _DriverLiveFakeApi extends Api {
  _DriverLiveFakeApi() : super(baseUrl: 'http://127.0.0.1:0/api/v1');
  @override
  Future<Map<String, dynamic>> transportDriverMe() async => {
        'id': 'drv-live-1',
        'name': 'Suresh Kumar',
        'driver_code': 'DRV-LIVE',
        'mobile': '+91 90000 00001',
        'vehicle': 'UP-16-B-7777',
        'route': 'Route 7 · North Campus',
        'license': 'DL-0420110012345',
        'status': 'Active',
        'gps_enabled': true,
        'lat': 28.5,
        'lng': 77.4,
        'speed': 0.0,
        'heading': 0,
        'ts': '2026-12-04T09:00:00Z',
        'stale': true,
      };
  @override
  Future<Map<String, dynamic>> notifications() async =>
      {'notifications': [], 'unread': 0};
}

/// Driver with no linked registry row — the API 403s (honest), so the app must
/// keep the sample-data path, never a fabricated route.
class _DriverUnlinkedFakeApi extends Api {
  _DriverUnlinkedFakeApi() : super(baseUrl: 'http://127.0.0.1:0/api/v1');
  @override
  Future<Map<String, dynamic>> transportDriverMe() async =>
      throw Exception('transport/driver/me 403 DRIVER_NOT_LINKED');
  @override
  Future<Map<String, dynamic>> notifications() async =>
      {'notifications': [], 'unread': 0};
}

Widget _wrap(Api api) => MaterialApp(
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF1A237E)),
        useMaterial3: true,
      ),
      home: DriverApp(api: api),
    );

void main() {
  // Fixed-aspect screens overflow the 800x600 default; use the role-app
  // pattern (physicalSize set BEFORE pumpWidget, devicePixelRatio 1.0).
  setUp(() {});
  tearDown(() {});

  testWidgets('home renders the LIVE driver row (route/vehicle from /transport/driver/me)',
      (tester) async {
    tester.view.physicalSize = const Size(1080, 2000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(_wrap(_DriverLiveFakeApi()));
    await tester.pumpAndSettle();

    expect(
        find.text('Live driver row (GET /transport/driver/me) + live trip '
            '(POST /transport/trips/start · /transport/locations).'),
        findsOneWidget);
    // hero card = real name + code
    expect(find.text('Suresh Kumar'), findsOneWidget);
    // trip band shows the real route + vehicle (not sample data)
    expect(find.text('Route 7 · North Campus'), findsWidgets);
    expect(find.text('UP-16-B-7777'), findsWidgets);
  });

  testWidgets('home falls back to sample data when the driver has no linked row (honest)',
      (tester) async {
    tester.view.physicalSize = const Size(1080, 2000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(_wrap(_DriverUnlinkedFakeApi()));
    await tester.pumpAndSettle();

    // the honest sample-data note stays; no fabricated route shown
    expect(
        find.text('Sample data — no linked driver row for this login '
            '(GET /transport/driver/me returned nothing; admin must bind the '
            'driver).'),
        findsWidgets);
  });
}
