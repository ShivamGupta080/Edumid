/// LIVE BUS TRACKING — polling engine (owner request 2026-12-21).
///
/// One poller drives every viewer surface:
///   • polls [kBusPollInterval] (10 s, const) — never a tighter loop,
///   • PAUSES while the app is backgrounded (`AppLifecycleState.paused` /
///     `inactive` / `hidden`) and REFRESHES IMMEDIATELY on resume,
///   • keeps the last good snapshot on a failed poll and flips [offline] so the
///     screen can show "Offline · retrying" — never a fake success,
///   • never invents a value: a throw leaves [snapshot] untouched.
library;

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import 'bus_live.dart';

/// Fetches one parsed snapshot. A throw is an honest failure.
typedef BusLiveFetch<T> = Future<T> Function();

/// Polls a live-bus read on a fixed cadence with lifecycle awareness.
class BusLivePoller<T> extends ChangeNotifier {
  BusLivePoller({
    required BusLiveFetch<T> fetch,
    this.interval = kBusPollInterval,
    DateTime Function()? clock,
  })  : _fetch = fetch,
        _clock = clock ?? DateTime.now;

  final BusLiveFetch<T> _fetch;
  final Duration interval;
  final DateTime Function() _clock;

  T? _snapshot;
  Object? _error;
  bool _loading = true;
  bool _offline = false;
  bool _inFlight = false;
  bool _paused = false;
  DateTime? _lastOkAt;
  DateTime? _lastAttemptAt;
  int _polls = 0;
  Timer? _timer;

  /// Last successfully parsed snapshot (never cleared by a failure).
  T? get snapshot => _snapshot;

  /// The error of the LAST failed poll, cleared on the next success.
  Object? get error => _error;

  /// First load still in flight (nothing to render yet).
  bool get loading => _loading && _snapshot == null;

  /// A poll failed but a previous snapshot is still on screen → the honest
  /// "Offline · retrying" banner.
  bool get offline => _offline;

  /// True when a snapshot exists at all.
  bool get hasData => _snapshot != null;

  bool get paused => _paused;

  /// Completed poll attempts (tests assert pause/resume on this).
  int get polls => _polls;

  DateTime? get lastOkAt => _lastOkAt;
  DateTime? get lastAttemptAt => _lastAttemptAt;

  /// Seconds since the last SUCCESSFUL poll — the "Last updated Xs ago" chip.
  int? get secondsSinceOk {
    final t = _lastOkAt;
    if (t == null) return null;
    return _clock().difference(t).inSeconds.clamp(0, 1 << 31);
  }

  /// Starts polling (idempotent). The first fetch fires immediately.
  void start() {
    if (_paused) return;
    _timer ??= Timer.periodic(interval, (_) => refresh());
    if (!_inFlight) unawaited(refresh());
  }

  /// App went to background — stop the timer, no network in the background.
  void pause() {
    if (_paused) return;
    _paused = true;
    _timer?.cancel();
    _timer = null;
    notifyListeners();
  }

  /// App came back — refresh IMMEDIATELY, then resume the cadence.
  void resume() {
    if (!_paused) {
      // Already running (e.g. a cold start) — still refresh once.
      if (_timer == null) start();
      return;
    }
    _paused = false;
    _timer = Timer.periodic(interval, (_) => refresh());
    unawaited(refresh());
    notifyListeners();
  }

  /// Delegates a Flutter lifecycle event. Screens call this from their own
  /// `didChangeAppLifecycleState`.
  void handleLifecycle(AppLifecycleState state) {
    switch (state) {
      case AppLifecycleState.paused:
      case AppLifecycleState.inactive:
      case AppLifecycleState.hidden:
      case AppLifecycleState.detached:
        pause();
      case AppLifecycleState.resumed:
        resume();
    }
  }

  /// One poll. Overlapping calls are ignored (a slow network must not stack).
  Future<void> refresh() async {
    if (_inFlight) return;
    _inFlight = true;
    _lastAttemptAt = _clock();
    _polls++;
    try {
      final next = await _fetch();
      _snapshot = next;
      _lastOkAt = _clock();
      _error = null;
      _offline = false;
    } catch (e) {
      _error = e;
      // Keep the last real data on screen; say honestly that it is stale.
      _offline = _snapshot != null;
    } finally {
      _inFlight = false;
      _loading = false;
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _timer = null;
    super.dispose();
  }
}

/// Adds the session "last known fix" memory: when the server stops returning a
/// fix (status `stale` / `no_signal`) the map may still draw the LAST REAL
/// coordinate seen this session, as a dashed marker. Nothing is invented.
class BusLastKnownStore {
  final Map<String, BusLiveFix> _byKey = <String, BusLiveFix>{};

  /// Remember every current fix and attach the last known one to a fix-less
  /// view. Views are returned in the same order.
  List<BusLiveView> merge(List<BusLiveView> views) {
    final out = <BusLiveView>[];
    for (final v in views) {
      final key = v.sessionKey;
      final f = v.fix;
      if (f != null) {
        _byKey[key] = f;
        out.add(v.copyWith(lastKnownFix: f));
      } else {
        out.add(v.copyWith(lastKnownFix: _byKey[key]));
      }
    }
    return out;
  }

  /// The remembered fix for a key, if any.
  BusLiveFix? fixFor(String key) => _byKey[key];

  void clear() => _byKey.clear();
}
