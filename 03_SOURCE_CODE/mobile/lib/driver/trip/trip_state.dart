/// EdumID Driver — pure trip-lifecycle + GPS fix pipeline.
///
/// NOTHING in this file touches a plugin, the network or a widget: the whole
/// state machine and the fix gate/queue are plain Dart so `flutter test` can
/// prove them. The plugin layers (`gps_source_io.dart`, `foreground_io.dart`)
/// only *feed* this logic.
///
/// Contract source of truth:
///   POST /transport/trips/start        {route?, vehicle?} -> {data:{id,vehicle,route,started_at,status}}
///   POST /transport/trips/:id/end      {reason}            -> {data:{...,ended_at,end_reason,points_count}}
///   POST /transport/locations          {lat,lng,speed?,heading?} (driver role: no driverId, server resolves own row)
///   POST /transport/consent            {given, noticeVersion?} — start-trip is 403 CONSENT_REQUIRED without it
library;

/// Trip lifecycle phase. The prototype's pill is Not Started / Active / Completed.
enum TripPhase { idle, active, ended }

/// One device GPS fix.
class GpsFix {
  const GpsFix({
    required this.lat,
    required this.lng,
    required this.recordedAt,
    this.speed,
    this.heading,
    this.accuracy,
  });

  final double lat;
  final double lng;
  final DateTime recordedAt;

  /// Metres per second (geolocator's unit) — the API body wants it as-is.
  final double? speed;

  /// Degrees, 0..360.
  final double? heading;

  /// Horizontal accuracy in metres (device side only).
  final double? accuracy;

  /// Owner rule: a fix with accuracy worse than 50 m is skipped, not sent.
  static const double maxAccuracyMetres = 50;

  bool get usable => accuracy == null || accuracy! <= maxAccuracyMetres;

  double get speedKmh => ((speed ?? 0) * 3.6).clamp(0, 400).toDouble();

  /// POST /transport/locations body. `accuracy` is deliberately NOT included:
  /// the backend `ReportLocationDto` declares only driverId/lat/lng/speed/heading,
  /// so accuracy stays a client-side filter.
  Map<String, dynamic> toBody() => {
        'lat': double.parse(lat.toStringAsFixed(6)),
        'lng': double.parse(lng.toStringAsFixed(6)),
        if (speed != null && speed!.isFinite)
          'speed': double.parse(speed!.toStringAsFixed(2)),
        if (heading != null && heading!.isFinite)
          'heading': double.parse(heading!.toStringAsFixed(1)),
      };

  /// Full record for the local queue / main-isolate mirror.
  Map<String, dynamic> toJson() => {
        ...toBody(),
        'recordedAt': recordedAt.toIso8601String(),
        if (accuracy != null) 'accuracy': accuracy,
      };

  static GpsFix? tryParse(Map<String, dynamic> m) {
    final lat = _num(m['lat']);
    final lng = _num(m['lng']);
    if (lat == null || lng == null) return null;
    final at = DateTime.tryParse('${m['recordedAt'] ?? ''}') ?? DateTime.now();
    return GpsFix(
      lat: lat,
      lng: lng,
      recordedAt: at,
      speed: _num(m['speed']),
      heading: _num(m['heading']),
      accuracy: _num(m['accuracy']),
    );
  }

  static double? _num(Object? v) => v is num ? v.toDouble() : double.tryParse('$v');
}

/// Immutable trip lifecycle. Only an `active` trip may report fixes
/// (backend safeguard 2: location is shared only between start and end).
class TripState {
  const TripState({
    this.phase = TripPhase.idle,
    this.tripId,
    this.startedAt,
    this.endedAt,
    this.route,
    this.vehicle,
  });

  final TripPhase phase;
  final String? tripId;
  final DateTime? startedAt;
  final DateTime? endedAt;
  final String? route;
  final String? vehicle;

  bool get isActive => phase == TripPhase.active;
  bool get canStart => phase != TripPhase.active;
  bool get canEnd => phase == TripPhase.active && (tripId?.isNotEmpty ?? false);

  /// The prototype's pill text.
  String get label => switch (phase) {
        TripPhase.active => 'Active',
        TripPhase.ended => 'Completed',
        TripPhase.idle => 'Not Started',
      };

  TripState start({
    required String tripId,
    required DateTime at,
    String? route,
    String? vehicle,
  }) =>
      TripState(
        phase: TripPhase.active,
        tripId: tripId,
        startedAt: at,
        route: route,
        vehicle: vehicle,
      );

  TripState end(DateTime at) => TripState(
        phase: TripPhase.ended,
        tripId: tripId,
        startedAt: startedAt,
        endedAt: at,
        route: route,
        vehicle: vehicle,
      );

  TripState clear() => const TripState();
}

/// 15 s cadence + accuracy filter. Configurable const so the owner can tune it.
class FixGate {
  const FixGate({
    this.interval = const Duration(seconds: 15),
    this.maxAccuracyMetres = GpsFix.maxAccuracyMetres,
  });

  final Duration interval;
  final double maxAccuracyMetres;

  bool accept(GpsFix fix, DateTime now, DateTime? lastSentAt) {
    final acc = fix.accuracy;
    if (acc != null && acc > maxAccuracyMetres) return false;
    if (lastSentAt != null && now.difference(lastSentAt) < interval) return false;
    return true;
  }
}

/// Bounded offline queue (oldest dropped first) — survives a dead network
/// without growing without limit on a long trip.
class FixQueue {
  FixQueue({this.max = 50, List<GpsFix>? initial})
      : _items = List<GpsFix>.from(initial ?? const <GpsFix>[]);

  final int max;
  final List<GpsFix> _items;

  int get length => _items.length;
  bool get isEmpty => _items.isEmpty;
  bool get isNotEmpty => _items.isNotEmpty;
  GpsFix get first => _items.first;
  List<GpsFix> get items => List<GpsFix>.unmodifiable(_items);

  void add(GpsFix fix) {
    _items.add(fix);
    while (_items.length > max) {
      _items.removeAt(0);
    }
  }

  void removeFirst() {
    if (_items.isNotEmpty) _items.removeAt(0);
  }

  void clear() => _items.clear();

  List<Map<String, dynamic>> toJson() =>
      _items.map((f) => f.toJson()).toList(growable: false);

  static FixQueue fromJson(Object? raw, {int max = 50}) {
    final q = FixQueue(max: max);
    if (raw is List) {
      for (final e in raw) {
        if (e is Map) {
          final f = GpsFix.tryParse(Map<String, dynamic>.from(e));
          if (f != null) q.add(f);
        }
      }
    }
    return q;
  }
}

/// Result of one POST /transport/locations attempt.
class FixAck {
  const FixAck.ok([this.statusCode = 200, this.code])
      : ok = true,
        error = null;

  const FixAck.fail({this.statusCode, this.code, this.error}) : ok = false;

  final bool ok;
  final int? statusCode;
  final String? code;
  final String? error;

  /// 403 = the server refused the whole write path (C75 `LIVE_LOCATION_DISABLED`
  /// or `NO_ACTIVE_TRIP`). Retrying every 15 s would be pointless and would
  /// hammer the backend, so the pump latches until [FixPump.unblock].
  bool get fatal => statusCode == 403;
}

/// The pump: gate → flush the backlog → post → queue on failure.
class FixPump {
  FixPump({
    required this.post,
    this.gate = const FixGate(),
    FixQueue? queue,
    this.onQueueChanged,
    this.onBlocked,
  }) : queue = queue ?? FixQueue();

  final Future<FixAck> Function(GpsFix fix) post;
  final FixGate gate;
  final FixQueue queue;
  final void Function()? onQueueChanged;
  final void Function(String code)? onBlocked;

  int _sent = 0;
  int _skipped = 0;
  int? _lastStatusCode;
  String? _lastError;
  String? _blockedCode;
  DateTime? _lastSentAt;

  int get sent => _sent;
  int get skipped => _skipped;
  int get queued => queue.length;
  int? get lastStatusCode => _lastStatusCode;
  String? get lastError => _lastError;
  String? get blockedCode => _blockedCode;
  DateTime? get lastSentAt => _lastSentAt;

  /// Called when the driver re-enables the feature / reconnects.
  void unblock() {
    _blockedCode = null;
    _lastStatusCode = null;
  }

  /// Feed one device fix. Returns true when a POST was actually attempted.
  Future<bool> submit(GpsFix fix, {DateTime? now}) async {
    final at = now ?? fix.recordedAt;
    if (!fix.usable) {
      _skipped++;
      return false;
    }
    if (_blockedCode != null) {
      queue.add(fix);
      onQueueChanged?.call();
      return false;
    }
    if (!gate.accept(fix, at, _lastSentAt)) {
      _skipped++;
      return false;
    }
    await flush();
    if (_blockedCode != null) {
      queue.add(fix);
      onQueueChanged?.call();
      return false;
    }
    final ack = await _send(fix);
    if (ack.ok) {
      _sent++;
      _lastSentAt = at;
    } else {
      queue.add(fix);
      onQueueChanged?.call();
    }
    return true;
  }

  /// Push the backlog, oldest first; stops at the first failure (network is
  /// still down) so the order is preserved.
  Future<void> flush() async {
    var changed = false;
    while (_blockedCode == null && queue.isNotEmpty) {
      final fix = queue.first;
      final ack = await _send(fix);
      if (!ack.ok) break;
      queue.removeFirst();
      _sent++;
      _lastSentAt = fix.recordedAt;
      changed = true;
    }
    if (changed) onQueueChanged?.call();
  }

  Future<FixAck> _send(GpsFix fix) async {
    try {
      final ack = await post(fix);
      _lastStatusCode = ack.statusCode;
      if (ack.ok) {
        _lastError = null;
      } else {
        _lastError = ack.code ?? ack.error ?? 'HTTP ${ack.statusCode}';
        if (ack.fatal) {
          _blockedCode = ack.code ?? 'FORBIDDEN';
          onBlocked?.call(_blockedCode!);
        }
      }
      return ack;
    } catch (e) {
      _lastError = e is Exception ? '$e' : '$e';
      _lastStatusCode = null;
      return const FixAck.fail(error: 'network');
    }
  }
}
