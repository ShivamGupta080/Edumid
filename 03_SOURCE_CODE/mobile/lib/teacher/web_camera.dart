/// Live browser-camera capture for the web build.
///
/// The web build is served over HTTPS (secure context) so `getUserMedia` is
/// available; on native platforms this is a no-op and the caller keeps using
/// image_picker.
import 'web_camera_stub.dart'
    if (dart.library.js_interop) 'web_camera_web.dart' as impl;

/// True when the browser exposes getUserMedia (https:// or localhost).
Future<bool> webCameraAvailable() => impl.webCameraAvailable();

/// Opens a live camera preview and returns a data:image/jpeg;base64 string,
/// or null when the user cancelled. Throws if the camera cannot be opened.
Future<String?> captureWebPhoto(
        {int maxWidth = 1080, int quality = 80, String facing = 'environment'}) =>
    impl.captureWebPhoto(
        maxWidth: maxWidth, quality: quality, facing: facing);
