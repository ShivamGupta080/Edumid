import 'dart:html' as html;

/// Web implementation — triggers a browser download via a Blob + anchor.
/// Never touches dart:io (which throws `Unsupported operation: _Namespace`
/// on the web build).
Future<String> downloadBytes(List<int> bytes, String name, String mime) async {
  final blob = html.Blob([bytes], mime);
  final url = html.Url.createObjectUrlFromBlob(blob);
  html.AnchorElement(href: url)
    ..setAttribute('download', name)
    ..click();
  html.Url.revokeObjectUrl(url);
  return 'downloaded by the browser (${bytes.length} bytes)';
}
