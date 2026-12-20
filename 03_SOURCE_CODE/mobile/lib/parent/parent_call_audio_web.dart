// Web implementation of the incoming-call clip player — plays the notice's
// voice recording through an HTML5 `Audio` element fed by a `Blob` object URL.
//
// IMPORTANT (web bug 2026-12-20, same class of bug as principal/voice_web.dart):
// browser host methods must be called through `JSObject.callMethod(...)`, never
// by pulling the method out with `getProperty(...)` and then `callAsFunction()`
// — a detached call loses the `this` receiver and Chrome throws
//   TypeError: Illegal invocation
// DOM *constructors* (`Blob`, `Audio`) need `callAsConstructor`, not
// `callAsFunction` ("Please use the 'new' operator").
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:typed_data';

JSObject? _audio;
JSObject? _urlApi;
String? _objectUrl;

/// Play [bytes] (the notice's voice clip) in the browser.
///
/// Returns `true` once `audio.play()` resolved, `false` when the browser API is
/// missing or autoplay/playback was refused — the caller then shows the honest
/// "Playback not available" state instead of pretending it is playing.
Future<bool> startCallAudio(Uint8List bytes, String mime) async {
  stopCallAudio();
  try {
    // new Blob([bytes], {type: mime})
    final blobCtor = globalContext.getProperty('Blob'.toJS);
    if (blobCtor is! JSFunction) return false;
    final opts = JSObject();
    opts.setProperty('type'.toJS, mime.toJS);
    final blob = blobCtor.callAsConstructor(<JSAny>[bytes.toJS].toJS, opts)
        as JSObject;
    // URL.createObjectURL(blob)
    final urlApi = globalContext.getProperty('URL'.toJS);
    if (urlApi == null || urlApi.isUndefinedOrNull || urlApi.isNull) {
      return false;
    }
    final urlObj = urlApi as JSObject;
    final url = (urlObj.callMethod('createObjectURL'.toJS, blob) as JSString)
        .toDart;
    // new Audio(objectUrl) → play() (promise; rejects on autoplay refusal)
    final audioCtor = globalContext.getProperty('Audio'.toJS);
    if (audioCtor is! JSFunction) return false;
    final audio = audioCtor.callAsConstructor(url.toJS) as JSObject;
    _audio = audio;
    _urlApi = urlObj;
    _objectUrl = url;
    await (audio.callMethod('play'.toJS) as JSPromise<JSAny>).toDart;
    return true;
  } catch (_) {
    stopCallAudio();
    return false;
  }
}

/// Stop playback (Decline / End call) and release the Blob URL.
void stopCallAudio() {
  final audio = _audio;
  final urlApi = _urlApi;
  final url = _objectUrl;
  _audio = null;
  _urlApi = null;
  _objectUrl = null;
  try {
    audio?.callMethod('pause'.toJS);
  } catch (_) {
    // Pausing a never-started element is not an error worth surfacing.
  }
  if (urlApi != null && url != null) {
    try {
      urlApi.callMethod('revokeObjectURL'.toJS, url.toJS);
    } catch (_) {
      // Revoking is best-effort cleanup.
    }
  }
}
