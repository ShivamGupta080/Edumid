// LANE B (Option B, owner ruling 2026-12-20) — PURE decision logic for the
// Android self-managed call UI. No plugin/platform imports: this file is unit
// testable on the VM and shared by the io + web implementations.
//
// Owner ruling: Option C = A (polished Flutter full-screen call screen, shipped)
// FIRST, then this B layer ON TOP, with A as the fallback. So every function
// here answers ONE question honestly: "can this device show the PHONE'S OWN
// call screen?" — anything that is not a hard YES means A (the full-screen
// intent notification already wired in push/android_push.dart) runs instead.
//
// Native contract (android/app/src/main/kotlin/com/edumid/edumid_app/
// EdumidCalls.kt — the map keys below are the literal ones it returns):
//   MethodChannel  edumid/native_calls
//     capability → {isAndroid, sdkInt, serviceDeclared, permissionGranted,
//                   phoneAccountRegistered}
//     register / showIncomingCall / endCall
//   EventChannel   edumid/native_calls/events → {action, noticeId}
import 'push_model.dart';

/// System minimum for a self-managed PhoneAccount
/// (`PhoneAccount.CAPABILITY_SELF_MANAGED`, added in Android 8.0 / API 26).
const int kMinSelfManagedSdk = 26;

/// The URI scheme the native side registers on the PhoneAccount and uses as the
/// call address: `edumid://call/<noticeId>`.
const String kNativeCallScheme = 'edumid';
const String kNativeCallAddressPrefix = '$kNativeCallScheme://call/';

const String kNativeCallAccept = 'accept';
const String kNativeCallDecline = 'decline';
const String kNativeCallFailed = 'failed';

/// What the native layer reports about this device (never assumed).
class NativeCallCapability {
  const NativeCallCapability({
    this.isAndroid = false,
    this.sdkInt = 0,
    this.serviceDeclared = false,
    this.permissionGranted = false,
    this.phoneAccountRegistered = false,
  });

  final bool isAndroid;
  final int sdkInt;
  final bool serviceDeclared;
  final bool permissionGranted;
  final bool phoneAccountRegistered;

  factory NativeCallCapability.fromMap(Map<dynamic, dynamic>? m) {
    if (m == null || m.isEmpty) return const NativeCallCapability();
    bool b(String k) => m[k] == true;
    final sdk = m['sdkInt'];
    return NativeCallCapability(
      isAndroid: b('isAndroid'),
      sdkInt: sdk is int ? sdk : int.tryParse('$sdk') ?? 0,
      serviceDeclared: b('serviceDeclared'),
      permissionGranted: b('permissionGranted'),
      phoneAccountRegistered: b('phoneAccountRegistered'),
    );
  }

  @override
  String toString() => 'NativeCallCapability(android=$isAndroid, sdk=$sdkInt, '
      'service=$serviceDeclared, permission=$permissionGranted, '
      'account=$phoneAccountRegistered)';
}

/// The honest answer: use the system call UI, or fall back to A?
class NativeCallDecision {
  const NativeCallDecision(this.useSystemUi, this.reason);

  final bool useSystemUi;

  /// Shown/logged verbatim — never a silent downgrade.
  final String reason;

  @override
  String toString() => 'NativeCallDecision($useSystemUi, $reason)';
}

/// Decides system-UI vs Option A for one device.
///
/// [enabled] is the feature flag (`kNativeCallUiEnabled`); turning it off keeps
/// the shipped A behaviour on every device.
NativeCallDecision decideNativeCallUi(
  NativeCallCapability c, {
  bool enabled = true,
}) {
  if (!enabled) {
    return const NativeCallDecision(
        false, 'Lane B disabled by feature flag — using the EdumID call screen');
  }
  if (!c.isAndroid) {
    return const NativeCallDecision(
        false, 'Not Android — using the EdumID call screen');
  }
  if (c.sdkInt < kMinSelfManagedSdk) {
    return NativeCallDecision(false,
        'Android ${c.sdkInt} is older than API $kMinSelfManagedSdk (no '
        'self-managed PhoneAccount) — using the EdumID call screen');
  }
  if (!c.permissionGranted) {
    return const NativeCallDecision(false,
        'MANAGE_OWN_CALLS is not granted — using the EdumID call screen');
  }
  if (!c.serviceDeclared) {
    return const NativeCallDecision(false,
        'EdumidCallService is missing from the merged manifest — using the '
        'EdumID call screen');
  }
  if (!c.phoneAccountRegistered) {
    return const NativeCallDecision(false,
        'The EdumID PhoneAccount is not registered — using the EdumID call '
        'screen');
  }
  return const NativeCallDecision(
      true, 'Self-managed Telecom call (system incoming-call screen)');
}

/// `<school> · EdumID` — what the system dialer shows as the caller, so the
/// call never looks like a fake dialer (EdumID branding stays visible).
String nativeCallerDisplayName(PushCallTarget t) {
  final school = t.school.trim();
  return school.isEmpty ? 'EdumID · incoming call' : '$school · EdumID';
}

/// The arguments of `showIncomingCall` on the native channel.
Map<String, Object?> nativeIncomingCallArgs(PushCallTarget t) => {
      'noticeId': t.noticeId,
      'address': '$kNativeCallAddressPrefix${t.noticeId}',
      'displayName': nativeCallerDisplayName(t),
      'school': t.school,
      'title': t.title,
    };

/// `edumid://call/<noticeId>` → `<noticeId>`; null for anything else.
String? noticeIdFromNativeAddress(String? address) {
  if (address == null) return null;
  final a = address.trim();
  if (!a.startsWith(kNativeCallAddressPrefix)) return null;
  final id = a.substring(kNativeCallAddressPrefix.length).trim();
  return id.isEmpty ? null : id;
}

/// One event relayed by the native ConnectionService.
class NativeCallEvent {
  const NativeCallEvent(this.action, this.noticeId);

  final String action;
  final String noticeId;

  bool get isAccept => action == kNativeCallAccept;
  bool get isDecline => action == kNativeCallDecline;
  bool get isFailed => action == kNativeCallFailed;

  @override
  String toString() => 'NativeCallEvent($action, $noticeId)';
}

/// Parses an EventChannel payload. Returns null for anything unknown so a
/// malformed event can never ring or drop a real call.
NativeCallEvent? parseNativeCallEvent(Object? raw) {
  if (raw is! Map) return null;
  final action = '${raw['action'] ?? ''}'.trim().toLowerCase();
  final noticeId = '${raw['noticeId'] ?? ''}'.trim();
  switch (action) {
    case kNativeCallAccept:
    case kNativeCallDecline:
      return noticeId.isEmpty ? null : NativeCallEvent(action, noticeId);
    case kNativeCallFailed:
      // The platform refused the call — the notice id may be empty here.
      return NativeCallEvent(action, noticeId);
    default:
      return null;
  }
}

/// ONE entry point for a native Telecom event — the same code A's notification
/// actions use (see push/android_push.dart). Returns the action that ran.
String? routeNativeCallEvent(
  NativeCallEvent e, {
  required void Function(String noticeId) onAccept,
  required void Function(String noticeId) onDecline,
  void Function(String noticeId)? onFailed,
}) {
  if (e.isAccept) {
    onAccept(e.noticeId);
    return kNativeCallAccept;
  }
  if (e.isDecline) {
    onDecline(e.noticeId);
    return kNativeCallDecline;
  }
  if (e.isFailed) {
    onFailed?.call(e.noticeId);
    return kNativeCallFailed;
  }
  return null;
}
