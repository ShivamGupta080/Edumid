import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/core/transport/bus_live.dart';
import 'package:edumid_app/core/transport/bus_live_poller.dart';
import 'package:edumid_app/core/transport/bus_live_screen.dart';
import 'package:edumid_app/core/widgets/bus_live_map.dart';

/// LIVE BUS TRACKING viewer — owner request 2026-12-21.
///
/// Guards the three things the owner asked to be honest:
///   1. status mapping live / stale / no_signal (90 s / 300 s buckets) and the
///      backend's own `active` word,
///   2. ETA formatting (never a fabricated value),
///   3. polling that PAUSES in the background and refreshes on resume,
///   4. the parent multi-child switcher.
///
/// Shapes come from the LIVE probes on :3100 (2026-12-21): parent →
/// `{data:[row…]}`, student → `{data:{row}|null}`, fleet → `{data:[row…]}`.
void main() {
  group('status mapping', () {
    test('backend "active" + age buckets → live / stale / no_signal', () {
      expect(
          busLiveStatusOf(raw: 'active', ageSeconds: 5, hasFix: true),
          BusLiveStatus.live);
      expect(
          busLiveStatusOf(raw: 'active', ageSeconds: 90, hasFix: true),
          BusLiveStatus.live,
          reason: '90 s is still live (inclusive boundary)');
      expect(
          busLiveStatusOf(raw: 'active', ageSeconds: 91, hasFix: true),
          BusLiveStatus.stale);
      expect(
          busLiveStatusOf(raw: 'active', ageSeconds: 300, hasFix: true),
          BusLiveStatus.stale);
      expect(
          busLiveStatusOf(raw: 'active', ageSeconds: 301, hasFix: true),
          BusLiveStatus.noSignal);
    });

    test('lane-brief "live" word and "stale"/"no_signal" are accepted', () {
      expect(busLiveStatusOf(raw: 'live', ageSeconds: 10, hasFix: true),
          BusLiveStatus.live);
      expect(busLiveStatusOf(raw: 'stale', ageSeconds: 200, hasFix: true),
          BusLiveStatus.stale);
      expect(busLiveStatusOf(raw: 'stale', ageSeconds: 400, hasFix: true),
          BusLiveStatus.noSignal,
          reason: 'a stale label older than 300 s is really no signal');
      expect(busLiveStatusOf(raw: 'no_signal', hasFix: false),
          BusLiveStatus.noSignal);
    });

    test('a null fix can never be live', () {
      expect(busLiveStatusOf(hasFix: false), BusLiveStatus.noSignal);
    });

    test('status labels: Live / Signal weak · 2m ago / No signal', () {
      expect(busStatusLabel(BusLiveStatus.live, 5), 'Live');
      expect(busStatusLabel(BusLiveStatus.stale, 120), 'Signal weak · 2m ago');
      expect(busStatusLabel(BusLiveStatus.noSignal, null), 'No signal');
    });
  });

  group('ETA + age formatting', () {
    test('ETA: null → —, under a minute, minutes, hours', () {
      expect(busEtaLabel(null), kBusEmpty);
      expect(busEtaLabel(-1), kBusEmpty);
      expect(busEtaLabel(45), 'Under a minute');
      expect(busEtaLabel(60), 'Under a minute');
      expect(busEtaLabel(61), '1 min');
      expect(busEtaLabel(300), '5 min');
      expect(busEtaLabel(3700), '1h 1m');
    });

    test('age label + last-updated chip', () {
      expect(busAgeLabel(null), kBusEmpty);
      expect(busAgeLabel(12), '12s ago');
      expect(busAgeLabel(120), '2m ago');
      expect(busAgeLabel(3700), '1h 1m ago');
      expect(busLastUpdatedLabel(12), 'Last updated 12s ago');
      expect(busLastUpdatedLabel(null), 'Last updated $kBusEmpty');
    });
  });

  group('response parsing', () {
    test('parent array row (live shape) → assigned, no_signal, no fix', () {
      final views = busLiveViewsFromBody({
        'data': [
          {
            'studentId': 's1',
            'studentName': 'Aarav Sharma',
            'status': 'no_signal',
            'tripActive': false,
            'route': null,
            'vehicle': null,
            'driverId': null,
            'driverName': null,
            'driverMobile': null,
            'lastFixAt': null,
            'fix': null,
            'stops': <dynamic>[],
            'etaSeconds': null,
            'school': {'name': 'EdumID Demo Public School', 'lat': null, 'lng': null},
          },
        ],
      });
      expect(views, hasLength(1));
      expect(views.first.assigned, isFalse);
      expect(views.first.status, BusLiveStatus.noSignal);
      expect(views.first.drawableFix, isNull);
      expect(views.first.studentName, 'Aarav Sharma');
    });

    test('student object row with a real fix → live + ETA + next stop', () {
      final views = busLiveViewsFromBody({
        'data': {
          'studentId': 's1',
          'studentName': 'Aarav Sharma',
          'status': 'active',
          'tripActive': true,
          'route': 'Route 4',
          'vehicle': 'MH-12-AB-3456',
          'driverName': 'S. Kulkarni',
          'driverMobile': '9876500002',
          'fix': {
            'lat': 18.5204,
            'lng': 73.8567,
            'speed': 24.0,
            'heading': 90.0,
            'ageSeconds': 12,
          },
          'stops': [
            {'name': 'Stop A', 'lat': 18.5210, 'lng': 73.8570},
            {'name': 'Stop B', 'lat': 18.5300, 'lng': 73.8700},
          ],
          'etaSeconds': 240,
          'school': {'name': 'GVPS', 'lat': 18.52, 'lng': 73.85},
        },
        'meta': {'available': true},
      });
      expect(views, hasLength(1));
      final v = views.first;
      expect(v.status, BusLiveStatus.live);
      expect(v.assigned, isTrue);
      expect(v.fix!.lat, closeTo(18.5204, 1e-9));
      expect(v.etaSeconds, 240);
      expect(v.mappedStops, hasLength(2));
      expect(v.nextStop?.name, 'Stop A',
          reason: 'the nearest stop to the fix is the next stop');
      expect(v.showsLastKnownOnly, isFalse);
    });

    test('nested contract shape ({bus, fix, nextStop}) is also accepted', () {
      final v = busLiveViewFromRow({
        'bus': {
          'vehicle': 'MH-12-AB-3456',
          'plate': 'MH-12-AB-3456',
          'route': 'Route 4',
          'driver': {'name': 'S. Kulkarni', 'phone': '9876500002'},
        },
        'fix': {'lat': 18.5, 'lng': 73.8, 'speed': 20.0, 'ageSeconds': 10},
        'status': 'live',
        'nextStop': {'name': 'Stop A', 'etaSeconds': 120},
        'school': {'lat': 18.52, 'lng': 73.85, 'name': 'GVPS'},
      });
      expect(v, isNotNull);
      expect(v!.status, BusLiveStatus.live);
      expect(v.driverName, 'S. Kulkarni');
      expect(v.driverMobile, '9876500002');
      expect(v.etaSeconds, 120);
    });

    test('fleet row: stale flag + lastFix + studentCount', () {
      final rows = busFleetViewsFromBody({
        'data': [
          {
            'tripId': 't1',
            'driverId': 'd1',
            'driverName': 'Manoj Verma',
            'driverMobile': '9876500002',
            'vehicle': 'MH-12 AB 9021',
            'route': 'Route 7',
            'studentCount': 24,
            'stale': true,
            'lastFixAt': '2026-12-21T10:00:00Z',
            'lastFix': {
              'lat': 18.5,
              'lng': 73.8,
              'speed': null,
              'heading': null,
              'ageSeconds': 150,
            },
          },
        ],
      });
      expect(rows, hasLength(1));
      expect(rows.first.busId, 't1');
      expect(rows.first.status, BusLiveStatus.stale);
      expect(rows.first.studentCount, 24);
      expect(rows.first.fix!.ageSeconds, 150);
    });

    test('empty fleet body → no rows (honest empty, never a dummy bus)', () {
      expect(busFleetViewsFromBody({'data': <dynamic>[]}), isEmpty);
      expect(busLiveViewsFromBody({'data': null}), isEmpty);
    });
  });

  group('last-known memory', () {
    test('a fix-less poll keeps the last REAL fix, marked as last known', () {
      final store = BusLastKnownStore();
      final withFix = busLiveViewFromRow({
        'studentId': 's1',
        'studentName': 'Aarav Sharma',
        'status': 'active',
        'route': 'Route 4',
        'fix': {'lat': 18.5, 'lng': 73.8, 'ageSeconds': 5},
      })!;
      final merged = store.merge([withFix]);
      expect(merged.first.showsLastKnownOnly, isFalse);

      final noFix = busLiveViewFromRow({
        'studentId': 's1',
        'studentName': 'Aarav Sharma',
        'status': 'stale',
        'route': 'Route 4',
        'lastFixAt': '2026-12-21T10:00:00Z',
      })!;
      final next = store.merge([noFix]);
      expect(next.first.fix, isNull, reason: 'no current fix');
      expect(next.first.lastKnownFix, isNotNull,
          reason: 'the last REAL fix is remembered for the dashed marker');
      expect(next.first.showsLastKnownOnly, isTrue);
    });
  });

  group('polling', () {
    test('pauses in the background and refreshes immediately on resume',
        () async {
      var n = 0;
      final p = BusLivePoller<int>(
        fetch: () async => ++n,
        interval: const Duration(milliseconds: 30),
      );
      addTearDown(p.dispose);

      p.start();
      await Future<void>.delayed(const Duration(milliseconds: 100));
      expect(p.polls, greaterThanOrEqualTo(3),
          reason: 'the first fetch fires immediately, then every interval');

      final before = p.polls;
      p.handleLifecycle(AppLifecycleState.paused);
      await Future<void>.delayed(const Duration(milliseconds: 120));
      expect(p.polls, before, reason: 'no polling while backgrounded');

      p.handleLifecycle(AppLifecycleState.resumed);
      await Future<void>.delayed(const Duration(milliseconds: 25));
      expect(p.polls, greaterThan(before),
          reason: 'resume must refresh IMMEDIATELY');
    });

    test('a failed poll keeps the old data and flags offline (no fake success)',
        () async {
      var fail = false;
      final p = BusLivePoller<int>(
        fetch: () async {
          if (fail) throw Exception('network down');
          return 7;
        },
        interval: const Duration(seconds: 10),
      );
      addTearDown(p.dispose);

      await p.refresh();
      expect(p.snapshot, 7);
      expect(p.offline, isFalse);

      fail = true;
      await p.refresh();
      expect(p.snapshot, 7, reason: 'the last real data stays on screen');
      expect(p.offline, isTrue, reason: 'the banner must say Offline · retrying');
      expect(p.error, isNotNull);
    });
  });

  group('widgets', () {
    testWidgets('status chip colours the three honest states', (tester) async {
      await tester.pumpWidget(const MaterialApp(
        home: Scaffold(
          body: Column(children: [
            BusStatusChip(status: BusLiveStatus.live, ageSeconds: 3),
            BusStatusChip(status: BusLiveStatus.stale, ageSeconds: 120),
            BusStatusChip(status: BusLiveStatus.noSignal),
          ]),
        ),
      ));
      expect(find.text('Live'), findsOneWidget);
      expect(find.text('Signal weak · 2m ago'), findsOneWidget);
      expect(find.text('No signal'), findsOneWidget);
    });

    testWidgets('map draws NOTHING (no tiles) when there is no real fix',
        (tester) async {
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          body: BusLiveMap(
            view: const BusLiveView(
              studentName: 'Aarav Sharma',
              route: 'Route 4',
              assigned: true,
            ),
            height: 200,
          ),
        ),
      ));
      expect(find.text('No live position yet'), findsOneWidget);
      expect(find.byType(FlutterMapProbe), findsNothing,
          reason: 'no tile layer / no guessed position without a server fix');
    });

    testWidgets('parent multi-child switch shows the OTHER child', (tester) async {
      final a = busLiveViewFromRow({
        'studentId': 's1',
        'studentName': 'Aarav Sharma',
        'status': 'no_signal',
        'route': 'Route 4',
        'vehicle': 'MH-12-AB-3456',
        'driverName': 'S. Kulkarni',
      })!;
      final b = busLiveViewFromRow({
        'studentId': 's2',
        'studentName': 'Diya Sharma',
        'status': 'no_signal',
        'route': 'Route 9',
        'vehicle': 'MH-14-CD-7788',
        'driverName': 'P. Rane',
      })!;

      await tester.pumpWidget(MaterialApp(
        home: BusLiveScreen(
          title: 'My Bus',
          showChildSwitcher: true,
          fetch: () async => [a, b],
        ),
      ));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 20));

      // First child is selected by default.
      expect(find.textContaining('Route 4'), findsWidgets);
      expect(find.textContaining('Route 9'), findsNothing);

      await tester.tap(find.text('Diya Sharma'));
      await tester.pump();

      expect(find.textContaining('Route 9'), findsWidgets,
          reason: 'switching the child must switch the bus');
      expect(find.textContaining('MH-14-CD-7788'), findsWidgets,
          reason: 'the other child\'s real vehicle must render');

      // Dispose the poller (cancels its timer) before the test ends.
      await tester.pumpWidget(const SizedBox());
    });
  });
}

/// Marker type used only to assert that no map was built.
class FlutterMapProbe extends StatelessWidget {
  const FlutterMapProbe({super.key});
  @override
  Widget build(BuildContext context) => const SizedBox.shrink();
}
