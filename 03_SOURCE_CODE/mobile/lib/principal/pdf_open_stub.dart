/// Native fallback for the proof-reading PDF opener. There is no browser tab to
/// hand a blob to, so this reports failure and the screen says so honestly
/// (it still shows the real byte count that the authenticated GET returned).
Future<bool> openPdfBytes(List<int> bytes, String filename) async => false;
