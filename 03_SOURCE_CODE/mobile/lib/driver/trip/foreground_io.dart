/// Android foreground service for a LIVE driver trip (`flutter_foreground_task`).
///
/// Why this and not a bare `geolocator` stream: Android suspends an app's UI
/// isolate once it is backgrounded, so the UI stream stops and the bus goes
/// dark. `flutter_foreground_task` starts a real foreground service with
/// `foregroundServiceType="location"`, its OWN Flutter engine and this file's
/// top-level entry point [edumidDriverTaskCallback] — that engine keeps
/// polling GPS every 15 s and POSTing /transport/locations with the driver's
/// own token, independent of the UI.
///
/// The service mirrors every fix to the UI isolate (`sendDataToMain`), so the
/// live map and the speed readout come from ONE GPS stream (no double POSTing).
import 'dart:async';
import 'dart:convert';

import 'package:flutter_foreground_task/flutter_foreground_task.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import 'foreground_base.dart';
import 'trip_state.dart';

TripForeground createTripForeground() => DriverTripForeground();

// Data keys handed to the background isolate (survive an engine restart).
const _kToken = 'edumid.driver.token';
const _kBase = 'edumid.driver.baseUrl';
const _kTrip = 'edumid.driver.tripId';
const _kRoute = 'edumid.driver.route';
const _kQueue = 'edumid.driver.fixQueue';

/// The trip cadence (owner-configurable const).
const Duration kDriverFixInterval = Duration(seconds: 15);

/// Notification copy (owner request 2026-12-21).
const String kTripNotificationTitle = 'EdumID Driver · Trip chalu hai';

class DriverTripForeground implements TripForeground {
  final StreamController<TripEvent> _events = StreamController<TripEvent>.broadcast();
  bool _listening = false;

  @override
  bool get supported => true;

  @override
  Stream<TripEvent> get events => _events.stream;

  @override
  Future<bool> start({
    required String baseUrl,
    required String token,
    required String tripId,
    String? route,
  }) async {
    FlutterForegroundTask.init(
      androidNotificationOptions: AndroidNotificationOptions(
        channelId: 'edumid_driver_trip',
        channelName: 'EdumID Driver trip',
        channelDescription: 'Keeps the bus live on the map while a trip runs',
        channelImportance: NotificationChannelImportance.HIGH,
        priority: NotificationPriority.HIGH,
        visibility: NotificationVisibility.VISIBILITY_PUBLIC,
        enableVibration: false,
        playSound: false,
        showWhen: true,
      ),
      iosNotificationOptions: const IOSNotificationOptions(
        showNotification: true,
      ),
      foregroundTaskOptions: ForegroundTaskOptions(
        eventAction: ForegroundTaskEventAction.repeat(kDriverFixInterval.inMilliseconds),
        autoRunOnBoot: false,
        autoRunOnMyPackageReplaced: false,
        allowWakeLock: true,
        allowWifiLock: false,
      ),
    );

    await FlutterForegroundTask.saveData(key: _kToken, value: token);
    await FlutterForegroundTask.saveData(key: _kBase, value: baseUrl);
    await FlutterForegroundTask.saveData(key: _kTrip, value: tripId);
    await FlutterForegroundTask.saveData(key: _kRoute, value: route ?? '');

    if (!_listening) {
      FlutterForegroundTask.addTaskDataCallback(_onTaskData);
      _listening = true;
    }

    if (await FlutterForegroundTask.isRunningService) {
      await FlutterForegroundTask.restartService();
      return true;
    }

    final res = await FlutterForegroundTask.startService(
      serviceTypes: const [ForegroundServiceTypes.location],
      notificationTitle: kTripNotificationTitle,
      notificationText: route == null || route.isEmpty
          ? 'Live GPS on — location shared only while this trip runs'
          : 'Live GPS on · $route',
      notificationIcon: const NotificationIcon(
        metaDataName: 'com.google.firebase.messaging.default_notification_icon',
      ),
      notificationButtons: const [NotificationButton(id: 'stop', text: 'Stop trip')],
      callback: edumidDriverTaskCallback,
    );
    if (res is ServiceRequestFailure) {
      _events.add(TripEvent(TripEventKind.status, {
        'code': 'FOREGROUND_SERVICE_FAILED',
        'error': '${res.error}',
      }));
      return false;
    }
    return true;
  }

  @override
  Future<void> stop() async {
    try {
      if (await FlutterForegroundTask.isRunningService) {
        await FlutterForegroundTask.stopService();
      }
    } catch (_) {
      // Service already gone — nothing to stop.
    }
  }

  @override
  Future<void> dispose() async {
    if (_listening) {
      FlutterForegroundTask.removeTaskDataCallback(_onTaskData);
      _listening = false;
    }
    await _events.close();
  }

  void _onTaskData(Object data) {
    final ev = TripEvent.tryParse(data);
    if (ev != null && !_events.isClosed) _events.add(ev);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Background isolate: the top-level entry point + task handler
// ─────────────────────────────────────────────────────────────────────────────

@pragma('vm:entry-point')
void edumidDriverTaskCallback() {
  FlutterForegroundTask.setTaskHandler(_DriverTripHandler());
}

class _DriverTripHandler extends TaskHandler {
  FixPump? _pump;
  String _base = '';
  String _tripId = '';
  bool _busy = false;

  @override
  Future<void> onStart(DateTime timestamp, TaskStarter starter) async {
    _base = (await FlutterForegroundTask.getData<String>(key: _kBase)) ?? '';
    _tripId = (await FlutterForegroundTask.getData<String>(key: _kTrip)) ?? '';
    final token = (await FlutterForegroundTask.getData<String>(key: _kToken)) ?? '';
    _pump = FixPump(
      post: (fix) => _post(fix, token),
      queue: FixQueue.fromJson(await _loadQueue()),
      onQueueChanged: _persistQueue,
      onBlocked: (code) => _toMain({'kind': 'status', 'code': code}),
    );
    await _tick();
  }

  @override
  void onRepeatEvent(DateTime timestamp) {
    unawaited(_tick());
  }

  @override
  Future<void> onDestroy(DateTime timestamp, bool isTimeout) async {
    await _persistQueue();
  }

  @override
  void onNotificationButtonPressed(String id) {
    if (id == 'stop') unawaited(_stopFromNotification());
  }

  @override
  void onNotificationPressed() {
    FlutterForegroundTask.launchApp();
  }

  Future<void> _tick() async {
    if (_busy) return;
    final pump = _pump;
    if (pump == null) return;
    _busy = true;
    try {
      await pump.flush();
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      ).timeout(const Duration(seconds: 20));
      final fix = GpsFix(
        lat: pos.latitude,
        lng: pos.longitude,
        recordedAt: pos.timestamp,
        speed: pos.speed.isFinite ? pos.speed : null,
        heading: pos.heading.isFinite ? pos.heading : null,
        accuracy: pos.accuracy.isFinite ? pos.accuracy : null,
      );
      await pump.submit(fix);
      _toMain({
        'kind': 'fix',
        ...fix.toJson(),
        'sent': pump.sent,
        'queued': pump.queued,
        'skipped': pump.skipped,
        if (pump.lastError != null) 'error': pump.lastError,
        if (pump.blockedCode != null) 'blockedCode': pump.blockedCode,
      });
      await _persistQueue();
      final kmh = fix.speedKmh.toStringAsFixed(0);
      unawaited(FlutterForegroundTask.updateService(
        notificationTitle: kTripNotificationTitle,
        notificationText: '$kmh km/h · ${pump.sent} fixes sent · ${pump.queued} queued',
        notificationButtons: const [NotificationButton(id: 'stop', text: 'Stop trip')],
      ));
    } on TimeoutException {
      _toMain({'kind': 'status', 'code': 'GPS_TIMEOUT'});
    } catch (e) {
      _toMain({'kind': 'status', 'code': 'GPS_ERROR', 'error': '$e'});
    } finally {
      _busy = false;
    }
  }

  Future<void> _stopFromNotification() async {
    final pump = _pump;
    if (pump != null) await pump.flush();
    if (_tripId.isNotEmpty) {
      try {
        final token = (await FlutterForegroundTask.getData<String>(key: _kToken)) ?? '';
        await http
            .post(
              Uri.parse('$_base/transport/trips/$_tripId/end'),
              headers: {'content-type': 'application/json', 'authorization': 'Bearer $token'},
              body: jsonEncode({'reason': 'driver'}),
            )
            .timeout(const Duration(seconds: 20));
      } catch (_) {
        // The UI reports the failure honestly; the service still stops.
      }
    }
    _toMain({'kind': 'ended', 'code': 'notification_stop'});
    await FlutterForegroundTask.stopService();
  }

  Future<FixAck> _post(GpsFix fix, String token) async {
    if (_base.isEmpty || token.isEmpty) {
      return const FixAck.fail(error: 'not-configured');
    }
    try {
      final r = await http
          .post(
            Uri.parse('$_base/transport/locations'),
            headers: {'content-type': 'application/json', 'authorization': 'Bearer $token'},
            body: jsonEncode(fix.toBody()),
          )
          .timeout(const Duration(seconds: 20));
      if (r.statusCode >= 200 && r.statusCode < 300) return const FixAck.ok();
      String? code;
      try {
        final b = jsonDecode(r.body);
        if (b is Map) code = b['code'] as String?;
      } catch (_) {}
      return FixAck.fail(statusCode: r.statusCode, code: code);
    } catch (_) {
      return const FixAck.fail(error: 'network');
    }
  }

  void _toMain(Map<String, dynamic> data) {
    try {
      FlutterForegroundTask.sendDataToMain(data);
    } catch (_) {}
  }

  Future<Object?> _loadQueue() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final raw = sp.getString(_kQueue);
      if (raw == null || raw.isEmpty) return null;
      return jsonDecode(raw);
    } catch (_) {
      return null;
    }
  }

  Future<void> _persistQueue() async {
    final pump = _pump;
    if (pump == null) return;
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.setString(_kQueue, jsonEncode(pump.queue.toJson()));
    } catch (_) {
      // Prefs unavailable in this engine: the queue stays in memory (bounded).
    }
  }
}
