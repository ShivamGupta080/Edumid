/// Non-web fallback for the external-link opener. There is no browser to hand
/// an intent to, so this returns false and the caller shows the honest note.
Future<bool> openExternal(String url) async => false;
