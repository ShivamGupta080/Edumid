// Web device probe (dart.library.js_interop only). Non-web builds get the stub.
//
// The browser exposes two cheap capability hints:
//   navigator.hardwareConcurrency -> logical CPU count (Chrome/Safari/Edge)
//   navigator.deviceMemory       -> approximate RAM in GB, capped at 8, undefined on Safari
// Both are optional, so every read is guarded and a missing value stays null.
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

class WebPerf {
  const WebPerf({this.cores = 0, this.ramGb});
  final int cores;
  final double? ramGb;
}

WebPerf readWebPerf() {
  int cores = 0;
  double? ram;
  try {
    final nav = globalContext['navigator'];
    // Receiver must be the navigator itself (callMethod, not getProperty+call):
    // a detached call throws "Illegal invocation" in Chrome.
    final navObj = nav as JSObject;
    final c = navObj.callMethod<JSAny?>('hardwareConcurrency'.toJS);
    if (c != null && c.isA<JSNumber>()) cores = (c as JSNumber).toDartInt;
    final m = navObj.getProperty<JSAny?>('deviceMemory'.toJS);
    if (m != null && m.isA<JSNumber>()) ram = (m as JSNumber).toDartDouble;
  } catch (_) {}
  return WebPerf(cores: cores, ramGb: ram);
}
