/// Foreground-service contract for a live driver trip.
///
/// The Android implementation (`foreground_io.dart`) runs
/// `flutter_foreground_task` with `foregroundServiceType="location"`, its OWN
/// Flutter engine and a top-level Dart entry point — the UI isolate's GPS
/// stream dies the moment Android backgrounds the app, which is exactly why a
/// plain `geolocator` stream is not enough for a trip.
import 'trip_state.dart';

enum TripEventKind {
  /// A device fix was captured (data = [GpsFix.toJson]).
  fix,

  /// The server refused the write path (data['code'], e.g. LIVE_LOCATION_DISABLED).
  status,

  /// The trip was ended from the notification's Stop action.
  ended,
}

class TripEvent {
  const TripEvent(this.kind, [this.data = const <String, dynamic>{}]);

  final TripEventKind kind;
  final Map<String, dynamic> data;

  String? get code => data['code'] as String?;
  GpsFix? get fix => GpsFix.tryParse(data);

  Map<String, dynamic> toJson() => {'kind': kind.name, ...data};

  static TripEvent? tryParse(Object? raw) {
    if (raw is! Map) return null;
    final m = Map<String, dynamic>.from(raw);
    final kind = TripEventKind.values.firstWhere(
      (k) => k.name == m['kind'],
      orElse: () => TripEventKind.fix,
    );
    return TripEvent(kind, m);
  }
}

abstract class TripForeground {
  /// False on Flutter web (no background GPS, no foreground service).
  bool get supported;

  Future<bool> start({
    required String baseUrl,
    required String token,
    required String tripId,
    String? route,
  });

  Future<void> stop();

  Stream<TripEvent> get events;

  Future<void> dispose();
}
