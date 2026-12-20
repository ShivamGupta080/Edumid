// Push deep link for the NOTIFICATION CENTER: `?noticeId=<id>`.
//
// When a push notification is tapped, the browser opens the app with
// `?noticeId=<id>`; the shell starts on the notification center and the center
// opens that exact notification full-screen.
//
// Non-web builds return null: the Android FCM lane delivers voice-call alerts
// through `push/android_push.dart` (full-screen intent), which does not use a
// URL. An id that the backend never returns is dropped honestly by the center —
// nothing is fabricated.
export 'notice_deeplink_stub.dart'
    if (dart.library.js_interop) 'notice_deeplink_web.dart';
