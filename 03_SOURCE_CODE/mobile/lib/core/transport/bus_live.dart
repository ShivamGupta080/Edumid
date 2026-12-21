/// LIVE BUS TRACKING — viewer models (owner request 2026-12-21).
///
/// ONE source of truth for the two viewer reads:
///
///   GET /transport/live/me   parent → `{data:[row...]}` (one row per ward)
///                            student → `{data:{row}|null, meta:{...}}`
///   GET /transport/live      principal → `{data:[fleetRow...]}`
///
/// VERIFIED LIVE SHAPES (:3100, real demo tokens, 2026-12-21). They are FLAT,
/// not the nested `{bus:{}, fix:{}, nextStop:{}}` the lane brief described:
///
///   row: {studentId, studentName, status:'active'|'stale'|'no_signal',
///         tripActive, route, vehicle, driverId, driverName, driverMobile,
///         lastFixAt, fix:{lat,lng,speed,heading,recordedAt,ageSeconds}|null,
///         stops:[{name,lat,lng}], etaSeconds, school:{name,lat,lng}}
///   fleetRow: {tripId, tripStartedAt, driverId, driverName, driverMobile,
///         vehicle, route, studentCount, stale:bool, lastFixAt,
///         lastFix:{lat,lng,speed,heading,recordedAt,ageSeconds}|null}
///
/// The nested contract shape is ALSO accepted (a `bus`/`driver`/`fix` wrapper
/// is unwrapped) so a backend change in that direction does not break the app.
///
/// HONESTY RULES (C28/B3/C75):
///  • A coordinate is used only when the server actually returned one.
///  • `stale` / `no_signal` never get an invented position; the UI may draw the
///    LAST REAL fix seen this session as a dashed "last known" marker.
///  • Nothing here animates or advances a position on its own.
library;

import 'dart:math' as math;

/// Poll cadence for every viewer surface (parent / student / principal).
const Duration kBusPollInterval = Duration(seconds: 10);

/// `ageSeconds <= 90` → live (green). 90..300 → stale (amber). >300 → no signal.
const int kBusLiveMaxAgeSeconds = 90;
const int kBusStaleMaxAgeSeconds = 300;

/// Backend stale threshold for `/transport/live` fleet rows.
const int kBusFleetStaleSeconds = 120;

/// The three honest states the viewer renders.
enum BusLiveStatus { live, stale, noSignal }

/// Honest `—` marker for a field the server did not return (C28).
const String kBusEmpty = '—';

/// A real GPS fix (only ever built from server coordinates).
class BusLiveFix {
  const BusLiveFix({
    required this.lat,
    required this.lng,
    this.speed,
    this.heading,
    this.ageSeconds,
    this.recordedAt,
  });

  final double lat;
  final double lng;
  final double? speed;
  final double? heading;
  final int? ageSeconds;
  final DateTime? recordedAt;

  BusLiveFix copyWith({int? ageSeconds}) => BusLiveFix(
        lat: lat,
        lng: lng,
        speed: speed,
        heading: heading,
        ageSeconds: ageSeconds ?? this.ageSeconds,
        recordedAt: recordedAt,
      );
}

/// One route stop. `lat`/`lng` are null when the school recorded a name only.
class BusStop {
  const BusStop({required this.name, this.lat, this.lng});
  final String name;
  final double? lat;
  final double? lng;

  bool get hasPoint => lat != null && lng != null;
}

/// A point on the map (school).
class BusPoint {
  const BusPoint({required this.name, this.lat, this.lng});
  final String? name;
  final double? lat;
  final double? lng;

  bool get hasPoint => lat != null && lng != null;
}

/// One child's / one bus's live view.
class BusLiveView {
  const BusLiveView({
    this.studentId,
    this.studentName,
    this.status = BusLiveStatus.noSignal,
    this.assigned = false,
    this.tripActive = false,
    this.route,
    this.vehicle,
    this.driverName,
    this.driverMobile,
    this.fix,
    this.lastKnownFix,
    this.lastFixAt,
    this.etaSeconds,
    this.stops = const <BusStop>[],
    this.school,
    this.busId,
    this.studentCount,
  });

  /// Stable key for the child switcher / last-known memory.
  final String? studentId;
  final String? studentName;

  final BusLiveStatus status;

  /// True when the school actually recorded a transport assignment
  /// (`route != null`). False → "Bus assigned nahi hai" honest state.
  final bool assigned;
  final bool tripActive;

  final String? route;
  final String? vehicle;
  final String? driverName;
  final String? driverMobile;

  /// The CURRENT fix — only when the server returned real coordinates.
  final BusLiveFix? fix;

  /// The last real fix this session saw for this child (dashed marker only).
  final BusLiveFix? lastKnownFix;

  final DateTime? lastFixAt;

  /// Server-computed seconds to the next stop (null when it cannot be honest).
  final int? etaSeconds;

  final List<BusStop> stops;
  final BusPoint? school;

  /// Fleet identity (`/transport/live` uses tripId as the row key).
  final String? busId;
  final int? studentCount;

  /// The fix to draw (current, else last known) — never a synthesised point.
  BusLiveFix? get drawableFix => fix ?? lastKnownFix;

  /// True when the marker on the map is the session's last known position,
  /// i.e. the bus is NOT currently reporting.
  bool get showsLastKnownOnly => fix == null && lastKnownFix != null;

  /// Stops that can actually be drawn.
  List<BusStop> get mappedStops =>
      stops.where((s) => s.hasPoint).toList(growable: false);

  /// Nearest stop ahead of the bus (same heuristic the backend uses for ETA:
  /// the stop minimising the great-circle distance from the current fix).
  /// Null when there is no fix or no stop with coordinates.
  BusStop? get nextStop {
    final f = fix;
    if (f == null) return null;
    BusStop? best;
    double? bestD;
    for (final s in mappedStops) {
      final d = haversineMeters(f.lat, f.lng, s.lat!, s.lng!);
      if (bestD == null || d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  String get childLabel =>
      (studentName != null && studentName!.trim().isNotEmpty)
          ? studentName!.trim()
          : kBusEmpty;

  BusLiveView copyWith({
    BusLiveStatus? status,
    BusLiveFix? fix,
    BusLiveFix? lastKnownFix,
    int? etaSeconds,
  }) =>
      BusLiveView(
        studentId: studentId,
        studentName: studentName,
        status: status ?? this.status,
        assigned: assigned,
        tripActive: tripActive,
        route: route,
        vehicle: vehicle,
        driverName: driverName,
        driverMobile: driverMobile,
        fix: fix ?? this.fix,
        lastKnownFix: lastKnownFix ?? this.lastKnownFix,
        lastFixAt: lastFixAt,
        etaSeconds: etaSeconds ?? this.etaSeconds,
        stops: stops,
        school: school,
        busId: busId,
        studentCount: studentCount,
      );

  /// Key used to remember this bus's last real fix between polls.
  String get sessionKey =>
      (studentId != null && studentId!.isNotEmpty)
          ? studentId!
          : ((busId != null && busId!.isNotEmpty) ? busId! : '${studentName ?? ''}');
}

/* ------------------------------------------------------------------ */
/* Parsing — flat (verified live) shape first, nested contract second. */
/* ------------------------------------------------------------------ */

Map<String, dynamic>? _map(Object? v) =>
    v is Map ? Map<String, dynamic>.from(v) : null;

String? _str(Object? v) {
  if (v == null) return null;
  final s = '$v'.trim();
  return s.isEmpty ? null : s;
}

double? _num(Object? v) {
  if (v == null) return null;
  if (v is num) return v.toDouble();
  return double.tryParse('$v');
}

int? _int(Object? v) {
  if (v == null) return null;
  if (v is int) return v;
  if (v is num) return v.round();
  return int.tryParse('$v');
}

DateTime? _dt(Object? v) {
  final s = _str(v);
  return s == null ? null : DateTime.tryParse(s);
}

BusLiveFix? _fixFrom(Map<String, dynamic>? m) {
  if (m == null) return null;
  final lat = _num(m['lat']);
  final lng = _num(m['lng']);
  if (lat == null || lng == null) return null;
  return BusLiveFix(
    lat: lat,
    lng: lng,
    speed: _num(m['speed']),
    heading: _num(m['heading']),
    ageSeconds: _int(m['ageSeconds']),
    recordedAt: _dt(m['recordedAt'] ?? m['ts']),
  );
}

List<BusStop> _stopsFrom(Object? v) {
  if (v is! List) return const <BusStop>[];
  final out = <BusStop>[];
  for (final e in v) {
    final m = _map(e);
    if (m == null) continue;
    final name = _str(m['name'] ?? m['stopName'] ?? m['stop']);
    if (name == null) continue;
    out.add(BusStop(name: name, lat: _num(m['lat']), lng: _num(m['lng'])));
  }
  return out;
}

BusPoint? _pointFrom(Map<String, dynamic>? m) {
  if (m == null) return null;
  final name = _str(m['name']);
  final lat = _num(m['lat']);
  final lng = _num(m['lng']);
  if (name == null && lat == null && lng == null) return null;
  return BusPoint(name: name, lat: lat, lng: lng);
}

/// Honest status resolution. The backend sends `active|stale|no_signal`; the
/// lane brief said `live|stale|no_signal` — both are accepted, and the age
/// buckets (90 s / 300 s) decide the rendered state.
BusLiveStatus busLiveStatusOf({
  String? raw,
  int? ageSeconds,
  bool hasFix = true,
}) {
  final s = (raw ?? '').toLowerCase().replaceAll(' ', '_');
  bool byAge() {
    final age = ageSeconds;
    if (age == null) return hasFix;
    if (age <= kBusLiveMaxAgeSeconds) return true;
    return false;
  }

  switch (s) {
    case 'active':
    case 'live':
      if (!hasFix && ageSeconds == null) return BusLiveStatus.noSignal;
      if (byAge()) return BusLiveStatus.live;
      final age = ageSeconds ?? 0;
      return age <= kBusStaleMaxAgeSeconds
          ? BusLiveStatus.stale
          : BusLiveStatus.noSignal;
    case 'stale':
      final age = ageSeconds;
      if (age != null && age > kBusStaleMaxAgeSeconds) return BusLiveStatus.noSignal;
      return BusLiveStatus.stale;
    case 'no_signal':
    case 'nosignal':
    case 'offline':
      return BusLiveStatus.noSignal;
    default:
      if (!hasFix) return BusLiveStatus.noSignal;
      if (ageSeconds == null) return BusLiveStatus.live;
      if (ageSeconds <= kBusLiveMaxAgeSeconds) return BusLiveStatus.live;
      if (ageSeconds <= kBusStaleMaxAgeSeconds) return BusLiveStatus.stale;
      return BusLiveStatus.noSignal;
  }
}

/// One `/transport/live/me` row → a [BusLiveView]. Accepts the flat live shape
/// and the nested `{bus:{}, fix:{}, nextStop:{}}` contract shape.
BusLiveView? busLiveViewFromRow(Object? raw) {
  final row = _map(raw);
  if (row == null || row.isEmpty) return null;

  final bus = _map(row['bus']) ?? row;
  final driver = _map(bus['driver']) ?? _map(row['driver']);
  final trip = _map(row['trip']);

  final route = _str(bus['route'] ?? row['route'] ?? row['routeName']);
  final fix = _fixFrom(_map(row['fix']) ?? _map(bus['fix']));
  final lastFixAt = _dt(row['lastFixAt'] ?? bus['lastFixAt']);
  final fixAge = fix?.ageSeconds ??
      (lastFixAt == null
          ? null
          : DateTime.now().difference(lastFixAt).inSeconds.clamp(0, 1 << 31));
  final status = busLiveStatusOf(
    raw: _str(row['status']) ?? _str(bus['status']),
    ageSeconds: fixAge,
    hasFix: fix != null,
  );

  return BusLiveView(
    studentId: _str(row['studentId'] ?? bus['studentId']),
    studentName: _str(row['studentName'] ?? bus['studentName']),
    status: status,
    assigned: route != null,
    tripActive: (row['tripActive'] ?? bus['tripActive'] ?? trip != null) == true,
    route: route,
    vehicle: _str(bus['vehicle'] ?? row['vehicle'] ?? bus['plate']),
    driverName: _str(driver?['name'] ?? row['driverName'] ?? bus['driverName']),
    driverMobile:
        _str(driver?['phone'] ?? row['driverMobile'] ?? bus['driverMobile']),
    fix: fix,
    lastFixAt: lastFixAt,
    etaSeconds: _int(row['etaSeconds']) ?? _int(_map(row['nextStop'])?['etaSeconds']),
    stops: _stopsFrom(row['stops'] ?? bus['stops']),
    school: _pointFrom(_map(row['school']) ?? _map(bus['school'])),
    busId: _str(row['busId'] ?? bus['busId']),
  );
}

/// `GET /transport/live/me` body → the caller's children's views.
/// Parent: `data` is a LIST. Student: `data` is a single object (or null).
List<BusLiveView> busLiveViewsFromBody(Map<String, dynamic> body) {
  final data = body['data'];
  if (data is List) {
    final out = <BusLiveView>[];
    for (final r in data) {
      final v = busLiveViewFromRow(r);
      if (v != null) out.add(v);
    }
    return out;
  }
  final one = busLiveViewFromRow(data);
  return one == null ? const <BusLiveView>[] : [one];
}

/// `meta.reason` from a `/transport/live/me` body (`no-assignment`, …).
String? busLiveReason(Map<String, dynamic> body) {
  final meta = _map(body['meta']);
  return _str(meta?['reason']);
}

/// `GET /transport/live` (fleet) → one view per ACTIVE trip.
List<BusLiveView> busFleetViewsFromBody(Map<String, dynamic> body) {
  final data = body['data'];
  if (data is! List) return const <BusLiveView>[];
  final out = <BusLiveView>[];
  for (final e in data) {
    final row = _map(e);
    if (row == null) continue;
    final fix = _fixFrom(_map(row['lastFix']) ?? _map(row['fix']));
    final lastFixAt = _dt(row['lastFixAt']);
    final age = fix?.ageSeconds ??
        (lastFixAt == null
            ? null
            : DateTime.now().difference(lastFixAt).inSeconds.clamp(0, 1 << 31));
    final staleFlag = row['stale'] == true;
    final status = staleFlag
        ? (age != null && age > kBusStaleMaxAgeSeconds
            ? BusLiveStatus.noSignal
            : BusLiveStatus.stale)
        : busLiveStatusOf(
            raw: _str(row['status']),
            ageSeconds: age,
            hasFix: fix != null,
          );
    out.add(BusLiveView(
      busId: _str(row['busId'] ?? row['tripId']),
      studentName: _str(row['driverName']),
      status: status,
      assigned: _str(row['route']) != null,
      tripActive: true,
      route: _str(row['route']),
      vehicle: _str(row['vehicle']),
      driverName: _str(row['driverName']),
      driverMobile: _str(row['driverMobile']),
      fix: fix,
      lastFixAt: lastFixAt,
      studentCount: _int(row['studentCount']),
    ));
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Formatting (pure — unit tested)                                     */
/* ------------------------------------------------------------------ */

/// `42` → `'42s ago'`, `120` → `'2m ago'`, `3700` → `'1h 1m ago'`.
String busAgeLabel(int? ageSeconds) {
  final a = ageSeconds;
  if (a == null) return kBusEmpty;
  if (a < 0) return '0s ago';
  if (a < 60) return '${a}s ago';
  if (a < 3600) return '${a ~/ 60}m ago';
  return '${a ~/ 3600}h ${(a % 3600) ~/ 60}m ago';
}

/// The chip under the map: `'Last updated 12s ago'`.
String busLastUpdatedLabel(int? ageSeconds) =>
    ageSeconds == null ? 'Last updated $kBusEmpty' : 'Last updated ${busAgeLabel(ageSeconds)}';

/// The status chip text. Live / `Signal weak · 2m ago` / No signal.
String busStatusLabel(BusLiveStatus status, int? ageSeconds) => switch (status) {
      BusLiveStatus.live => 'Live',
      BusLiveStatus.stale => 'Signal weak · ${busAgeLabel(ageSeconds)}',
      BusLiveStatus.noSignal => 'No signal',
    };

/// ETA: null → `—` (never invented), `<=60s` → `Under a minute`,
/// `<1h` → `N min`, else `Hh Mm`.
String busEtaLabel(int? seconds) {
  final s = seconds;
  if (s == null || s < 0) return kBusEmpty;
  if (s <= 60) return 'Under a minute';
  if (s < 3600) return '${(s / 60).round()} min';
  return '${s ~/ 3600}h ${(s % 3600) ~/ 60}m';
}

/// Great-circle distance in metres (same formula as the backend util).
double haversineMeters(double lat1, double lng1, double lat2, double lng2) {
  const r = 6371000.0;
  final toRad = math.pi / 180;
  final dLat = (lat2 - lat1) * toRad;
  final dLng = (lng2 - lng1) * toRad;
  final a = math.sin(dLat / 2) * math.sin(dLat / 2) +
      math.cos(lat1 * toRad) *
          math.cos(lat2 * toRad) *
          math.sin(dLng / 2) *
          math.sin(dLng / 2);
  return 2 * r * math.asin(math.min(1, math.sqrt(a)));
}
