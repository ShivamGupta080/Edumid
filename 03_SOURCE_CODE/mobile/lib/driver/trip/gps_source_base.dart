/// Shared GPS-source contract for the driver app.
///
/// The concrete implementation is chosen by conditional import:
///   io (Android/iOS/desktop) -> `gps_source_io.dart` (geolocator)
///   web                       -> `gps_source_web.dart` (honest unsupported stub)
/// Consumers import this base + the conditional factory:
///   `import 'gps_source_web.dart' if (dart.library.io) 'gps_source_io.dart';`
import 'trip_state.dart';

/// Why GPS is (not) usable right now.
enum GpsStatus {
  /// No GPS on this platform (Flutter web) — never faked.
  unsupported,

  /// Runtime permission refused.
  denied,

  /// Refused permanently — only the OS app-settings screen can grant it.
  deniedForever,

  /// Permission is fine but the device location switch is OFF.
  serviceOff,

  /// Ready.
  ok,
}

/// A source of device fixes + the permission handshake.
abstract class GpsSource {
  bool get supported;
  Future<GpsStatus> request();
  Stream<GpsFix> get fixes;
  Future<void> dispose();
}
