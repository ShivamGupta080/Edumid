// Web implementation of voice helpers — uses the browser fetch API and
// SpeechSynthesis. Only imported when dart.library.js_interop is available.
//
// IMPORTANT (web bug 2026-12-20): browser host methods must be called through
// `JSObject.callMethod(...)`, never by pulling the method out with
// `getProperty(...)` and then `callAsFunction()`. A detached call loses the
// `this` receiver, so the browser throws
//   TypeError: Failed to execute 'blob' on 'Response': Illegal invocation
//   TypeError: Illegal invocation (Blob.arrayBuffer / speechSynthesis.speak)
// `callMethod` keeps the receiver, which is the whole point.
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:typed_data';

/// True when this build *has* the browser API surface; the real availability
/// check is the bool returned by [speakTts].
bool get ttsSupported => true;

/// Fetch the bytes of a `blob:` URL via the browser fetch API. XHR (and
/// therefore package:http) cannot open `blob:` URLs, so we call the native
/// `window.fetch` through dart:js_interop.
Future<Uint8List> fetchBlobBytes(String blobUrl) async {
  // window.fetch(...) — called ON the global object so `this` is window.
  final resp =
      await (globalContext.callMethod('fetch'.toJS, blobUrl.toJS) as JSPromise<
              JSAny>)
          .toDart;
  // Response.blob() / Blob.arrayBuffer() are prototype methods: they must be
  // invoked with the receiver, hence callMethod on the object itself.
  final blob =
      await ((resp as JSObject).callMethod('blob'.toJS) as JSPromise<JSAny>)
          .toDart;
  final buf =
      await ((blob as JSObject).callMethod('arrayBuffer'.toJS) as JSPromise<
              JSAny>)
          .toDart;
  return (buf as JSArrayBuffer).toDart.asUint8List();
}

/// Speak [text] aloud via the browser's SpeechSynthesis API.
///
/// Returns `true` when the browser actually accepted the utterance, `false`
/// when `speechSynthesis` / `SpeechSynthesisUtterance` is missing (headless
/// browsers, locked-down profiles). Never throws — the caller shows an honest
/// message instead of a silent failure.
bool speakTts(String text) {
  final synth = globalContext.getProperty('speechSynthesis'.toJS);
  final ctor = globalContext.getProperty('SpeechSynthesisUtterance'.toJS);
  if (synth == null ||
      synth.isUndefinedOrNull ||
      synth.isNull ||
      ctor == null ||
      ctor.isUndefinedOrNull ||
      ctor.isNull ||
      ctor is! JSFunction) {
    return false;
  }
  try {
    // `SpeechSynthesisUtterance` is a DOM *constructor*: it must be invoked
    // with `new`, so `callAsConstructor` — not `callAsFunction` (which throws
    // "Please use the 'new' operator").
    final utter = ctor.callAsConstructor(text.toJS);
    (synth as JSObject).callMethod('speak'.toJS, utter);
    return true;
  } catch (_) {
    return false;
  }
}
