// Student push lane (P13 "PUSH") — the student app's surface over the shared
// automatic registration.
//
// WHY: the student app had NO push code at all (grep proved zero hits), so a
// student device never registered a token and a school-wide voice-call notice
// could never reach a student. Now:
//   * `student_app.dart` mixes in `AutoPushRegistration`, so the device
//     registers automatically after login and on every resume;
//   * the Notices screen renders [callAlertsTile] (honest state + the manual
//     enable path);
//   * the lock-screen alert is the SHARED Android implementation
//     (push/android_push.dart: `edumid_calls` channel + full-screen intent) —
//     the same code the parent/teacher apps use.
import 'package:flutter/widgets.dart';

import '../api.dart';
import '../push/call_alerts_tile.dart';
import '../push/push_alerts.dart';
import '../push/push_auto.dart';

class StudentPush {
  StudentPush._();

  /// Register this device now (idempotent; also runs automatically).
  static Future<PushAutoOutcome> register(Api api) => PushAuto.register(api);

  /// The honest call-alert state for this device.
  static PushAlertsStatus status({String school = ''}) =>
      PushAuto.status(school: school);

  /// The manual, user-gesture enable path.
  static Future<PushAlertsStatus> enable(Api api, {String school = ''}) =>
      PushAuto.enable(api, school: school);

  /// The settings row shown on the student Notices screen.
  static Widget callAlertsTile(Api api) => CallAlertsTile(api: api);
}
