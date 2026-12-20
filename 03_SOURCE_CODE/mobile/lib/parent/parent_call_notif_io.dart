/// Native bridge for cancelling the lock-screen call notification (see
/// `parent_call_notif_stub.dart`). The implementation lives in
/// `lib/push/android_push.dart` — the same plugin instance that posted the
/// notification on the `edumid_calls` channel.
export '../push/android_push.dart' show cancelCallNotification;
