// Shared push-notification model (no plugin imports — safe for unit tests and
// for both the web and Android implementations).
//
// The backend lane sends this payload (owner-approved 2026-12-20):
//   { type: 'voice_call', noticeId, school, title, body }
// Web Push wraps it in the SW `push` event data; FCM carries it in
// RemoteMessage.data (all values are strings).

/// Where the app should ring the incoming-call screen.
class PushCallTarget {
  const PushCallTarget({required this.noticeId, this.school = '', this.title = ''});

  final String noticeId;
  final String school;
  final String title;

  bool get isValid => noticeId.isNotEmpty;

  @override
  String toString() => 'PushCallTarget($noticeId, $school)';
}

/// Parse a push payload map into a [PushCallTarget].
///
/// Returns null when the payload is not a voice-call notice or carries no
/// notice id — the caller then ignores it (never rings a fabricated call).
/// Accepts both camelCase and snake_case keys so the backend can use either.
PushCallTarget? parsePushCallPayload(Map<dynamic, dynamic>? data) {
  if (data == null || data.isEmpty) return null;
  String str(String key) {
    final v = data[key];
    return v == null ? '' : '$v'.trim();
  }

  final type = str('type').toLowerCase();
  final noticeId = str('noticeId').isNotEmpty ? str('noticeId') : str('notice_id');
  if (type != 'voice_call') return null;
  if (noticeId.isEmpty) return null;
  return PushCallTarget(
    noticeId: noticeId,
    school: str('school'),
    title: str('title'),
  );
}

/// The URL query parameter the web app reads on start / SW click:
/// `/?voiceCall=<noticeId>`. Returns null when absent or blank.
String? voiceCallParamFromQuery(String? query) {
  if (query == null || query.isEmpty) return null;
  for (final part in query.split('&')) {
    final i = part.indexOf('=');
    if (i <= 0) continue;
    final k = part.substring(0, i);
    if (k != 'voiceCall') continue;
    final v = Uri.decodeQueryComponent(part.substring(i + 1)).trim();
    return v.isEmpty ? null : v;
  }
  return null;
}
