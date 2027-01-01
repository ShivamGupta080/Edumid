import 'dart:js_interop';

@JS('edumidCameraAvailable')
external bool _edumidCameraAvailable();

@JS('edumidCapturePhoto')
external JSPromise<JSAny?> _edumidCapturePhoto(JSAny opts);

Future<bool> webCameraAvailable() async => _edumidCameraAvailable();

Future<String?> captureWebPhoto(
    {int maxWidth = 1080, int quality = 80, String facing = 'environment'}) async {
  final opts = <String, Object?>{
    'maxWidth': maxWidth,
    'quality': quality,
    'facing': facing,
  }.jsify()!;
  final res = await _edumidCapturePhoto(opts).toDart;
  if (res == null) return null;
  return (res as JSString).toDart;
}
