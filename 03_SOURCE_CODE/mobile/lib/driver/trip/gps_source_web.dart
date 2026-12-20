/// Flutter web: the browser has no background GPS / foreground service, so the
/// driver app says so honestly instead of pretending. See driver_live_map.dart
/// for the on-screen "Live tracking sirf mobile app me" state.
import 'gps_source_base.dart';
import 'trip_state.dart';

GpsSource createGpsSource() => const UnsupportedGpsSource();

class UnsupportedGpsSource implements GpsSource {
  const UnsupportedGpsSource();

  @override
  bool get supported => false;

  @override
  Future<GpsStatus> request() async => GpsStatus.unsupported;

  @override
  Stream<GpsFix> get fixes => const Stream<GpsFix>.empty();

  @override
  Future<void> dispose() async {}
}
