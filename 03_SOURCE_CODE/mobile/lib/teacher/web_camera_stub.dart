/// Non-web stub — the browser camera is web-only.
Future<bool> webCameraAvailable() async => false;

Future<String?> captureWebPhoto(
        {int maxWidth = 1080, int quality = 80, String facing = 'environment'}) async =>
    null;
