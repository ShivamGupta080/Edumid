// Non-web fallback for perf_web.dart (a mobile/desktop build cannot import dart:js_interop).
class WebPerf {
  const WebPerf({this.cores = 0, this.ramGb});
  final int cores;
  final double? ramGb;
}

WebPerf readWebPerf() => const WebPerf();
