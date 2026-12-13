import 'dart:io';

/// Mobile/desktop implementation — writes to a temp file (dart:io).
Future<String> downloadBytes(List<int> bytes, String name, String mime) async {
  final f = File('${Directory.systemTemp.path}${Platform.pathSeparator}$name');
  await f.writeAsBytes(bytes, flush: true);
  return f.path;
}
