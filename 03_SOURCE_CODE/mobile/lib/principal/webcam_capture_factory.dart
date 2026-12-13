/// Web vs native camera module.
///
/// On the web the live webcam (getUserMedia) is used so the Camera button
/// opens the laptop webcam / phone camera directly. On native targets the stub
/// returns null and the caller falls back to `image_picker`.
export 'webcam_capture_stub.dart' if (dart.library.html) 'webcam_capture.dart';
