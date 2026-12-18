import 'dart:html' as html;

/// Real external launch for the web build: `https://wa.me/<phone>` opens the
/// WhatsApp app/chat and `tel:<phone>` starts a call on a phone browser.
/// Returns false when the browser refuses (popup blocked), so the caller can
/// surface an honest failure instead of a fake "sent".
Future<bool> openExternal(String url) async {
  if (url.isEmpty) return false;
  try {
    if (url.startsWith('tel:') || url.startsWith('mailto:')) {
      // A scheme intent must be a top-level navigation, not a new tab.
      html.window.location.href = url;
      return true;
    }
    final w = html.window.open(url, '_blank');
    return w != null;
  } catch (_) {
    return false;
  }
}
