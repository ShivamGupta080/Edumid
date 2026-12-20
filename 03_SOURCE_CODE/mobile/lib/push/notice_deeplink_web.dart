import 'dart:js_interop';
import 'dart:js_interop_unsafe';

/// The notice id from `?noticeId=<id>` in the browser URL, if any.
///
/// Uses `globalContext.location.search` directly (never a bare function pulled
/// off `window`, which throws "Illegal invocation" in Chrome).
String? pendingNoticeId() {
  try {
    final loc = globalContext.getProperty('location'.toJS) as JSObject;
    final q = loc.getProperty('search'.toJS);
    final qs = q.isUndefinedOrNull ? '' : (q as JSString).toDart;
    return _noticeIdFromQuery(qs.startsWith('?') ? qs.substring(1) : qs);
  } catch (_) {
    return null;
  }
}

String? _noticeIdFromQuery(String query) {
  for (final part in query.split('&')) {
    final eq = part.indexOf('=');
    if (eq <= 0) continue;
    if (part.substring(0, eq) != 'noticeId') continue;
    final raw = part.substring(eq + 1).trim();
    if (raw.isEmpty) return null;
    try {
      return Uri.decodeComponent(raw);
    } catch (_) {
      return raw;
    }
  }
  return null;
}
