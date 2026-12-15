// Non-web stub for voice helpers. Imported when dart.library.js_interop is
// NOT available (VM/native/tests). The web implementation lives in voice_web.dart.
import 'dart:typed_data';

/// False on platforms without browser SpeechSynthesis.
bool get ttsSupported => false;

/// Not available off web — callers guard with kIsWeb / ttsSupported.
Future<Uint8List> fetchBlobBytes(String blobUrl) async =>
    throw UnsupportedError('fetchBlobBytes is web-only');

/// Not available off web — callers guard with kIsWeb / ttsSupported.
void speakTts(String text) => throw UnsupportedError('speakTts is web-only');
