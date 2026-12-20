// Non-web stub for the incoming-call audio player. Imported when
// dart.library.js_interop is NOT available (VM / native / tests): the native
// app has no audio-player package wired yet, so playback reports honestly
// `false` and the call screen shows "Playback not available on this device"
// plus a clip download — never a fake "playing" state.
import 'dart:typed_data';

/// Returns false on platforms without an HTML5 AudioElement.
Future<bool> startCallAudio(Uint8List bytes, String mime) async => false;

/// No-op off web (there is nothing to stop).
void stopCallAudio() {}
