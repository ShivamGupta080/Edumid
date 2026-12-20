/// Flutter web has no foreground service and no background GPS — honest no-op.
import 'dart:async';

import 'foreground_base.dart';

TripForeground createTripForeground() => const UnsupportedTripForeground();

class UnsupportedTripForeground implements TripForeground {
  const UnsupportedTripForeground();

  @override
  bool get supported => false;

  @override
  Future<bool> start({
    required String baseUrl,
    required String token,
    required String tripId,
    String? route,
  }) async =>
      false;

  @override
  Future<void> stop() async {}

  @override
  Stream<TripEvent> get events => const Stream<TripEvent>.empty();

  @override
  Future<void> dispose() async {}
}
