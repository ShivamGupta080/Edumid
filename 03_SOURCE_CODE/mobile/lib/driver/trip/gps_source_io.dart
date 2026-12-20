/// Android / iOS / desktop GPS via `geolocator` (real device stream, no mock).
///
/// Permissions handled here: ACCESS_FINE_LOCATION (runtime), plus the OS
/// location switch. ACCESS_BACKGROUND_LOCATION is requested by the platform
/// layer through `requestBackground()` so the foreground-service trip can keep
/// reporting while the driver app is minimised (see foreground_io.dart).
import 'dart:async';

import 'package:geolocator/geolocator.dart';

import 'gps_source_base.dart';
import 'trip_state.dart';

GpsSource createGpsSource() => GeolocatorGpsSource();

class GeolocatorGpsSource implements GpsSource {
  StreamSubscription<Position>? _sub;

  @override
  bool get supported => true;

  @override
  Future<GpsStatus> request() async {
    if (!await Geolocator.isLocationServiceEnabled()) return GpsStatus.serviceOff;
    var p = await Geolocator.checkPermission();
    if (p == LocationPermission.denied) p = await Geolocator.requestPermission();
    if (p == LocationPermission.deniedForever) return GpsStatus.deniedForever;
    if (p == LocationPermission.denied) return GpsStatus.denied;
    return GpsStatus.ok;
  }

  /// "Allow all the time" — needed only for the background trip. Android 11+
  /// may send the user to the app-settings screen; the returned status is
  /// honest either way (the trip still works while the app is open).
  Future<bool> requestBackground() async {
    final p = await Geolocator.checkPermission();
    if (p == LocationPermission.always) return true;
    final r = await Geolocator.requestPermission();
    return r == LocationPermission.always;
  }

  @override
  Stream<GpsFix> get fixes => Geolocator.getPositionStream(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          distanceFilter: 0,
        ),
      ).map((p) => GpsFix(
            lat: p.latitude,
            lng: p.longitude,
            recordedAt: p.timestamp,
            speed: p.speed.isFinite ? p.speed : null,
            heading: p.heading.isFinite ? p.heading : null,
            accuracy: p.accuracy.isFinite ? p.accuracy : null,
          ));

  @override
  Future<void> dispose() async {
    await _sub?.cancel();
    _sub = null;
  }
}
