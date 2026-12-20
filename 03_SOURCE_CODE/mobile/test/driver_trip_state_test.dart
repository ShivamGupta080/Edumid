import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/driver/trip/trip_state.dart';

/// The trip lifecycle + fix pipeline are plain Dart on purpose: these tests are
/// the proof that a driver's GPS fix is only ever sent while a trip is active,
/// that a bad fix is skipped instead of posted, and that a dead network queues
/// (bounded) instead of losing or duplicating data.
void main() {
  group('GpsFix', () {
    test('toBody sends lat/lng/speed/heading and NEVER accuracy', () {
      final f = GpsFix(
        lat: 18.520400123,
        lng: 73.856700987,
        recordedAt: DateTime(2026, 12, 21, 8, 30),
        speed: 11.111,
        heading: 91.37,
        accuracy: 12,
      );
      final body = f.toBody();
      expect(body['lat'], 18.5204);
      expect(body['lng'], 73.856701);
      expect(body['speed'], 11.11);
      expect(body['heading'], 91.4);
      expect(body.containsKey('accuracy'), isFalse);
    });

    test('non-finite speed/heading are dropped, not sent as NaN', () {
      final f = GpsFix(
        lat: 1,
        lng: 2,
        recordedAt: DateTime(2026),
        speed: double.nan,
        heading: double.infinity,
      );
      expect(f.toBody().keys, ['lat', 'lng']);
    });

    test('usable respects the 50 m accuracy ceiling', () {
      final at = DateTime(2026);
      expect(GpsFix(lat: 0, lng: 0, recordedAt: at, accuracy: 50).usable, isTrue);
      expect(GpsFix(lat: 0, lng: 0, recordedAt: at, accuracy: 50.1).usable, isFalse);
      expect(GpsFix(lat: 0, lng: 0, recordedAt: at).usable, isTrue);
    });

    test('speedKmh converts m/s and clamps junk', () {
      final at = DateTime(2026);
      expect(GpsFix(lat: 0, lng: 0, recordedAt: at, speed: 10).speedKmh, 36);
      expect(GpsFix(lat: 0, lng: 0, recordedAt: at, speed: -5).speedKmh, 0);
    });

    test('toJson/tryParse round-trips (queue persistence)', () {
      final f = GpsFix(
        lat: 18.5,
        lng: 73.8,
        recordedAt: DateTime(2026, 12, 21, 9, 15),
        speed: 8,
        heading: 12,
        accuracy: 9,
      );
      final back = GpsFix.tryParse(f.toJson())!;
      expect(back.lat, 18.5);
      expect(back.lng, 73.8);
      expect(back.speed, 8);
      expect(back.accuracy, 9);
      expect(back.recordedAt, f.recordedAt);
      expect(GpsFix.tryParse({'lat': 'x'}), isNull);
    });
  });

  group('TripState machine', () {
    test('idle → active → ended labels match the prototype pill', () {
      var s = const TripState();
      expect(s.label, 'Not Started');
      expect(s.canStart, isTrue);
      expect(s.canEnd, isFalse);

      final at = DateTime(2026, 12, 21, 7, 0);
      s = s.start(tripId: 'trip-1', at: at, route: 'Route 3', vehicle: 'MH-12');
      expect(s.label, 'Active');
      expect(s.isActive, isTrue);
      expect(s.canStart, isFalse);
      expect(s.canEnd, isTrue);
      expect(s.startedAt, at);

      final end = DateTime(2026, 12, 21, 8, 5);
      s = s.end(end);
      expect(s.label, 'Completed');
      expect(s.endedAt, end);
      expect(s.tripId, 'trip-1');
      expect(s.canEnd, isFalse);
      // A completed trip can start a new one (prototype's "New Trip").
      expect(s.canStart, isTrue);

      s = s.clear();
      expect(s.label, 'Not Started');
      expect(s.tripId, isNull);
    });
  });

  group('FixGate', () {
    final base = DateTime(2026, 12, 21, 7, 0);

    test('drops a fix worse than 50 m', () {
      const gate = FixGate();
      final bad = GpsFix(lat: 0, lng: 0, recordedAt: base, accuracy: 120);
      expect(gate.accept(bad, base, null), isFalse);
    });

    test('drops a fix inside the 15 s window, accepts after it', () {
      const gate = FixGate();
      final f = GpsFix(lat: 0, lng: 0, recordedAt: base, accuracy: 5);
      expect(gate.accept(f, base, base.subtract(const Duration(seconds: 14))),
          isFalse);
      expect(gate.accept(f, base, base.subtract(const Duration(seconds: 15))),
          isTrue);
    });
  });

  group('FixQueue', () {
    test('is bounded and drops the OLDEST fix first', () {
      final q = FixQueue(max: 3);
      for (var i = 0; i < 5; i++) {
        q.add(GpsFix(
            lat: i.toDouble(), lng: 0, recordedAt: DateTime(2026, 1, 1, 0, i)));
      }
      expect(q.length, 3);
      expect(q.first.lat, 2);
      expect(q.items.last.lat, 4);
    });

    test('fromJson ignores junk and keeps order', () {
      final q = FixQueue.fromJson([
        {'lat': 1, 'lng': 2, 'recordedAt': '2026-12-21T07:00:00.000'},
        'nope',
        {'lat': 3, 'lng': 4, 'recordedAt': '2026-12-21T07:00:15.000'},
      ], max: 10);
      expect(q.length, 2);
      expect(q.items.first.lat, 1);
      expect(q.items.last.lat, 3);
    });
  });

  group('FixPump', () {
    final t0 = DateTime(2026, 12, 21, 7, 0);

    test('posts one fix per 15 s window and counts it', () async {
      final sent = <Map<String, dynamic>>[];
      final pump = FixPump(post: (f) async {
        sent.add(f.toBody());
        return const FixAck.ok();
      });
      final a = await pump.submit(
          GpsFix(lat: 1, lng: 1, recordedAt: t0, accuracy: 5), now: t0);
      expect(a, isTrue);
      expect(pump.sent, 1);
      // 5 s later: gated (not "skipped as bad", just throttled).
      final b = await pump.submit(
          GpsFix(lat: 2, lng: 2, recordedAt: t0.add(const Duration(seconds: 5)),
              accuracy: 5),
          now: t0.add(const Duration(seconds: 5)));
      expect(b, isFalse);
      expect(sent.length, 1);
      // 15 s later: sent.
      await pump.submit(
          GpsFix(lat: 3, lng: 3, recordedAt: t0.add(const Duration(seconds: 15)),
              accuracy: 5),
          now: t0.add(const Duration(seconds: 15)));
      expect(sent.length, 2);
      expect(pump.lastSentAt, t0.add(const Duration(seconds: 15)));
    });

    test('a failed POST queues the fix, and flush drains it in order', () async {
      var online = false;
      final seen = <double>[];
      final pump = FixPump(post: (f) async {
        if (!online) return const FixAck.fail(error: 'network');
        seen.add(f.lat);
        return const FixAck.ok();
      });
      await pump.submit(GpsFix(lat: 1, lng: 0, recordedAt: t0, accuracy: 5),
          now: t0);
      expect(pump.queued, 1);
      await pump.submit(
          GpsFix(lat: 2, lng: 0, recordedAt: t0.add(const Duration(seconds: 20)),
              accuracy: 5),
          now: t0.add(const Duration(seconds: 20)));
      expect(pump.queued, 2);
      expect(pump.sent, 0);

      online = true;
      await pump.flush();
      expect(pump.queued, 0);
      expect(seen, [1, 2]);
      expect(pump.sent, 2);
    });

    test('a 403 latches (LIVE_LOCATION_DISABLED) and stops hammering', () async {
      var posts = 0;
      final codes = <String>[];
      final pump = FixPump(
        post: (_) async {
          posts++;
          return const FixAck.fail(statusCode: 403, code: 'LIVE_LOCATION_DISABLED');
        },
        onBlocked: codes.add,
      );
      await pump.submit(GpsFix(lat: 1, lng: 0, recordedAt: t0, accuracy: 5),
          now: t0);
      expect(pump.blockedCode, 'LIVE_LOCATION_DISABLED');
      expect(codes, ['LIVE_LOCATION_DISABLED']);
      await pump.submit(
          GpsFix(lat: 2, lng: 0, recordedAt: t0.add(const Duration(seconds: 20)),
              accuracy: 5),
          now: t0.add(const Duration(seconds: 20)));
      expect(posts, 1, reason: 'no further POST while latched');
      expect(pump.queued, 2, reason: 'both the failed and the blocked fix queue');

      pump.unblock();
      await pump.flush();
      expect(posts, 2);
    });

    test('a 409 (no active trip) does NOT latch — it retries later', () async {
      var posts = 0;
      final pump = FixPump(post: (_) async {
        posts++;
        return const FixAck.fail(statusCode: 409, code: 'NO_ACTIVE_TRIP');
      });
      await pump.submit(GpsFix(lat: 1, lng: 0, recordedAt: t0, accuracy: 5),
          now: t0);
      expect(pump.blockedCode, isNull);
      expect(pump.lastError, 'NO_ACTIVE_TRIP');
      expect(pump.queued, 1);
      expect(posts, 1);
    });
  });
}
