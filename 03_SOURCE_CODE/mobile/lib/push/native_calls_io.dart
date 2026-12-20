// LANE B — Android/iOS platform bridge for the self-managed call UI.
// (Option B, owner ruling 2026-12-20: A ships first, B rides on top, A is the
// fallback. Every decision is logged honestly — never a silent downgrade.)
//
// MethodChannel  edumid/native_calls        (MainActivity.kt)
// EventChannel   edumid/native_calls/events (EdumidCallService.kt)
//
// BACKGROUND ISOLATE: the FCM background handler runs in its own isolate with
// no platform messenger. `_ensureMessenger()` hands it the ROOT isolate token
// through the engine's IsolateNameServer so the channel still works while the
// app process is alive; when that handshake fails (app killed, or the OEM
// disallows it) `showIncomingCall` returns false and the caller shows A's
// full-screen-intent notification instead.
import 'dart:async';
import 'dart:isolate';
import 'dart:ui' show IsolateNameServer;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import 'native_calls_model.dart';
import 'push_model.dart';

const MethodChannel _channel = MethodChannel('edumid/native_calls');
const EventChannel _events = EventChannel('edumid/native_calls/events');

/// Well-known name the root isolate publishes its [RootIsolateToken] on.
const String _kTokenPortName = 'edumid.native_calls.rootToken';

/// Feature flag — owner ruling 2026-12-20. `false` keeps the shipped Option A
/// (EdumID's own full-screen call screen) on every device, no rebuild of the
/// native layer needed.
const bool kNativeCallUiEnabled = true;

/// Thin, non-throwing wrapper over the native call bridge.
class NativeCalls {
  NativeCalls._();

  static final List<void Function(NativeCallEvent)> _listeners = [];
  static ReceivePort? _tokenPort;
  static bool _wired = false;

  static NativeCallCapability _cap = const NativeCallCapability();

  /// The last capability read (honest default: unsupported).
  static NativeCallCapability get capability => _cap;

  /// App start (root isolate): read the capability, register the PhoneAccount,
  /// share the root token for the background isolate and start the events.
  /// Never throws — a failure just means A stays in charge.
  static Future<NativeCallCapability> start() async {
    _shareRootToken();
    _cap = await _readCapability();
    final decision = decideNativeCallUi(_cap, enabled: kNativeCallUiEnabled);
    debugPrint('[EdumID CALLS] ${decision.reason}');
    if (decision.useSystemUi && !_cap.phoneAccountRegistered) {
      try {
        final ok = await _channel.invokeMethod<bool>('register');
        debugPrint('[EdumID CALLS] registerPhoneAccount → ${ok == true}');
        if (ok == true) _cap = await _readCapability();
      } catch (e) {
        debugPrint('[EdumID CALLS] registerPhoneAccount failed: $e');
      }
    }
    _wireEvents();
    return _cap;
  }

  /// Adds ONE incoming call to Telecom. Returns true only when the phone's own
  /// call screen is on screen; false means "use Option A".
  static Future<bool> showIncomingCall(PushCallTarget t) async {
    if (!t.isValid) return false;
    if (!await _ensureMessenger()) {
      debugPrint('[EdumID CALLS] no platform messenger in this isolate '
          '→ Option A notification');
      return false;
    }
    final cap = await _readCapability();
    final decision = decideNativeCallUi(cap, enabled: kNativeCallUiEnabled);
    if (!decision.useSystemUi) {
      debugPrint('[EdumID CALLS] system call UI not used: ${decision.reason}');
      return false;
    }
    try {
      final ok = await _channel
          .invokeMethod<bool>('showIncomingCall', nativeIncomingCallArgs(t));
      debugPrint('[EdumID CALLS] addNewIncomingCall notice=${t.noticeId} '
          '→ ${ok == true}');
      return ok == true;
    } catch (e) {
      debugPrint('[EdumID CALLS] addNewIncomingCall failed: $e');
      return false;
    }
  }

  /// Ends the live system call (accept → connected, 45 s timeout, decline, or
  /// the app closing the screen). Best effort — never throws.
  static Future<void> endCall({String reason = 'end'}) async {
    if (!await _ensureMessenger()) return;
    try {
      await _channel.invokeMethod<bool>('endCall', {'reason': reason});
    } catch (e) {
      debugPrint('[EdumID CALLS] endCall failed: $e');
    }
  }

  /// Registers a listener for native accept/decline/failed events. The app
  /// shell wires these into the SAME handlers the notification uses.
  static void onEvent(void Function(NativeCallEvent) handler) {
    _listeners.add(handler);
    _wireEvents();
  }

  /// Drops every listener (a screen registering on every initState would
  /// otherwise accumulate duplicates).
  static void clearListeners() => _listeners.clear();

  static void _wireEvents() {
    if (_wired) return;
    _wired = true;
    _events.receiveBroadcastStream().listen(
      (raw) {
        final e = parseNativeCallEvent(raw);
        if (e == null) {
          debugPrint('[EdumID CALLS] ignored malformed event: $raw');
          return;
        }
        debugPrint('[EdumID CALLS] event $e');
        for (final l in List.of(_listeners)) {
          try {
            l(e);
          } catch (err) {
            debugPrint('[EdumID CALLS] listener failed: $err');
          }
        }
      },
      onError: (Object e) =>
          debugPrint('[EdumID CALLS] event stream error: $e'),
    );
  }

  static Future<NativeCallCapability> _readCapability() async {
    if (!await _ensureMessenger()) return const NativeCallCapability();
    try {
      final m = await _channel.invokeMapMethod<String, dynamic>('capability');
      _cap = NativeCallCapability.fromMap(m);
    } catch (e) {
      debugPrint('[EdumID CALLS] capability read failed: $e');
      _cap = const NativeCallCapability();
    }
    return _cap;
  }

  /// True in the root isolate. In the FCM background isolate it asks the root
  /// isolate for its [RootIsolateToken] (well-known IsolateNameServer port) and
  /// installs a [BackgroundIsolateBinaryMessenger] with it.
  static Future<bool> _ensureMessenger() async {
    if (ServicesBinding.rootIsolateToken != null) return true;
    final port = IsolateNameServer.lookupPortByName(_kTokenPortName);
    if (port == null) return false;
    final reply = ReceivePort();
    port.send(reply.sendPort);
    try {
      final token = await reply.first.timeout(const Duration(milliseconds: 900));
      if (token is RootIsolateToken) {
        BackgroundIsolateBinaryMessenger.ensureInitialized(token);
        return true;
      }
      return false;
    } catch (e) {
      debugPrint('[EdumID CALLS] background isolate token unavailable: $e');
      return false;
    } finally {
      reply.close();
    }
  }

  /// Publishes the root isolate token for the FCM background isolate.
  static void _shareRootToken() {
    if (_tokenPort != null) return;
    final token = ServicesBinding.rootIsolateToken;
    if (token == null) return;
    try {
      final port = ReceivePort();
      _tokenPort = port;
      IsolateNameServer.removePortNameMapping(_kTokenPortName);
      IsolateNameServer.registerPortWithName(port.sendPort, _kTokenPortName);
      port.listen((msg) {
        if (msg is SendPort) {
          try {
            msg.send(token);
          } catch (e) {
            debugPrint('[EdumID CALLS] root token share failed: $e');
          }
        }
      });
    } catch (e) {
      debugPrint('[EdumID CALLS] root token publish failed: $e');
    }
  }
}
