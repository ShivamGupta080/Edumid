// Web implementation of voice helpers — uses the browser fetch API and
// SpeechSynthesis. Only imported when dart.library.js_interop is available.
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:typed_data';

/// True when text-to-speech is available (web).
bool get ttsSupported => true;

/// Fetch the bytes of a `blob:` URL via the browser fetch API. XHR (and
/// therefore package:http) cannot open `blob:` URLs, so we call the native
/// `window.fetch` through dart:js_interop.
Future<Uint8List> fetchBlobBytes(String blobUrl) async {
  final fetchFn = globalContext.getProperty('fetch'.toJS) as JSFunction;
  final resp = await (fetchFn.callAsFunction(blobUrl.toJS) as JSPromise<JSAny>)
      .toDart;
  final blob = await (((resp as JSObject).getProperty('blob'.toJS) as JSFunction)
          .callAsFunction() as JSPromise<JSAny>)
      .toDart;
  final buf = await (((blob as JSObject).getProperty('arrayBuffer'.toJS)
              as JSFunction)
          .callAsFunction() as JSPromise<JSAny>)
      .toDart;
  return (buf as JSArrayBuffer).toDart.asUint8List();
}

/// Speak [text] aloud via the browser's SpeechSynthesis API.
void speakTts(String text) {
  final synth = globalContext.getProperty('speechSynthesis'.toJS);
  final utterCtor =
      globalContext.getProperty('SpeechSynthesisUtterance'.toJS) as JSFunction;
  final utter = utterCtor.callAsFunction();
  (utter as JSObject).setProperty('text'.toJS, text.toJS);
  ((synth as JSObject).getProperty('speak'.toJS) as JSFunction)
      .callAsFunction(utter);
}
