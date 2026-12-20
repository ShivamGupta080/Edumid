import 'dart:async';

import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/driver/trip/driver_location_service.dart';
import 'package:edumid_app/driver/trip/foreground_base.dart';
import 'package:edumid_app/driver/trip/gps_source_base.dart';
import 'package:edumid_app/driver/trip/trip_state.dart';

/// A hand-rolled `implements Api` stub (no mocktail, no network) — same pattern
/// as the rest of this repo's wiring tests.
class _StubApi implements Api {
  _StubApi({this.startResponse, this.startThrows = false});

  Map<String, dynamic>? startResponse;
  bool startThrows;
  final List<String> calls = [];
  final List<Map<String, dynamic>> fixes = [];

  @override
  String get baseUrl => 'http://test/api/v1';

  @override
  String? get accessToken => 'test-token';

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> transportConsent({
    required bool given,
    String? noticeVersion,
  }) async {
    calls.add('consent:$given:${noticeVersion ?? ''}');
    if (given) consentRecorded = true;
    return {};
  }

  bool consentRecorded = false;

  @override
  Future<Map<String, dynamic>> startTransportTrip({
    String? route,
    String? vehicle,
  }) async {
    calls.add('start');
    if (startThrows && !consentRecorded) throw Exception('403 CONSENT_REQUIRED');
    return startResponse ??
        {
          'id': 'trip-9',
          'status': 'active',
          'route': 'Route 3',
          'vehicle': 'MH-12',
          'started_at': '2026-12-21T07:00:00.000Z',
        };
  }

  @override
  Future<Map<String, dynamic>> endTransportTrip(String tripId,
      {String reason = 'driver'}) async {
    calls.add('end:$tripId:$reason');
    return {};
  }

  @override
  Future<Map<String, dynamic>> transportReportFix({
    required double lat,
    required double lng,
    double? speed,
    double? heading,
  }) async {
    fixes.add({'lat': lat, 'lng': lng, 'speed': speed, 'heading': heading});
    return {};
  }
}

class _FakeGps implements GpsSource {
  _FakeGps({this.status = GpsStatus.ok, this.supported = true});
  GpsStatus status;
  final bool supported;
  final StreamController<GpsFix> controller = StreamController<GpsFix>.broadcast();

  @override
  Future<GpsStatus> request() async => status;

  @override
  Stream<GpsFix> get fixes => controller.stream;

  @override
  Future<void> dispose() async => controller.close();
}

class _FakeForeground implements TripForeground {
  _FakeForeground({this.supported = true});
  final bool supported;
  final StreamController<TripEvent> controller = StreamController<TripEvent>.broadcast();
  final List<String> started = [];
  int stops = 0;

  @override
  Stream<TripEvent> get events => controller.stream;

  @override
  Future<bool> start({
    required String baseUrl,
    required String token,
    required String tripId,
    String? route,
  }) async {
    started.add('$baseUrl|$token|$tripId|${route ?? ''}');
    return true;
  }

  @override
  Future<void> stop() async => stops++;

  @override
  Future<void> dispose() async => controller.close();
}

DriverLocationService service(
  _StubApi api, {
  _FakeForeground? fg,
  _FakeGps? gps,
  MemoryTripPersistence? store,
}) =>
    DriverLocationService(
      api: api,
      foreground: fg ?? _FakeForeground(),
      gps: gps ?? _FakeGps(),
      store: store ?? MemoryTripPersistence(),
      gate: const FixGate(interval: Duration.zero),
    );

void main() {
  test('startTrip: consent → start → foreground service with the trip id', () async {
    final api = _StubApi(startThrows: true);
    final fg = _FakeForeground();
    final s = service(api, fg: fg);

    final err = await s.startTrip();
    expect(err, isNull);
    expect(api.calls, ['start', 'consent:true:', 'start']);
    expect(s.phase, TripPhase.active);
    expect(s.state.tripId, 'trip-9');
    expect(s.state.route, 'Route 3');
    expect(fg.started.single,
        'http://test/api/v1|test-token|trip-9|Route 3');
  });

  test('a foreground fix event updates trail, speed and counters', () async {
    final api = _StubApi();
    final fg = _FakeForeground();
    final s = service(api, fg: fg);
    await s.startTrip();

    final at = DateTime(2026, 12, 21, 7, 0, 15);
    fg.controller.add(TripEvent(TripEventKind.fix, {
      'lat': 18.5204,
      'lng': 73.8567,
      'recordedAt': at.toIso8601String(),
      'speed': 10,
      'accuracy': 8,
      'sent': 3,
      'queued': 0,
      'skipped': 1,
    }));
    await Future<void>.delayed(Duration.zero);

    expect(s.trail.length, 1);
    expect(s.lastFix!.lat, 18.5204);
    expect(s.speedKmh, 36);
    expect(s.gpsOk, isTrue);
    expect(s.sent, 3);
    expect(s.skipped, 1);
    expect(s.statusText, contains('±8 m'));
  });

  test('endTrip posts the trip id, stops the service and completes', () async {
    final api = _StubApi();
    final fg = _FakeForeground();
    final s = service(api, fg: fg);
    await s.startTrip();
    final err = await s.endTrip();
    expect(err, isNull);
    expect(api.calls.last, 'end:trip-9:driver');
    expect(fg.stops, 1);
    expect(s.phase, TripPhase.ended);
    expect(s.state.endedAt, isNotNull);
  });

  test('permission denied is an honest error and calls nothing', () async {
    final api = _StubApi();
    final s = service(api, gps: _FakeGps(status: GpsStatus.denied));
    final err = await s.startTrip();
    expect(err, 'Location band hai — bus live nahi dikhegi');
    expect(api.calls, isEmpty);
    expect(s.phase, TripPhase.idle);
  });

  test('web/unsupported platform refuses instead of faking a trip', () async {
    final api = _StubApi();
    final s = service(api,
        gps: _FakeGps(supported: false, status: GpsStatus.unsupported),
        fg: _FakeForeground(supported: false));
    final err = await s.startTrip();
    expect(err, 'Live tracking sirf mobile app me');
    expect(s.supported, isFalse);
    expect(s.usesForegroundService, isFalse);
    expect(api.calls, isEmpty);
  });

  test('no foreground service → the in-app stream still posts fixes', () async {
    final api = _StubApi();
    final gps = _FakeGps();
    final s = service(api, gps: gps, fg: _FakeForeground(supported: false));
    await s.startTrip();
    gps.controller.add(GpsFix(
        lat: 18.1, lng: 73.1, recordedAt: DateTime(2026, 12, 21, 7, 0), accuracy: 5));
    await Future<void>.delayed(const Duration(milliseconds: 20));
    expect(api.fixes.single['lat'], 18.1);
    expect(s.sent, 1);
  });

  test('restore() re-attaches an already-open trip from storage', () async {
    final api = _StubApi();
    final store = MemoryTripPersistence()
      ..state = TripState(
        phase: TripPhase.active,
        tripId: 'trip-old',
        startedAt: DateTime(2026, 12, 21, 6),
        route: 'Route 3',
      );
    final s = service(api, store: store);
    await s.restore();
    expect(s.phase, TripPhase.active);
    expect(s.state.tripId, 'trip-old');
  });

  test('blocked write path surfaces an honest message, not success', () async {
    final api = _StubApi();
    final fg = _FakeForeground();
    final s = service(api, fg: fg);
    await s.startTrip();
    fg.controller.add(const TripEvent(TripEventKind.status, {
      'code': 'LIVE_LOCATION_DISABLED',
    }));
    await Future<void>.delayed(Duration.zero);
    expect(s.blockedCode, 'LIVE_LOCATION_DISABLED');
    await s.retryWrites();
    expect(s.blockedCode, isNull);
  });
}
