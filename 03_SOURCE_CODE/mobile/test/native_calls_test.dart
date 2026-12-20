// LANE B (Option B) — unit tests for the Android self-managed call UI.
//
// The native Kotlin half (ConnectionService / PhoneAccount / TelecomManager)
// cannot run on the VM — it is verified on a real phone (see the report). What
// IS testable here:
//   * the system-UI vs Option-A decision (every Android version / permission /
//     account state) — the fallback logic the owner cares about;
//   * the native contract (caller name, address, event parsing) so the Kotlin
//     and Dart halves cannot drift;
//   * ONE entry point: a native accept/decline routes into the same handlers the
//     notification actions use;
//   * the shipped manifest + Kotlin files actually declare what we claim.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/push/native_calls_model.dart';
import 'package:edumid_app/push/push_model.dart';

NativeCallCapability _cap({
  bool isAndroid = true,
  int sdkInt = 34,
  bool serviceDeclared = true,
  bool permissionGranted = true,
  bool phoneAccountRegistered = true,
}) =>
    NativeCallCapability(
      isAndroid: isAndroid,
      sdkInt: sdkInt,
      serviceDeclared: serviceDeclared,
      permissionGranted: permissionGranted,
      phoneAccountRegistered: phoneAccountRegistered,
    );

void main() {
  group('decideNativeCallUi — system call UI vs Option A', () {
    test('Android 14 with the account registered → system UI', () {
      final d = decideNativeCallUi(_cap());
      expect(d.useSystemUi, isTrue);
      expect(d.reason, contains('Telecom'));
    });

    test('Android 8.0 (API 26) is the first supported version', () {
      expect(decideNativeCallUi(_cap(sdkInt: 26)).useSystemUi, isTrue);
      final old = decideNativeCallUi(_cap(sdkInt: 25));
      expect(old.useSystemUi, isFalse);
      expect(old.reason, contains('API 26'));
    });

    test('Android 9 (API 28) still supported', () {
      expect(decideNativeCallUi(_cap(sdkInt: 28)).useSystemUi, isTrue);
    });

    test('web / iOS never use the system call UI', () {
      final d = decideNativeCallUi(_cap(isAndroid: false));
      expect(d.useSystemUi, isFalse);
      expect(d.reason, contains('Not Android'));
    });

    test('missing MANAGE_OWN_CALLS → fallback', () {
      final d = decideNativeCallUi(_cap(permissionGranted: false));
      expect(d.useSystemUi, isFalse);
      expect(d.reason, contains('MANAGE_OWN_CALLS'));
    });

    test('unregistered PhoneAccount → fallback', () {
      final d = decideNativeCallUi(_cap(phoneAccountRegistered: false));
      expect(d.useSystemUi, isFalse);
      expect(d.reason, contains('PhoneAccount'));
    });

    test('service missing from the merged manifest → fallback', () {
      final d = decideNativeCallUi(_cap(serviceDeclared: false));
      expect(d.useSystemUi, isFalse);
      expect(d.reason, contains('manifest'));
    });

    test('feature flag off keeps Option A on every device', () {
      final d = decideNativeCallUi(_cap(), enabled: false);
      expect(d.useSystemUi, isFalse);
      expect(d.reason, contains('feature flag'));
    });

    test('capability map from the native channel is parsed, not assumed', () {
      final c = NativeCallCapability.fromMap({
        'isAndroid': true,
        'sdkInt': 33,
        'serviceDeclared': true,
        'permissionGranted': true,
        'phoneAccountRegistered': false,
      });
      expect(c.sdkInt, 33);
      expect(c.phoneAccountRegistered, isFalse);
      // A missing/empty map is honest: nothing is supported.
      final empty = NativeCallCapability.fromMap(null);
      expect(empty.isAndroid, isFalse);
      expect(decideNativeCallUi(empty).useSystemUi, isFalse);
    });
  });

  group('native call contract', () {
    const target = PushCallTarget(
      noticeId: 'ntc_42',
      school: 'DEMO Public School',
      title: 'Fee reminder',
    );

    test('caller name is the school + EdumID (never a fake dialer)', () {
      expect(nativeCallerDisplayName(target), 'DEMO Public School · EdumID');
      expect(nativeCallerDisplayName(const PushCallTarget(noticeId: 'x')),
          'EdumID · incoming call');
    });

    test('incoming-call args carry the notice id and the edumid:// address', () {
      final a = nativeIncomingCallArgs(target);
      expect(a['noticeId'], 'ntc_42');
      expect(a['address'], 'edumid://call/ntc_42');
      expect(a['displayName'], 'DEMO Public School · EdumID');
      expect(a['school'], 'DEMO Public School');
    });

    test('noticeIdFromNativeAddress round-trips and rejects junk', () {
      expect(noticeIdFromNativeAddress('edumid://call/ntc_42'), 'ntc_42');
      expect(noticeIdFromNativeAddress('edumid://call/'), isNull);
      expect(noticeIdFromNativeAddress('tel:+919876543210'), isNull);
      expect(noticeIdFromNativeAddress(null), isNull);
    });
  });

  group('event parsing + ONE entry point', () {
    test('accept and decline need a notice id', () {
      expect(parseNativeCallEvent({'action': 'accept', 'noticeId': 'n1'})!.noticeId,
          'n1');
      expect(parseNativeCallEvent({'action': 'decline', 'noticeId': 'n1'})!.isDecline,
          isTrue);
      expect(parseNativeCallEvent({'action': 'accept', 'noticeId': ''}), isNull);
    });

    test('failed may arrive without an id; garbage is ignored', () {
      final f = parseNativeCallEvent({'action': 'failed', 'noticeId': ''});
      expect(f, isNotNull);
      expect(f!.isFailed, isTrue);
      expect(parseNativeCallEvent({'action': 'ring', 'noticeId': 'n1'}), isNull);
      expect(parseNativeCallEvent('nonsense'), isNull);
      expect(parseNativeCallEvent(null), isNull);
    });

    test('routes into the same handlers A uses (accept/decline/failed)', () {
      final calls = <String>[];
      String? run(Map<String, String> raw) {
        final e = parseNativeCallEvent(raw);
        if (e == null) return null;
        return routeNativeCallEvent(
          e,
          onAccept: (id) => calls.add('accept:$id'),
          onDecline: (id) => calls.add('decline:$id'),
          onFailed: (id) => calls.add('failed:$id'),
        );
      }

      expect(run({'action': 'accept', 'noticeId': 'n9'}), kNativeCallAccept);
      expect(run({'action': 'decline', 'noticeId': 'n9'}), kNativeCallDecline);
      expect(run({'action': 'failed', 'noticeId': ''}), kNativeCallFailed);
      expect(calls, ['accept:n9', 'decline:n9', 'failed:']);
    });
  });

  group('shipped native layer', () {
    String read(String rel) => File(rel).readAsStringSync();

    test('manifest declares MANAGE_OWN_CALLS + the ConnectionService', () {
      final m = read('android/app/src/main/AndroidManifest.xml');
      expect(m, contains('android.permission.MANAGE_OWN_CALLS'));
      expect(m, contains('.EdumidCallService'));
      expect(m, contains('android.permission.BIND_TELECOM_CONNECTION_SERVICE'));
      expect(m, contains('android.telecom.ConnectionService'));
      // Option A stays declared — it is the fallback.
      expect(m, contains('android.permission.USE_FULL_SCREEN_INTENT'));
    });

    test('Kotlin service sets the self-managed properties', () {
      final k = read(
          'android/app/src/main/kotlin/com/edumid/edumid_app/EdumidCallService.kt');
      expect(k, contains('PROPERTY_SELF_MANAGED'));
      expect(k, contains('setAudioModeIsVoip(true)'));
      expect(k, contains('setRinging()'));
      expect(k, contains('setCallerDisplayName'));
      expect(k, contains('onAnswer'));
      expect(k, contains('onReject'));
    });

    test('PhoneAccount is self-managed + registered from the bridge', () {
      final b =
          read('android/app/src/main/kotlin/com/edumid/edumid_app/EdumidCalls.kt');
      expect(b, contains('CAPABILITY_SELF_MANAGED'));
      expect(b, contains('registerPhoneAccount'));
      expect(b, contains('addNewIncomingCall'));
      expect(b, contains('MANAGE_OWN_CALLS'));
    });
  });
}
