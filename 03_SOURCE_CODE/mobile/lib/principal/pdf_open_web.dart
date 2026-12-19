import 'dart:html' as html;

/// Opens REAL, already-downloaded PDF bytes (the authenticated
/// `GET /school/proof-reading/:projectId/pdf` response) in a new tab on the web
/// build. Same family as `open_link_web.dart`: the caller hands us bytes, we
/// only hand them to the browser — nothing is faked.
///
/// A plain `window.open(url)` cannot be used for this route because the PDF
/// endpoint needs the Bearer token; the blob URL carries the authorised bytes.
/// Returns false when the browser refuses (popup blocked), so the caller shows
/// an honest failure instead of a fake "downloaded".
Future<bool> openPdfBytes(List<int> bytes, String filename) async {
  if (bytes.isEmpty) return false;
  try {
    final blob = html.Blob(<Object>[bytes], 'application/pdf');
    final url = html.Url.createObjectUrlFromBlob(blob);
    html.window.open(url, '_blank');
    return true;
  } catch (_) {
    return false;
  }
}
