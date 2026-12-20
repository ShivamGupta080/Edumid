// AUTOMATIC (no hidden tap) push registration for every EdumID role app.
//
// WHY THIS FILE EXISTS — proven root cause of "owner ne full-school notice
// bheja, kisi ke app par kuch nahi aaya":
//   * the backend fan-out (backend/src/modules/push/push.service.ts) sends to
//     every row of `push_subscriptions`;
//   * that table had ZERO rows, because a device token was only registered on
//     a MANUAL "Enable call alerts" tap (push/android_push.dart:106 — "never at
//     app start / login"), and the teacher + student apps had no push code at
//     all;
//   * so the fan-out had nothing to send to.
//
// This file registers the device automatically: after login (each role app's
// shell mounts), on every app resume, and after a session restore. Rules the
// owner approved:
//   * fire-and-forget — a failed registration NEVER blocks login and NEVER
//     shows an error dialog; it logs only (debugPrint) and reports an honest
//     outcome for the settings tile.
//   * Android: request POST_NOTIFICATIONS (Android 13+), take the FCM token,
//     POST /push/device {kind:'android', token, deviceLabel}.
//   * Web: only when the page is a secure context (https / localhost) AND the
//     browser already granted notification permission — a permission prompt
//     needs a user gesture, so a LAN `http://192.168.x.x` page silently skips
//     and the settings tile says honestly that push needs HTTPS/localhost.
//   * idempotent — the backend updates the same row for the same token /
//     endpoint, so re-registering on resume is safe.
//
// The platform lanes are wired by `initPushPlatform()` (conditional import):
//   push_auto_platform_io.dart  → FCM (push/android_push.dart)
//   push_auto_platform_web.dart → Web Push (parent/parent_push_web.dart)
//   push_auto_platform_stub.dart → nothing (VM / tests)
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../api.dart';
import 'push_alerts.dart';
import 'push_auto_platform_stub.dart'
    if (dart.library.io) 'push_auto_platform_io.dart'
    if (dart.library.js_interop) 'push_auto_platform_web.dart' as platform;

/// The device token that will be registered with `POST /push/device`.
class PushDeviceRegistration {
  const PushDeviceRegistration({
    required this.token,
    this.kind = 'android',
    this.deviceLabel = '',
  });

  final String token;
  final String kind;
  final String deviceLabel;

  @override
  String toString() => 'PushDeviceRegistration($kind, ${token.length} chars)';
}

/// Honest result of one automatic registration attempt.
enum PushAutoState {
  /// The backend accepted the token / subscription.
  registered,

  /// Nothing to register here (no Firebase project, no secure context, no
  /// browser permission yet, plain VM). Silent by design.
  skipped,

  /// The attempt threw (network / non-2xx). Logged, never shown as a dialog.
  failed,
}

class PushAutoOutcome {
  const PushAutoOutcome(this.state, [this.detail = '']);

  final PushAutoState state;
  final String detail;

  bool get isRegistered => state == PushAutoState.registered;

  @override
  String toString() => 'PushAutoOutcome(${state.name}: $detail)';
}

typedef PushDeviceTokenSource = Future<PushDeviceRegistration?> Function();
typedef PushWebSubscriptionSource = Future<Map<String, dynamic>?> Function(
    Api api);
typedef PushWebLabelSource = String Function();

/// One place every role app (parent / teacher / student) calls to register
/// this device for lock-screen voice-call notices.
class PushAuto {
  PushAuto._();

  /// Wired by the Android lane — returns null when this build has no Firebase
  /// project (google-services.json missing) or no network.
  static PushDeviceTokenSource? androidTokenSource;

  /// Wired by the web lane — returns the browser's PushSubscription JSON, or
  /// null when the page cannot subscribe (insecure context / no permission).
  static PushWebSubscriptionSource? webSubscriptionSource;

  /// Device label for the web subscription row.
  static PushWebLabelSource? webDeviceLabel;

  /// Honest platform status reader (no prompt) and the user-gesture enabler,
  /// wired by [initPushPlatform]. The VM/test default reports `unsupported`.
  static PushAlertsStatus Function({String school}) status = _unsupportedStatus;
  static Future<PushAlertsStatus> Function(Api api, {String school}) enable =
      _unsupportedEnable;

  /// The session the last registration ran for (used by the FCM token-refresh
  /// listener, which fires outside any widget).
  static Api? lastApi;
  static String lastSchool = '';

  static PushAutoOutcome? _last;
  static PushAutoOutcome? get last => _last;

  static Future<PushAutoOutcome>? _inFlight;

  /// Register this device. NEVER throws. Concurrent callers (shell initState +
  /// app resume in the same second) share one in-flight request.
  static Future<PushAutoOutcome> register(Api api, {String school = ''}) {
    lastApi = api;
    lastSchool = school;
    final running = _inFlight;
    if (running != null) return running;
    final f = _register(api, school);
    _inFlight = f;
    return f.whenComplete(() => _inFlight = null);
  }

  static Future<PushAutoOutcome> _register(Api api, String school) async {
    try {
      final web = webSubscriptionSource;
      if (web != null) {
        final sub = await web(api);
        if (sub == null) {
          return _finish(const PushAutoOutcome(
            PushAutoState.skipped,
            'No browser push here — needs HTTPS/localhost and a granted '
            'notification permission.',
          ));
        }
        final label = webDeviceLabel?.call() ?? 'web';
        await api.pushSubscribe(sub, deviceLabel: label);
        return _finish(PushAutoOutcome(
            PushAutoState.registered, 'POST /push/subscribe · $label'));
      }
      final android = androidTokenSource;
      if (android != null) {
        final reg = await android();
        if (reg == null) {
          return _finish(const PushAutoOutcome(
              PushAutoState.skipped, 'No FCM token on this device.'));
        }
        await api.pushRegisterDevice(
            token: reg.token, kind: reg.kind, deviceLabel: reg.deviceLabel);
        return _finish(PushAutoOutcome(PushAutoState.registered,
            'POST /push/device · ${reg.deviceLabel}'));
      }
      return _finish(const PushAutoOutcome(
          PushAutoState.skipped, 'This build has no push lane.'));
    } catch (e) {
      // Log only — a push failure must never block a login.
      debugPrint('[EdumID PUSH] auto registration failed (non-blocking): $e');
      return _finish(PushAutoOutcome(PushAutoState.failed, '$e'));
    }
  }

  static PushAutoOutcome _finish(PushAutoOutcome o) {
    _last = o;
    debugPrint('[EdumID PUSH] $o');
    return o;
  }

  static PushAlertsStatus _unsupportedStatus({String school = ''}) =>
      const PushAlertsStatus(
        state: PushAlertsState.unsupported,
        detail: 'Call alerts are delivered by the Android app (FCM) or a '
            'browser on HTTPS/localhost. This build has neither.',
      );

  static Future<PushAlertsStatus> _unsupportedEnable(Api api,
          {String school = ''}) async =>
      _unsupportedStatus(school: school);

  /// Test/QA hook — forget every platform lane and the last outcome.
  @visibleForTesting
  static void resetForTest() {
    androidTokenSource = null;
    webSubscriptionSource = null;
    webDeviceLabel = null;
    status = _unsupportedStatus;
    enable = _unsupportedEnable;
    lastApi = null;
    lastSchool = '';
    _last = null;
    _inFlight = null;
  }
}

/// Initializes the platform push lane (Firebase/FCM on Android, the /push/
/// service-worker check on web) and wires [PushAuto]. Safe to call once at
/// startup on every platform — never throws.
Future<void> initPushPlatform() => platform.initPushPlatform();

/// Mix into a role app's [State] to register this device automatically after
/// login (first frame) and again on every app resume.
///
/// The app's own `initState` must call `super.initState()`; the first
/// registration is deferred to the first frame so subclass `late final` fields
/// (e.g. the parent's live controller) are initialized.
mixin AutoPushRegistration<T extends StatefulWidget> on State<T> {
  /// The API of the signed-in session.
  Api get pushApi;

  /// School code used in the device label (optional).
  String get pushSchool => '';

  AppLifecycleListener? _pushLifecycle;

  @override
  void initState() {
    super.initState();
    // AppLifecycleListener (Flutter 3.13+) — no WidgetsBindingObserver
    // boilerplate, and it cannot clash with a screen's own observer.
    _pushLifecycle = AppLifecycleListener(onResume: _autoRegisterPush);
    WidgetsBinding.instance.addPostFrameCallback((_) => _autoRegisterPush());
  }

  void _autoRegisterPush() {
    if (!mounted) return;
    // Fire-and-forget: nothing in the UI waits on this.
    unawaited(PushAuto.register(pushApi, school: pushSchool)
        .then(onPushRegistered));
  }

  /// Hook — the app may mirror the honest outcome in its own UI (the parent
  /// app syncs its "Call alerts" banner/toggle from here).
  void onPushRegistered(PushAutoOutcome outcome) {}

  @override
  void dispose() {
    _pushLifecycle?.dispose();
    super.dispose();
  }
}
