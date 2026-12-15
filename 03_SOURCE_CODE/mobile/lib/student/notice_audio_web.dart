// Web implementation — plays audio bytes via an HTML5 AudioElement fed by a
// Blob URL. Never touches dart:io (which throws on the web build).
import 'dart:html' as html;
import 'dart:typed_data';

/// Play [bytes] (a voice recording) in the browser. Returns true once playback
/// has started. The Blob URL is created from the bytes and revoked on end.
Future<bool> playAudioBytes(Uint8List bytes, String mime) async {
  final blob = html.Blob([bytes], mime);
  final url = html.Url.createObjectUrlFromBlob(blob);
  final audio = html.AudioElement(url);
  audio.controls = true;
  audio.autoplay = true;
  audio.onEnded.listen((_) => html.Url.revokeObjectUrl(url));
  await audio.play();
  return true;
}
