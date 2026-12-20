// Non-web stub for "Call alerts (notifications)". Imported when
// dart.library.js_interop is NOT available (VM / native / tests).
//
// Native (Android) call alerts live in push/android_push.dart (FCM + a
// full-screen-intent notification). On a plain VM/test build there is no
// browser PushManager and no Firebase project, so the toggle reports honestly
// `unsupported` instead of pretending to have subscribed.
import '../api.dart';
import '../push/push_alerts.dart';

/// The service-worker scope the web build registers (documented here too so the
/// toggle's helper text has one source).
const String kPushSwScope = '/push/';

/// No browser PushManager off web → honest unsupported state.
PushAlertsStatus webPushStatus({String school = ''}) => const PushAlertsStatus(
      state: PushAlertsState.unsupported,
      detail: 'Call alerts are delivered by the mobile app (Android) or the '
          'web browser. This build has neither.',
    );

/// Never subscribes off web — returns the honest unsupported state.
Future<PushAlertsStatus> enableWebPushAlerts(Api api,
        {String school = ''}) async =>
    webPushStatus(school: school);

/// Nothing to read off web.
String? pendingVoiceCallNoticeId() => null;

/// No service worker off web.
void listenForSwVoiceCalls() {}
