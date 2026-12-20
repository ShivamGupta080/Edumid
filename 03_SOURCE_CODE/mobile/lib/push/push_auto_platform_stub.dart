// Non-Android / non-web platform lane (VM, widget tests, desktop without a
// push lane): nothing to initialize, nothing to register.

/// No platform push lane in this build.
Future<void> initPushPlatform() async {}
