// Shared "Call alerts (notifications)" state model for the P13 PUSH lane.
// No plugin / dart:js_interop imports so the toggle widget and its tests run
// on the VM too. The web implementation lives in parent_push_web.dart; the
// Android one in push/android_push.dart (FCM + full-screen intent).
import 'push_model.dart';

enum PushAlertsState {
  /// Web: the browser has no service worker / PushManager (insecure context,
  /// e.g. plain HTTP on a LAN IP). Honest, never faked.
  unsupported,

  /// Not enabled yet — the parent must tap "Enable call alerts" (permission is
  /// requested on that user gesture, never auto-prompted).
  off,

  /// The user tapped Enable and the browser prompt is pending / the backend
  /// subscribe call is in flight.
  pending,

  /// Blocked in the browser (or OS) settings — the app cannot re-prompt.
  blocked,

  /// Subscribed on this device: the backend holds this subscription/token.
  enabled,

  /// Subscription attempted but the server lane answered non-2xx / no VAPID key
  /// (honest backend gap, e.g. `/push/public-key` 404 until the backend ships).
  error,
}

class PushAlertsStatus {
  const PushAlertsStatus({
    required this.state,
    this.detail = '',
    this.school = '',
  });

  const PushAlertsStatus.off([this.detail = ''])
      : state = PushAlertsState.off,
        school = '';

  final PushAlertsState state;

  /// The honest reason / server message, shown under the toggle verbatim.
  final String detail;

  /// School code the push was registered for (lets the app ignore a stale
  /// subscription after a different school signs in on the same browser).
  final String school;

  bool get isEnabled => state == PushAlertsState.enabled;

  /// The subtitle the toggle shows — exactly the three honest states the task
  /// asked for, plus the two failure states.
  String get label => switch (state) {
        PushAlertsState.enabled => 'Enabled on this device',
        PushAlertsState.blocked => 'Blocked in browser settings',
        PushAlertsState.pending => 'Enabling…',
        PushAlertsState.unsupported => 'Not supported in this browser',
        PushAlertsState.error => 'Not enabled · tap to allow',
        PushAlertsState.off => 'Not enabled · tap to allow',
      };
}

/// Implemented per platform: web (parent_push_web.dart) and Android
/// (push/android_push.dart). The stub file returns `unsupported`.
class PushAlerts {
  PushAlerts._();

  /// Registers a handler for an incoming voice-call push while the app is
  /// ALREADY running (web: SW `postMessage`; Android: FCM onMessage). The
  /// handler receives the notice id and should ring the call screen.
  static final List<void Function(PushCallTarget)> _handlers = [];

  static void onVoiceCall(void Function(PushCallTarget) handler) {
    _handlers.add(handler);
  }

  /// Drops every listener (a screen registering on every initState would
  /// otherwise accumulate duplicates).
  static void clearHandlers() => _handlers.clear();

  static void emitVoiceCall(PushCallTarget t) {
    for (final h in List.of(_handlers)) {
      try {
        h(t);
      } catch (_) {
        // A broken listener must never take down the app.
      }
    }
  }
}
