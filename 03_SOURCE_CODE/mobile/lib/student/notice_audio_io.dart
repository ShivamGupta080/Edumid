// Non-web stub — the native app has no audio-player package wired yet, so
// inline playback is unavailable off web. Receivers can still download the
// recording via the attachment's download action.
import 'dart:typed_data';

/// Returns false on platforms without an HTML5 AudioElement.
Future<bool> playAudioBytes(Uint8List bytes, String mime) async => false;
