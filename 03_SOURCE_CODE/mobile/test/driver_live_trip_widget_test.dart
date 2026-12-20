import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/driver/driver_live_map.dart';
import 'package:edumid_app/driver/driver_screens.dart';
import 'package:edumid_app/driver/trip/trip_state.dart';

/// The driver Trip screen must reflect the LIVE lifecycle: a real trip id, a
/// real End button while active, and an honest location banner (with Retry) when
/// no fix is arriving. Nothing here fabricates a position.
void main() {
  Widget host(Widget child) => MaterialApp(
        locale: const Locale('en'),
        supportedLocales: const [Locale('en'), Locale('hi')],
        localizationsDelegates: const [
          DefaultWidgetsLocalizations.delegate,
          DefaultMaterialLocalizations.delegate,
        ],
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF1F5BFF)),
          useMaterial3: true,
        ),
        home: Scaffold(body: child),
      );

  void sizeUp(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  testWidgets('active trip shows the real trip id + End Trip, no Start',
      (tester) async {
    sizeUp(tester);
    await tester.pumpWidget(host(DriverTripScreen(
      trip: DriverTripView(
        phase: TripPhase.active,
        tripId: 'trip-9',
        startedAt: DateTime(2026, 12, 21, 7, 5),
        route: 'Route 3',
        vehicle: 'MH-12 AB 4521',
        gpsOk: true,
        speedKmh: 32,
        sent: 7,
        statusText: 'GPS ok · ±8 m',
        lastFix: GpsFix(
            lat: 18.5204,
            lng: 73.8567,
            recordedAt: DateTime(2026, 12, 21, 7, 6),
            accuracy: 8),
      ),
      onTrip: (_) {},
      onBlocked: (_, __) {},
      onRetry: () {},
    )));
    await tester.pump();

    expect(find.text('trip-9'), findsOneWidget);
    expect(find.text('End Trip'), findsOneWidget);
    expect(find.text('Start Trip'), findsNothing);
    expect(find.text('Active'), findsOneWidget);
    // timeline carries the real device coordinate, not a design preview
    expect(find.textContaining('18.520400'), findsWidgets);
    expect(find.textContaining('BLOCKED (B3)'), findsNothing);
  });

  testWidgets('no fix → honest location banner with Retry (never a fake GPS)',
      (tester) async {
    sizeUp(tester);
    var retried = 0;
    await tester.pumpWidget(host(DriverTripScreen(
      trip: const DriverTripView(
        gpsOk: false,
        statusText: 'Location band hai — bus live nahi dikhegi',
      ),
      onTrip: (_) {},
      onBlocked: (_, __) {},
      onRetry: () => retried++,
    )));
    await tester.pump();

    expect(find.text('Location band hai — bus live nahi dikhegi'), findsWidgets);
    expect(find.text('Start Trip'), findsOneWidget);
    await tester.tap(find.text('Retry').first);
    expect(retried, 1);
  });

  testWidgets('map card says "sirf mobile app me" where GPS is unsupported',
      (tester) async {
    await tester.pumpWidget(host(const DriverLiveMapCard(
      trail: <GpsFix>[],
      supported: false,
      statusText: 'Live tracking sirf mobile app me',
      height: 220,
    )));
    await tester.pump();
    expect(find.text('Live tracking sirf mobile app me'), findsOneWidget);
    expect(find.byType(FlutterMap), findsNothing);
  });
}
