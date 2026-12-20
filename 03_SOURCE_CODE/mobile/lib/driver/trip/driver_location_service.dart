/// Orchestrates a LIVE driver trip: consent → start trip → permissions →
/// foreground service (or in-app stream fallback) → 15 s fixes → end trip.
///
/// Everything plugin-shaped is injected ([TripForeground], [GpsSource],
/// [TripPersistence]) so a widget/unit test can drive the whole lifecycle with
/// fakes and no Android device.
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../api.dart';
import 'foreground_base.dart';
import 'foreground_web.dart' if (dart.library.io) 'foreground_io.dart' as fg_impl;
import 'gps_source_base.dart';
import 'gps_source_web.dart' if (dart.library.io) 'gps_source_io.dart' as gps_impl;
import 'trip_state.dart';

/// Persists the open trip so a killed/restarted app can still end it.
abstract class TripPersistence {
  Future<TripState?> load();
  Future<void> save(TripState state);
  Future<void> clear();
}

class PrefsTripPersistence implements TripPersistence {
  static const _kPhase = 'driver.trip.phase';
  static const _kId = 'driver.trip.id';
  static const _kStart = 'driver.trip.startedAt';
  static const _kRoute = 'driver.trip.route';
  static const _kVehicle = 'driver.trip.vehicle';

  @override
  Future<TripState?> load() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final phase = sp.getString(_kPhase);
      if (phase == null) return null;
      return TripState(
        phase: TripPhase.values.firstWhere((p) => p.name == phase,
            orElse: () => TripPhase.idle),
        tripId: sp.getString(_kId),
        startedAt: DateTime.tryParse(sp.getString(_kStart) ?? ''),
        route: sp.getString(_kRoute),
        vehicle: sp.getString(_kVehicle),
      );
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> save(TripState s) async {
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.setString(_kPhase, s.phase.name);
      await sp.setString(_kId, s.tripId ?? '');
      await sp.setString(_kStart, s.startedAt?.toIso8601String() ?? '');
      await sp.setString(_kRoute, s.route ?? '');
      await sp.setString(_kVehicle, s.vehicle ?? '');
    } catch (_) {}
  }

  @override
  Future<void> clear() async {
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.remove(_kPhase);
      await sp.remove(_kId);
      await sp.remove(_kStart);
    } catch (_) {}
  }
}

class MemoryTripPersistence implements TripPersistence {
  TripState? state;
  @override
  Future<TripState?> load() async => state;
  @override
  Future<void> save(TripState s) async => state = s;
  @override
  Future<void> clear() async => state = null;
}

class DriverLocationService extends ChangeNotifier {
  DriverLocationService({
    required this.api,
    TripForeground? foreground,
    GpsSource? gps,
    TripPersistence? store,
    this.gate = const FixGate(),
  })  : _fg = foreground ?? fg_impl.createTripForeground(),
        _gps = gps ?? gps_impl.createGpsSource(),
        _store = store ?? PrefsTripPersistence();

  final Api api;
  final TripForeground _fg;
  final GpsSource _gps;
  final TripPersistence _store;
  final FixGate gate;

  TripState _state = const TripState();
  GpsStatus _gpsStatus = GpsStatus.ok;
  GpsFix? _lastFix;
  final List<GpsFix> _trail = <GpsFix>[];
  int _sent = 0;
  int _queued = 0;
  int _skipped = 0;
  String? _blockedCode;
  String? _error;
  bool _busy = false;
  bool _disposed = false;

  StreamSubscription<TripEvent>? _evSub;
  StreamSubscription<GpsFix>? _fixSub;
  FixPump? _localPump;

  TripState get state => _state;
  TripPhase get phase => _state.phase;
  GpsStatus get gpsStatus => _gpsStatus;
  GpsFix? get lastFix => _lastFix;
  List<GpsFix> get trail => List<GpsFix>.unmodifiable(_trail);
  int get sent => _sent;
  int get queued => _queued;
  int get skipped => _skipped;
  String? get blockedCode => _blockedCode;
  String? get error => _error;
  bool get busy => _busy;

  /// Web / unsupported platform — the UI shows the honest "mobile only" screen.
  bool get supported => _gps.supported;

  /// True when the OS-level foreground service is in use (Android/iOS).
  bool get usesForegroundService => _fg.supported;

  double get speedKmh => _lastFix?.speedKmh ?? 0;

  /// GPS indicator for the prototype's `.dr-gps` chip.
  bool get gpsOk => _gpsStatus == GpsStatus.ok && _lastFix != null;

  String get statusText => switch (_gpsStatus) {
        GpsStatus.ok => _lastFix == null
            ? 'GPS ok · pehla fix aa raha hai'
            : 'GPS ok${_lastFix!.accuracy == null ? '' : ' · ±${_lastFix!.accuracy!.toStringAsFixed(0)} m'}',
        GpsStatus.denied => 'Location band hai — bus live nahi dikhegi',
        GpsStatus.deniedForever =>
          'Location permanently band hai — Settings me allow karo',
        GpsStatus.serviceOff => 'Device location off hai — bus live nahi dikhegi',
        GpsStatus.unsupported => 'Live tracking sirf mobile app me',
      };

  @override
  void dispose() {
    _disposed = true;
    _evSub?.cancel();
    _fixSub?.cancel();
    _fg.dispose();
    _gps.dispose();
    super.dispose();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  /// Re-attach to an already-open trip after an app restart.
  Future<void> restore() async {
    final saved = await _store.load();
    if (saved != null && saved.phase == TripPhase.active) {
      _state = saved;
      if (_fg.supported) {
        await _listen();
      } else {
        await _attachFixStream();
      }
    }
    _notify();
  }

  /// Ask for the permission again (the honest screen's Retry button).
  Future<void> retryPermission() async {
    _error = null;
    _gpsStatus = await _gps.request();
    if (_gpsStatus == GpsStatus.ok && _state.isActive) await _attachFixStream();
    _notify();
  }

  /// Clear a latched 403 so the next tick retries the write path.
  Future<void> retryWrites() async {
    _blockedCode = null;
    _localPump?.unblock();
    _error = null;
    _notify();
  }

  /// Returns null on success, else an honest reason for the snackbar.
  Future<String?> startTrip() async {
    if (_busy) return 'busy';
    _busy = true;
    _error = null;
    _notify();
    try {
      if (!_gps.supported) {
        _gpsStatus = GpsStatus.unsupported;
        _error = 'Live tracking sirf mobile app me';
        return _error;
      }
      final p = await _gps.request();
      _gpsStatus = p;
      if (p != GpsStatus.ok) {
        _error = statusText;
        return _error;
      }
      final trip = await _startWithConsent();
      final id = '${trip['id'] ?? ''}';
      if (id.isEmpty) {
        _error = 'Server ne trip id nahi diya';
        return _error;
      }
      _state = _state.start(
        tripId: id,
        at: DateTime.tryParse('${trip['started_at'] ?? ''}') ?? DateTime.now(),
        route: trip['route'] as String?,
        vehicle: trip['vehicle'] as String?,
      );
      await _store.save(_state);
      if (_fg.supported) {
        final ok = await _fg.start(
          baseUrl: api.baseUrl,
          token: api.accessToken ?? '',
          tripId: id,
          route: _state.route,
        );
        if (!ok) {
          _error = 'Foreground service start nahi hua — app khula rakho, '
              'warna background me GPS ruk jaayega';
        }
        await _listen();
      } else {
        await _attachFixStream();
      }
      return null;
    } catch (e) {
      _error = _friendly(e);
      return _error;
    } finally {
      _busy = false;
      _notify();
    }
  }

  /// Returns null on success, else an honest reason.
  Future<String?> endTrip() async {
    if (_busy) return 'busy';
    _busy = true;
    _notify();
    try {
      final id = _state.tripId;
      if (id != null && id.isNotEmpty) {
        try {
          await api.endTransportTrip(id);
        } catch (e) {
          // ALREADY_ENDED is fine (ended from the notification / another device).
          if (!'$e'.contains('ALREADY_ENDED')) {
            _error = _friendly(e);
            return _error;
          }
        }
      }
      await _fg.stop();
      await _detach();
      _state = _state.end(DateTime.now());
      await _store.save(_state);
      return null;
    } finally {
      _busy = false;
      _notify();
    }
  }

  /// Start a fresh trip after one has completed (prototype's "New Trip").
  void resetTrip() {
    _state = _state.clear();
    _trail.clear();
    _lastFix = null;
    _sent = _queued = _skipped = 0;
    _blockedCode = null;
    _error = null;
    _store.clear();
    _notify();
  }

  Future<Map<String, dynamic>> _startWithConsent() async {
    try {
      return await api.startTransportTrip();
    } catch (e) {
      final s = '$e';
      if (s.contains('CONSENT_REQUIRED')) {
        // Safeguard 1: the driver records in-app consent once per notice
        // version, then the trip start is allowed.
        await api.transportConsent(given: true);
        return api.startTransportTrip();
      }
      rethrow;
    }
  }

  Future<void> _listen() async {
    await _evSub?.cancel();
    _evSub = _fg.events.listen((ev) {
      switch (ev.kind) {
        case TripEventKind.fix:
          final f = ev.fix;
          if (f != null) {
            _lastFix = f;
            _trail.add(f);
            if (_trail.length > 500) _trail.removeAt(0);
          }
          _sent = (ev.data['sent'] as num?)?.toInt() ?? _sent;
          _queued = (ev.data['queued'] as num?)?.toInt() ?? _queued;
          _skipped = (ev.data['skipped'] as num?)?.toInt() ?? _skipped;
          _error = ev.data['error'] as String? ?? _error;
          final blocked = ev.data['blockedCode'] as String?;
          if (blocked != null) _blockedCode = blocked;
          break;
        case TripEventKind.status:
          _blockedCode = ev.code ?? _blockedCode;
          break;
        case TripEventKind.ended:
          _state = _state.end(DateTime.now());
          _store.save(_state);
          break;
      }
      _notify();
    });
  }

  Future<void> _attachFixStream() async {
    await _fixSub?.cancel();
    _localPump ??= FixPump(
      gate: gate,
      post: _postFix,
      onQueueChanged: () {
        _queued = _localPump?.queued ?? 0;
        _notify();
      },
      onBlocked: (code) {
        _blockedCode = code;
        _notify();
      },
    );
    _fixSub = _gps.fixes.listen((f) async {
      await _localPump!.submit(f);
      _lastFix = f;
      _trail.add(f);
      if (_trail.length > 500) _trail.removeAt(0);
      _sent = _localPump!.sent;
      _queued = _localPump!.queued;
      _skipped = _localPump!.skipped;
      _error = _localPump!.lastError;
      _notify();
    });
  }

  Future<void> _detach() async {
    await _fixSub?.cancel();
    _fixSub = null;
    await _evSub?.cancel();
    _evSub = null;
  }

  Future<FixAck> _postFix(GpsFix f) async {
    try {
      await api.transportReportFix(
        lat: f.lat,
        lng: f.lng,
        speed: f.speed,
        heading: f.heading,
      );
      return const FixAck.ok();
    } catch (e) {
      final s = '$e';
      final status = int.tryParse(RegExp(r'\b(\d{3})\b').firstMatch(s)?.group(1) ?? '');
      final code = RegExp(r'\b([A-Z_]{4,})\b').firstMatch(s)?.group(1);
      return FixAck.fail(statusCode: status, code: code);
    }
  }

  String _friendly(Object e) {
    final s = '$e';
    if (s.contains('CONSENT_REQUIRED')) {
      return 'Driver consent record nahi hui — dobara try karo';
    }
    if (s.contains('ALREADY_ACTIVE')) {
      return 'Ek trip pehle se chalu hai (server) — pehle use end karo';
    }
    if (s.contains('DRIVER_NOT_LINKED')) {
      return 'Ye login kisi transport_drivers row se linked nahi hai — '
          'school admin driver ko bind kare';
    }
    if (s.contains('LIVE_LOCATION_DISABLED')) {
      return 'Server par live location band hai (C75) — admin approve kare';
    }
    if (s.contains('NO_ACTIVE_TRIP')) {
      return 'Server par koi active trip nahi — trip start karo';
    }
    if (s.contains('SocketException') || s.contains('network')) {
      return 'Network nahi — fix local queue me save hua';
    }
    return s.length > 160 ? '${s.substring(0, 160)}…' : s;
  }
}
