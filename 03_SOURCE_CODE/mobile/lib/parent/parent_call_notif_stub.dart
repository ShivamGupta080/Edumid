/// Cancels the lock-screen call notification when the in-app ring screen
/// finishes (45 s timeout / missed call / Decline) — the notification's own
/// ringtone must not keep playing after the screen is gone.
///
/// Web: there is no lock-screen notification to cancel (the service worker
/// posts it), so this is an honest no-op.
Future<bool> cancelCallNotification() async => false;
