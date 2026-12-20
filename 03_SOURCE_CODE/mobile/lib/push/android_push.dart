// Android native lane for P13 "PUSH": FCM data-push → a lock-screen call
// notification (full-screen intent, ringtone, vibration, Accept/Decline).
//
// FIREBASE IS OPTIONAL BY DESIGN
//   android/app/build.gradle applies the google-services plugin ONLY when
//   android/app/google-services.json exists. Without it `Firebase.initializeApp()`
//   throws — caught here and reported honestly (status `unsupported` + log);
//   the APK still builds and every other feature works.
//
// PAYLOAD the backend must send (data-only FCM message, owner-approved shape):
//   { type: 'voice_call', noticeId, school, title, body }
//
// LOCK SCREEN: the background handler (@pragma('vm:entry-point')) renders a
// notification on the `edumid_calls` channel (IMPORTANCE_HIGH + a call
// ringtone + vibration) with `fullScreenIntent: true` and
// `category: AndroidNotificationCategory.call` — Android then shows the
// WhatsApp-style incoming-call screen over the lock screen.
//
// ACTION TAPS: Accept/Decline run in a BACKGROUND isolate. They can never
// navigate there, so Accept stores the notice id in SharedPreferences and the
// running app picks it up on resume (see main.dart / parent_app.dart); Decline
// just cancels the notification (the notice stays unread — honest, the read
// mark happens when the parent actually opens it).
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'dart:typed_data';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api.dart';
import 'native_calls.dart';
import 'native_calls_model.dart';
import 'push_alerts.dart';
import 'push_model.dart';

const String kCallChannelId = 'edumid_calls';
const String kCallChannelName = 'EdumID calls';
const String _kPendingCallKey = 'push.pendingCallId';
const String _kDeviceLabelKey = 'push.deviceLabel';

final FlutterLocalNotificationsPlugin _notifications =
    FlutterLocalNotificationsPlugin();

bool _firebaseReady = false;
bool _inited = false;

/// LANE B: the notice the native layer is ringing right now (null when Option A
/// is in charge). Used to show A's notification if the system refuses the call.
PushCallTarget? _nativeCallTarget;

/// The call id a cold start must ring (native Accept while the app was killed,
/// or a notification tap). Read once in [initCallPush], before the widget tree
/// exists, so `pendingVoiceCallNoticeId()` (push_status_io.dart) can hand it to
/// the shell synchronously.
String? _coldStartCallId;

/// The call id read at start-up, or null when the app started normally.
String? coldStartPushCallId() => _coldStartCallId;

/// The current Android call-alert state (honest: `unsupported` until Firebase
/// is configured, `blocked` when the OS notification permission is denied).
PushAlertsStatus androidPushStatus({String school = ''}) {
  if (!_firebaseReady) {
    return const PushAlertsStatus(
      state: PushAlertsState.unsupported,
      detail: 'This build has no Firebase project (google-services.json is '
          'missing), so the lock-screen call alert cannot be delivered. '
          'Everything else in the app works.',
    );
  }
  return PushAlertsStatus(
    state: PushAlertsState.enabled,
    detail: 'Call alerts use FCM + the edumid_calls notification channel.',
    school: school,
  );
}

/// Init Firebase (optional), the notification channel, the background/foreground
/// FCM handlers and the notification tap/action listeners.
///
/// Safe to call more than once; returns `false` (never throws) when Firebase is
/// not configured — the caller keeps running with call alerts OFF.
Future<bool> initCallPush() async {
  if (_inited) return _firebaseReady;
  _inited = true;
  if (kIsWeb) return false; // web uses parent_push_web.dart (VAPID)
  try {
    await Firebase.initializeApp();
    _firebaseReady = true;
  } catch (e) {
    _firebaseReady = false;
    debugPrint('[EdumID PUSH] Firebase not configured — call alerts OFF: $e');
  }
  // The local-notifications channel + handlers do NOT need Firebase; they make
  // the in-app "test call" and the tap routing work regardless.
  try {
    await _initNotifications();
  } catch (e) {
    debugPrint('[EdumID PUSH] local notifications init failed: $e');
  }
  // LANE B (owner ruling 2026-12-20): register the self-managed PhoneAccount and
  // listen for the PHONE'S OWN call screen (Accept / Decline / refused). Any
  // failure is logged honestly and leaves Option A (below) in charge.
  try {
    final cap = await NativeCalls.start();
    NativeCalls.onEvent(_onNativeCallEvent);
    debugPrint('[EdumID PUSH] native call UI: $cap');
  } catch (e) {
    debugPrint('[EdumID PUSH] native call UI unavailable: $e');
  }
  // Cold start from a call: a native Accept while the app was killed wrote the
  // notice id into shared_preferences, and a notification tap carries its
  // payload. Read ONCE here (before the widget tree exists) so
  // pendingVoiceCallNoticeId() can hand it to the shell synchronously.
  try {
    final pending = await consumePendingPushCall();
    final launch = await notificationLaunchCallId();
    _coldStartCallId =
        (pending != null && pending.isNotEmpty) ? pending : launch;
    if (_coldStartCallId != null) {
      debugPrint('[EdumID PUSH] cold-start call → $_coldStartCallId');
    }
  } catch (e) {
    debugPrint('[EdumID PUSH] cold-start call read failed: $e');
  }
  if (!_firebaseReady) return false;
  try {
    FirebaseMessaging.onBackgroundMessage(onBackgroundFcm);
    // Foreground: the app is open → ring the in-app call screen, no system
    // notification (avoids a double ring).
    FirebaseMessaging.onMessage.listen((m) {
      final t = parsePushCallPayload(m.data);
      if (t != null) PushAlerts.emitVoiceCall(t);
    });
    // Tap on a notification while the app is in the background → resume.
    FirebaseMessaging.onMessageOpenedApp.listen((m) {
      final t = parsePushCallPayload(m.data);
      if (t != null) PushAlerts.emitVoiceCall(t);
    });
    // NO permission prompt here — POST_NOTIFICATIONS is requested on the user
    // gesture ("Enable call alerts" tap → enableCallAlertsAndroid), never at
    // app start (the browser/OS rule is the same on both platforms).
  } catch (e) {
    debugPrint('[EdumID PUSH] FCM listener setup failed: $e');
  }
  return _firebaseReady;
}

/// Requests the OS notification permission (Android 13+) and registers this
/// device's FCM token with the backend. Called from the "Call alerts" toggle —
/// the ONLY place the OS prompt appears.
Future<PushAlertsStatus> enableCallAlertsAndroid(Api api,
    {String school = ''}) async {
  if (kIsWeb) return androidPushStatus(school: school);
  if (!_firebaseReady) return androidPushStatus(school: school);
  try {
    final impl = _notifications.resolvePlatformSpecificImplementation<
        AndroidFlutterLocalNotificationsPlugin>();
    final granted = await impl?.requestNotificationsPermission();
    if (granted == false) {
      return const PushAlertsStatus(
        state: PushAlertsState.blocked,
        detail: 'Notifications are blocked for EdumID in the phone settings '
            '(Settings → Apps → EdumID → Notifications).',
      );
    }
  } catch (e) {
    debugPrint('[EdumID PUSH] notification permission request failed: $e');
  }
  return registerFcmToken(api, school: school);
}

Future<void> _initNotifications() async {
  const android = AndroidInitializationSettings('@mipmap/ic_launcher');
  const init = InitializationSettings(android: android);
  await _notifications.initialize(
    init,
    onDidReceiveNotificationResponse: _onNotificationResponse,
    onDidReceiveBackgroundNotificationResponse: onNotificationActionBackground,
  );
  final impl = _notifications.resolvePlatformSpecificImplementation<
      AndroidFlutterLocalNotificationsPlugin>();
  await impl?.createNotificationChannel(AndroidNotificationChannel(
    kCallChannelId,
    kCallChannelName,
    description: 'Incoming voice-call notices from your school',
    importance: Importance.max,
    playSound: true,
    // The DEVICE's own ringtone (no bundled audio asset needed) — a real
    // audible call ring, not a silent notification.
    sound: const UriAndroidNotificationSound(
        'content://settings/system/ringtone'),
    enableVibration: true,
    vibrationPattern: Int64List.fromList(const [0, 400, 200, 400]),
    // WhatsApp-style: the call screen takes over the lock screen. Android 14+
    // grants USE_FULL_SCREEN_INTENT to calling/communication apps at install.
    showBadge: true,
    enableLights: true,
  ));
}

// ── Notification payload plumbing ───────────────────────────────────────────

/// The local notification id — one live call notification at a time.
const int kCallNotificationId = 73013;

/// The payload string the notification carries (JSON, parsed in the background
/// isolate so both Accept and Decline know the notice).
String encodeCallPayload(PushCallTarget t) => jsonEncode({
      'type': 'voice_call',
      'noticeId': t.noticeId,
      'school': t.school,
      'title': t.title,
    });

PushCallTarget? _decodeCallPayload(String? payload) {
  if (payload == null || payload.isEmpty) return null;
  try {
    final j = jsonDecode(payload);
    if (j is Map) return parsePushCallPayload(j);
  } catch (_) {
    // A non-JSON payload is ignored, never rings.
  }
  return null;
}

/// Shows the call alert for [t]. Called from the FCM background handler (its
/// own isolate) AND from the foreground service path.
///
/// LANE B first: on Android 8+ with the self-managed PhoneAccount registered,
/// Telecom shows the PHONE'S OWN incoming-call screen (lock screen included).
/// Every other device — web, iOS, Android < 26, permission/account missing, or
/// the system refusing the call — falls through to A's full-screen-intent
/// notification below. ONE entry point, honest fallback, never a fake success.
Future<void> showCallNotification(PushCallTarget t) async {
  if (await NativeCalls.showIncomingCall(t)) {
    _nativeCallTarget = t;
    return;
  }
  _nativeCallTarget = null;
  await _showCallNotificationOnly(t);
}

Future<void> _showCallNotificationOnly(PushCallTarget t) async {
  final payload = encodeCallPayload(t);
  final android = AndroidNotificationDetails(
    kCallChannelId,
    kCallChannelName,
    channelDescription: 'Incoming voice-call notices from your school',
    importance: Importance.max,
    priority: Priority.max,
    category: AndroidNotificationCategory.call,
    fullScreenIntent: true,
    ongoing: true,
    autoCancel: false,
    playSound: true,
    sound: const UriAndroidNotificationSound(
        'content://settings/system/ringtone'),
    enableVibration: true,
    vibrationPattern: Int64List.fromList(const [0, 400, 200, 400]),
    actions: <AndroidNotificationAction>[
      AndroidNotificationAction('accept', 'Accept',
          showsUserInterface: true, cancelNotification: false),
      AndroidNotificationAction('decline', 'Decline',
          showsUserInterface: false, cancelNotification: true),
    ],
  );
  await _notifications.show(
    kCallNotificationId,
    t.title.isEmpty ? 'Incoming call' : t.title,
    t.school.isEmpty
        ? 'EdumID school notice — tap Accept to hear it'
        : '${t.school} — tap Accept to hear the notice',
    NotificationDetails(android: android),
    payload: payload,
  );
}

/// Cancels the lock-screen call notification (ring timeout / missed call /
/// Decline). Returns false when nothing could be cancelled (web, no plugin).
///
/// Owner bug 1 (2026-12-20): the notification's own ringtone kept playing after
/// the in-app ring screen closed — the two are cancelled together now.
Future<bool> cancelCallNotification() async {
  if (kIsWeb) return false;
  // LANE B: the system call screen (and its own ringing) closes with it.
  await NativeCalls.endCall(reason: 'cancel-notification');
  try {
    await _notifications.cancel(kCallNotificationId);
    return true;
  } catch (e) {
    debugPrint('[EdumID PUSH] cancel call notification failed: $e');
    return false;
  }
}

// ── LANE B: the phone's own call screen ─────────────────────────────────────

/// ONE entry point for native Telecom events (EdumidCallService → EventChannel
/// `edumid/native_calls/events`). It calls exactly the handlers A's notification
/// actions call, so the UI, the read-marking and the outcome bookkeeping stay in
/// one place (parent_app.dart → _ringNotice / _endCall).
///
///   accept  → ring the REAL notice in the app (and clear the cold-start id so a
///             relaunch does not ring it twice)
///   decline → cancel the alert; the notice stays unread (honest — the read mark
///             happens when the parent actually opens it)
///   failed  → the platform refused the system call: show A's notification now
void _onNativeCallEvent(NativeCallEvent e) {
  routeNativeCallEvent(
    e,
    onAccept: (id) {
      if (id.isEmpty) return;
      PushAlerts.emitVoiceCall(PushCallTarget(noticeId: id));
      unawaited(_clearPendingPushCall());
    },
    onDecline: (id) {
      unawaited(cancelCallNotification());
    },
    onFailed: (id) {
      final t = _nativeCallTarget;
      _nativeCallTarget = null;
      if (t == null) return;
      debugPrint('[EdumID PUSH] system call refused → Option A notification');
      unawaited(_showCallNotificationOnly(t));
    },
  );
}

/// Clears the notice id the native Accept wrote (a killed app reads it on the
/// next launch — see coldStartPushCallId).
Future<void> _clearPendingPushCall() async {
  try {
    final p = await SharedPreferences.getInstance();
    await p.remove(_kPendingCallKey);
  } catch (_) {
    // Nothing to clear / storage unavailable — the id just rings once more.
  }
}

/// In the FOREGROUND the tap arrives on the platform channel; in the background
/// isolate the same logic runs (SharedPreferences is available there).
Future<void> _onNotificationResponse(NotificationResponse r) async {
  final t = _decodeCallPayload(r.payload);
  if (t == null) return;
  if (r.actionId == 'decline') {
    await _notifications.cancel(kCallNotificationId);
    return;
  }
  // Accept or a plain tap → the running app rings the call screen.
  PushAlerts.emitVoiceCall(t);
}

/// @pragma('vm:entry-point') — flutter_local_notifications dispatches Accept /
/// Decline here when the app is not in the foreground (background isolate).
@pragma('vm:entry-point')
Future<void> onNotificationActionBackground(NotificationResponse r) async {
  final t = _decodeCallPayload(r.payload);
  if (t == null) return;
  final p = await SharedPreferences.getInstance();
  if (r.actionId == 'decline') {
    await p.remove(_kPendingCallKey);
    return;
  }
  // Accept: hand the notice to the main isolate (parent_app.dart polls this on
  // resume) — a background isolate cannot navigate.
  await p.setString(_kPendingCallKey, t.noticeId);
}

/// @pragma('vm:entry-point') — FCM data-push while the app is terminated or in
/// the background. Renders the full-screen call notification.
@pragma('vm:entry-point')
Future<void> onBackgroundFcm(RemoteMessage message) async {
  try {
    await Firebase.initializeApp();
  } catch (_) {
    // No Firebase config in the background isolate — nothing can arrive.
  }
  final t = parsePushCallPayload(message.data);
  if (t == null) return;
  // flutter_local_notifications must be initialized in THIS isolate before
  // show() works; initialize() is isolate-local, so call it here.
  try {
    await _notifications.initialize(
      const InitializationSettings(
          android: AndroidInitializationSettings('@mipmap/ic_launcher')),
      onDidReceiveNotificationResponse: _onNotificationResponse,
      onDidReceiveBackgroundNotificationResponse: onNotificationActionBackground,
    );
  } catch (_) {
    // Already initialized in this isolate.
  }
  await showCallNotification(t);
}

// ── Token registration ─────────────────────────────────────────────────────

/// Registers this device's FCM token with the backend (`POST /push/device`)
/// and re-registers on `onTokenRefresh`. Returns the honest status.
Future<PushAlertsStatus> registerFcmToken(Api api, {String school = ''}) async {
  if (!_firebaseReady) return androidPushStatus(school: school);
  try {
    final token = await FirebaseMessaging.instance.getToken();
    if (token == null || token.isEmpty) {
      return const PushAlertsStatus(
        state: PushAlertsState.error,
        detail: 'FCM returned no registration token — try again after the '
            'device has a network connection.',
      );
    }
    final label = await _deviceLabel(school);
    await api.pushRegisterDevice(token: token, kind: 'android', deviceLabel: label);
    // Refresh: a rotated token is re-registered for the same session.
    FirebaseMessaging.instance.onTokenRefresh.listen((t) async {
      try {
        await api.pushRegisterDevice(token: t, kind: 'android', deviceLabel: label);
      } catch (e) {
        debugPrint('[EdumID PUSH] token refresh register failed: $e');
      }
    });
    return PushAlertsStatus(
      state: PushAlertsState.enabled,
      detail: 'FCM token registered for this device.',
      school: school,
    );
  } catch (e) {
    return PushAlertsStatus(
      state: PushAlertsState.error,
      detail: 'POST /push/device failed: $e',
    );
  }
}

Future<String> _deviceLabel(String school) async {
  String model = Platform.operatingSystemVersion;
  if (model.length > 48) model = model.substring(0, 48);
  return school.isEmpty ? 'android · $model' : 'android · $school · $model';
}

/// Reads the notice an Accept action stored while the app was backgrounded /
/// killed. Returns null when there is nothing pending.
Future<String?> consumePendingPushCall() async {
  if (kIsWeb) return null;
  try {
    final p = await SharedPreferences.getInstance();
    final id = p.getString(_kPendingCallKey);
    if (id != null) await p.remove(_kPendingCallKey);
    return (id == null || id.isEmpty) ? null : id;
  } catch (_) {
    return null;
  }
}

/// On a cold start launched from the call notification: the tap payload.
Future<String?> notificationLaunchCallId() async {
  if (kIsWeb) return null;
  try {
    final details = await _notifications.getNotificationAppLaunchDetails();
    if (details == null || !details.didNotificationLaunchApp) return null;
    final t = _decodeCallPayload(details.notificationResponse?.payload);
    return t?.noticeId;
  } catch (_) {
    return null;
  }
}
