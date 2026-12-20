// LANE B — web/no-native stub. The system call UI only exists on Android
// (Telecom self-managed ConnectionService); the browser keeps Option A
// (`?voiceCall=<noticeId>` deep link + the EdumID call screen). Honest
// `unsupported` capability, never a fake success.
import 'native_calls_model.dart';
import 'push_model.dart';

const bool kNativeCallUiEnabled = false;

class NativeCalls {
  NativeCalls._();

  static const NativeCallCapability _cap = NativeCallCapability();

  static NativeCallCapability get capability => _cap;

  static Future<NativeCallCapability> start() async => _cap;

  static Future<bool> showIncomingCall(PushCallTarget t) async => false;

  static Future<void> endCall({String reason = 'end'}) async {}

  static void onEvent(void Function(NativeCallEvent) handler) {}

  static void clearListeners() {}
}
