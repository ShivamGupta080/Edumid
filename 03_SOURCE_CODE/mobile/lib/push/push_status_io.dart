// Android lane for the Parent app's "Call alerts" toggle. Imported when
// `dart.library.io` is available; the web build keeps parent_push_web.dart
// (browser PushManager) and the VM/test build keeps parent_push_stub.dart.
//
// Same four names as the two siblings so the call sites stay identical.
import '../api.dart';
import 'android_push.dart';
import 'push_alerts.dart';

/// The service-worker scope the web build registers (documented here too so
/// the toggle's helper text has one source).
const String kPushSwScope = '/push/';

/// Android status: `enabled` once Firebase is configured, `unsupported` when
/// this build has no google-services.json, `blocked` when the OS notification
/// permission was denied (see push/android_push.dart).
PushAlertsStatus webPushStatus({String school = ''}) =>
    androidPushStatus(school: school);

/// The manual, user-gesture path: requests POST_NOTIFICATIONS (Android 13+)
/// and registers the FCM token (`POST /push/device`).
Future<PushAlertsStatus> enableWebPushAlerts(Api api,
        {String school = ''}) =>
    enableCallAlertsAndroid(api, school: school);

/// Android deep links are handled by FCM + the local-notification launch
/// details (see notificationLaunchCallId in push/android_push.dart), not by a
/// URL query param.
///
/// LANE B (2026-12-20): a native system-call Accept while the app was killed
/// leaves the notice id in shared_preferences; [initCallPush] reads it before
/// the widget tree exists and hands it here, so the parent shell rings the REAL
/// notice on that cold start.
String? pendingVoiceCallNoticeId() => coldStartPushCallId();

/// No service worker on Android.
void listenForSwVoiceCalls() {}
