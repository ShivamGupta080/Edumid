// Android platform lane for automatic push registration (P13 "PUSH").
//
// Reuses the existing shared Android implementation (push/android_push.dart):
//   * initCallPush()      → Firebase init (optional), the `edumid_calls`
//                           channel, the background/foreground FCM handlers;
//   * registerFcmToken()  → the manual-gesture path (kept for the toggle);
//   * androidPushStatus() → the honest status the settings tile shows.
//
// The AUTOMATIC path lives here: request POST_NOTIFICATIONS (Android 13+) once
// at login (owner-approved — no hidden tap), read the FCM token and hand it to
// [PushAuto], which POSTs /push/device. A rotated token is re-registered for
// the same session.
import 'dart:io';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import 'android_push.dart';
import 'push_auto.dart';

bool _refreshWired = false;

/// Firebase + channel + FCM listeners, then wire [PushAuto] to this device.
Future<void> initPushPlatform() async {
  await initCallPush();
  PushAuto.androidTokenSource = _deviceToken;
  PushAuto.status = androidPushStatus;
  PushAuto.enable = enableCallAlertsAndroid;
}

/// Request the OS notification permission (POST_NOTIFICATIONS on Android 13+,
/// prompted ONCE here at login) and return this device's FCM token.
///
/// Returns null — silently — when the build has no Firebase project or the
/// device has no token yet; [PushAuto] turns that into a `skipped` outcome.
Future<PushDeviceRegistration?> _deviceToken() async {
  try {
    // A denied permission does NOT stop the token: the device still receives
    // the data-push, the OS simply will not show the banner. Never blocks.
    await FirebaseMessaging.instance.requestPermission();
  } catch (e) {
    debugPrint('[EdumID PUSH] notification permission request failed: $e');
  }
  String? token;
  try {
    token = await FirebaseMessaging.instance.getToken();
  } catch (e) {
    debugPrint('[EdumID PUSH] getToken failed: $e');
    return null;
  }
  if (token == null || token.isEmpty) return null;
  _wireTokenRefresh();
  return PushDeviceRegistration(
    token: token,
    deviceLabel: _deviceLabel(PushAuto.lastSchool),
  );
}

/// A rotated FCM token is re-registered for the session that asked for push.
void _wireTokenRefresh() {
  if (_refreshWired) return;
  _refreshWired = true;
  try {
    FirebaseMessaging.instance.onTokenRefresh.listen((t) async {
      final api = PushAuto.lastApi;
      if (api == null || t.isEmpty) return;
      try {
        await api.pushRegisterDevice(
          token: t,
          kind: 'android',
          deviceLabel: _deviceLabel(PushAuto.lastSchool),
        );
        debugPrint('[EdumID PUSH] rotated FCM token re-registered');
      } catch (e) {
        debugPrint('[EdumID PUSH] token refresh register failed: $e');
      }
    });
  } catch (e) {
    debugPrint('[EdumID PUSH] token refresh listener failed: $e');
  }
}

String _deviceLabel(String school) {
  var model = Platform.operatingSystemVersion;
  if (model.length > 48) model = model.substring(0, 48);
  return school.isEmpty ? 'android · $model' : 'android · $school · $model';
}
