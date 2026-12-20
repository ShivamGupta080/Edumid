// Teacher push lane (P13 "PUSH") — the teacher app's surface over the shared
// automatic registration.
//
// WHY: the teacher app had NO push code at all (grep proved zero hits), so a
// teacher device never registered a token and a school-wide voice-call notice
// could never reach a teacher. Now:
//   * `teacher_app.dart` mixes in `AutoPushRegistration`, so the device
//     registers automatically after login and on every resume;
//   * the Notifications screen renders [callAlertsTile] (honest state + the
//     manual enable path);
//   * the lock-screen alert itself is the SHARED Android implementation
//     (push/android_push.dart: `edumid_calls` channel + full-screen intent) —
//     identical to the parent app, never a second copy.
import 'package:flutter/widgets.dart';

import '../api.dart';
import '../push/call_alerts_tile.dart';
import '../push/push_alerts.dart';
import '../push/push_auto.dart';

class TeacherPush {
  TeacherPush._();

  /// Register this device now (idempotent; also runs automatically).
  static Future<PushAutoOutcome> register(Api api) => PushAuto.register(api);

  /// The honest call-alert state for this device.
  static PushAlertsStatus status({String school = ''}) =>
      PushAuto.status(school: school);

  /// The manual, user-gesture enable path.
  static Future<PushAlertsStatus> enable(Api api, {String school = ''}) =>
      PushAuto.enable(api, school: school);

  /// The settings row shown on the teacher Notifications screen.
  static Widget callAlertsTile(Api api) => CallAlertsTile(api: api);
}
