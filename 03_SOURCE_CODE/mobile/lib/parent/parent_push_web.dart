// Web implementation of "Call alerts (notifications)" — Web Push (VAPID).
//
// Imported ONLY when dart.library.js_interop is available (see the conditional
// import in parent_screens.dart / main.dart). Everything here goes through the
// browser's own APIs:
//   navigator.serviceWorker.ready            → the /push/ registration
//   Notification.requestPermission()         → MUST be on a user gesture
//   registration.pushManager.subscribe({userVisibleOnly:true,
//        applicationServerKey: <base64url VAPID key>})
//   POST /push/subscribe                     → backend stores the subscription
//
// IMPORTANT (same web bug class as voice_web.dart / parent_call_audio_web.dart):
// browser host methods must be called with the receiver —
// `obj.callMethod('x'.toJS)`, never `getProperty('x')` + `callAsFunction()`.
// A detached call loses `this` and Chrome throws "Illegal invocation".
import 'dart:async';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:typed_data';

import '../api.dart';
import '../push/push_alerts.dart';
import '../push/push_model.dart';

/// The service-worker scope web/index.html registers push_sw.js under. It must
/// stay a DIFFERENT path prefix from Flutter's own worker scope (`/`).
const String kPushSwScope = '/push/';

JSObject? get _nav => globalContext.getProperty('navigator'.toJS) as JSObject?;

bool _hasServiceWorker() {
  try {
    final nav = _nav;
    if (nav == null) return false;
    final sw = nav.getProperty('serviceWorker'.toJS);
    return sw != null && !sw.isUndefinedOrNull && !sw.isNull;
  } catch (_) {
    return false;
  }
}

/// `Notification.permission` → 'granted' | 'denied' | 'default' | '' (no API).
String _permission() {
  try {
    final ctor = globalContext.getProperty('Notification'.toJS);
    if (ctor == null || ctor.isUndefinedOrNull) return '';
    final p = (ctor as JSObject).getProperty('permission'.toJS);
    return p.isUndefinedOrNull ? '' : (p as JSString).toDart;
  } catch (_) {
    return '';
  }
}

/// The push registration, or null when the worker is not registered yet.
Future<JSObject?> _registration() async {
  if (!_hasServiceWorker()) return null;
  try {
    final ready = (_nav!.getProperty('serviceWorker'.toJS) as JSObject)
        .getProperty('ready'.toJS);
    final reg = await (ready as JSPromise<JSAny>).toDart;
    return reg as JSObject;
  } catch (_) {
    return null;
  }
}

/// base64url (VAPID key) → Uint8Array, the shape `applicationServerKey` needs.
Uint8List? _b64UrlToBytes(String key) {
  var s = key.trim().replaceAll('-', '+').replaceAll('_', '/');
  while (s.length % 4 != 0) {
    s += '=';
  }
  try {
    return base64DecodeDart(s);
  } catch (_) {
    return null;
  }
}

// Small local base64 decoder (dart:convert would pull an extra import for one
// call and the key is ASCII only).
Uint8List base64DecodeDart(String s) {
  const chars =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  final out = <int>[];
  var buf = 0;
  var bits = 0;
  for (final code in s.codeUnits) {
    if (code == 0x3D) break; // '='
    final v = chars.indexOf(String.fromCharCode(code));
    if (v < 0) throw FormatException('bad base64');
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.add((buf >> bits) & 0xFF);
    }
  }
  return Uint8List.fromList(out);
}

/// Subscribe this browser to web push for voice-call notices and register the
/// subscription with the backend (`POST /push/subscribe`).
///
/// MUST be called from a user gesture (button tap) — Chrome rejects
/// `Notification.requestPermission()` outside one.
Future<PushAlertsStatus> enableWebPushAlerts(Api api, {String school = ''}) async {
  if (!_hasServiceWorker()) {
    return const PushAlertsStatus(
      state: PushAlertsState.unsupported,
      detail: 'Web push needs HTTPS (or localhost). This page is not a secure '
          'context, so the browser blocks service workers and push entirely.',
    );
  }
  final perm0 = _permission();
  if (perm0 == 'denied') {
    return const PushAlertsStatus(
      state: PushAlertsState.blocked,
      detail: 'Notifications are blocked for this site. Allow them in the '
          'browser site settings, then reload the app.',
    );
  }
  // 1. Permission — only on the tap that got us here.
  var perm = perm0;
  if (perm != 'granted') {
    try {
      final n = globalContext.getProperty('Notification'.toJS) as JSObject;
      final p = await (n.callMethod('requestPermission'.toJS) as JSPromise<JSAny>)
          .toDart;
      perm = p.isUndefinedOrNull ? '' : (p as JSString).toDart;
    } catch (e) {
      return PushAlertsStatus(
          state: PushAlertsState.error, detail: 'Permission request failed: $e');
    }
  }
  if (perm == 'denied') {
    return const PushAlertsStatus(
      state: PushAlertsState.blocked,
      detail: 'Notifications are blocked for this site in the browser '
          'settings.',
    );
  }
  if (perm != 'granted') {
    return const PushAlertsStatus(
      state: PushAlertsState.off,
      detail: 'Permission was not granted — call alerts stay off.',
    );
  }
  // 2. The VAPID key the backend signs with.
  String key;
  try {
    key = await api.pushPublicKey();
  } catch (e) {
    return PushAlertsStatus(
      state: PushAlertsState.error,
      detail: 'Backend push lane not available: $e',
    );
  }
  if (key.isEmpty) {
    return const PushAlertsStatus(
      state: PushAlertsState.error,
      detail: 'The backend has no VAPID key configured (GET /push/public-key '
          'returned none), so the browser cannot subscribe yet.',
    );
  }
  if (_b64UrlToBytes(key) == null) {
    return const PushAlertsStatus(
      state: PushAlertsState.error,
      detail: 'GET /push/public-key returned a key that is not base64url.',
    );
  }
  // 3. The /push/ registration the page created in index.html.
  final reg = await _registration();
  if (reg == null) {
    return const PushAlertsStatus(
      state: PushAlertsState.error,
      detail: 'The push service worker is not ready yet — reload the page and '
          'tap again.',
    );
  }
  // 4. Subscribe.
  Map<String, dynamic> subJson;
  try {
    final pm = reg.getProperty('pushManager'.toJS) as JSObject;
    final opts = JSObject();
    opts.setProperty('userVisibleOnly'.toJS, true.toJS);
    // Chrome/Firefox accept the base64url VAPID key as a string (the spec's
    // BufferSource form needs a typed array; a string avoids a js-interop
    // typed-array cast that can differ across dart2js/dartdevc).
    opts.setProperty('applicationServerKey'.toJS, key.toJS);
    final sub = await (pm.callMethod('subscribe'.toJS, opts)
            as JSPromise<JSAny>)
        .toDart;
    final json = (sub as JSObject).callMethod('toJSON'.toJS);
    subJson = _toDartMap(json as JSObject);
  } catch (e) {
    return PushAlertsStatus(
        state: PushAlertsState.error, detail: 'Browser subscribe failed: $e');
  }
  // 5. Backend.
  try {
    await api.pushSubscribe(subJson,
        deviceLabel: _deviceLabel(school));
  } catch (e) {
    return PushAlertsStatus(
      state: PushAlertsState.error,
      detail: 'Subscribed in this browser, but POST /push/subscribe failed: $e',
    );
  }
  _rememberSchool(school);
  return PushAlertsStatus(
      state: PushAlertsState.enabled,
      detail: 'Web push subscription registered with the school backend.',
      school: school);
}

/// AUTO (no gesture) subscription used by [PushAuto] — returns the browser's
/// PushSubscription JSON when the page is a SECURE CONTEXT (https or localhost)
/// and notification permission is ALREADY granted. Returns null — silently, no
/// prompt — in every other case: a plain-HTTP LAN page has no service worker,
/// and a not-yet-granted permission can only be asked for from a user gesture
/// (that is the manual "Enable call alerts" path above).
///
/// This is the automatic half of P13 PUSH: after login the app subscribes the
/// browser without any hidden tap, so the backend fan-out finally has a
/// subscription row to send to.
Future<Map<String, dynamic>?> silentWebPushSubscription(Api api) async {
  if (!_hasServiceWorker()) return null;
  if (_permission() != 'granted') return null;
  String key;
  try {
    key = await api.pushPublicKey();
  } catch (_) {
    return null; // backend push lane unavailable — silent, logged by caller
  }
  if (key.isEmpty || _b64UrlToBytes(key) == null) return null;
  final reg = await _registration();
  if (reg == null) return null;
  try {
    final pm = reg.getProperty('pushManager'.toJS) as JSObject;
    final opts = JSObject();
    opts.setProperty('userVisibleOnly'.toJS, true.toJS);
    opts.setProperty('applicationServerKey'.toJS, key.toJS);
    final sub =
        await (pm.callMethod('subscribe'.toJS, opts) as JSPromise<JSAny>).toDart;
    final json = (sub as JSObject).callMethod('toJSON'.toJS);
    return _toDartMap(json as JSObject);
  } catch (_) {
    return null; // already subscribed / browser refused — silent
  }
}

/// The device label for the automatic subscription row (`web · <ua>`).
String webPushDeviceLabel(String school) => _deviceLabel(school);

/// The current state WITHOUT prompting (safe to call on build / page load).
PushAlertsStatus webPushStatus({String school = ''}) {
  if (!_hasServiceWorker()) {
    return const PushAlertsStatus(
      state: PushAlertsState.unsupported,
      detail: 'Web push needs HTTPS or localhost — this page is served over '
          'plain HTTP, where browsers block service workers and push.',
    );
  }
  final perm = _permission();
  if (perm == 'denied') {
    return const PushAlertsStatus(
      state: PushAlertsState.blocked,
      detail: 'Notifications are blocked for this site in the browser settings.',
    );
  }
  final remembered = _rememberedSchool();
  if (perm == 'granted' && remembered.isNotEmpty &&
      (school.isEmpty || remembered == school)) {
    return PushAlertsStatus(
        state: PushAlertsState.enabled,
        detail: 'Call alerts are on for this browser.',
        school: remembered);
  }
  return const PushAlertsStatus.off();
}

String _deviceLabel(String school) {
  try {
    final nav = _nav!;
    final ua = nav.getProperty('userAgent'.toJS);
    final uaText = ua.isUndefinedOrNull ? 'browser' : (ua as JSString).toDart;
    final short = uaText.length > 60 ? uaText.substring(0, 60) : uaText;
    return school.isEmpty ? 'web · $short' : 'web · $school · $short';
  } catch (_) {
    return 'web';
  }
}

Map<String, dynamic> _toDartMap(JSObject o) {
  final m = <String, dynamic>{};
  final keys = o.getProperty('keys'.toJS);
  for (final k in const ['endpoint', 'expirationTime']) {
    final v = o.getProperty(k.toJS);
    if (!v.isUndefinedOrNull) m[k] = _jsToDart(v);
  }
  if (!keys.isUndefinedOrNull && keys is JSObject) {
    final km = <String, dynamic>{};
    for (final k in const ['p256dh', 'auth']) {
      final v = keys.getProperty(k.toJS);
      if (!v.isUndefinedOrNull) km[k] = (v as JSString).toDart;
    }
    m['keys'] = km;
  }
  return m;
}

dynamic _jsToDart(JSAny? v) {
  if (v == null || v.isUndefinedOrNull) return null;
  if (v.isA<JSString>()) return (v as JSString).toDart;
  if (v.isA<JSNumber>()) return (v as JSNumber).toDartDouble;
  if (v.isA<JSBoolean>()) return (v as JSBoolean).toDart;
  return null;
}

// ── Deep link: ?voiceCall=<noticeId> and the SW postMessage ─────────────────

const String _kLastCallKey = 'edumid.push.lastCall';

/// The notice id the app must ring on start: the `?voiceCall=` query param
/// first, then the last value the service worker stored before a cold start.
String? pendingVoiceCallNoticeId() {
  try {
    final loc = globalContext.getProperty('location'.toJS) as JSObject;
    final q = loc.getProperty('search'.toJS);
    final qs = q.isUndefinedOrNull ? '' : (q as JSString).toDart;
    final fromQuery = voiceCallParamFromQuery(qs.startsWith('?') ? qs.substring(1) : qs);
    if (fromQuery != null) {
      _storeLastCall(fromQuery);
      return fromQuery;
    }
  } catch (_) {
    // Not in a browser context — nothing to read.
  }
  return _rememberedLastCall();
}

/// Listen for the SW's `postMessage({type:'edumid-voice-call', noticeId})` so an
/// ALREADY-RUNNING app rings without a reload. Registers a Dart closure as the
/// JS callback; the browser keeps it alive via the listener.
void listenForSwVoiceCalls() {
  if (!_hasServiceWorker()) return;
  try {
    final sw = _nav!.getProperty('serviceWorker'.toJS) as JSObject;
    void onMessage(JSAny? ev) {
      try {
        final data = (ev as JSObject).getProperty('data'.toJS);
        if (data.isUndefinedOrNull) return;
        final type = (data as JSObject).getProperty('type'.toJS);
        if (type.isUndefinedOrNull ||
            (type as JSString).toDart != 'edumid-voice-call') {
          return;
        }
        final id = (data as JSObject).getProperty('noticeId'.toJS);
        final noticeId = id.isUndefinedOrNull ? '' : (id as JSString).toDart;
        final school = (data as JSObject).getProperty('school'.toJS);
        PushAlerts.emitVoiceCall(PushCallTarget(
          noticeId: noticeId,
          school: school.isUndefinedOrNull ? '' : (school as JSString).toDart,
        ));
      } catch (_) {
        // A malformed message is ignored, never crashes the app.
      }
    }

    sw.callMethod('addEventListener'.toJS, 'message'.toJS, onMessage.toJS);
  } catch (_) {
    // No SW API — the app still rings from the ?voiceCall= query param.
  }
}

void _storeLastCall(String noticeId) {
  try {
    final ls = globalContext.getProperty('localStorage'.toJS) as JSObject;
    ls.callMethod('setItem'.toJS, _kLastCallKey.toJS, noticeId.toJS);
  } catch (_) {
    // Private mode / disabled storage — the query param still works.
  }
}

String? _rememberedLastCall() {
  try {
    final ls = globalContext.getProperty('localStorage'.toJS) as JSObject;
    final v = ls.callMethod('getItem'.toJS, _kLastCallKey.toJS);
    if (v.isUndefinedOrNull) return null;
    final s = (v as JSString).toDart.trim();
    return s.isEmpty ? null : s;
  } catch (_) {
    return null;
  }
}

String _rememberedSchool() {
  try {
    final ls = globalContext.getProperty('localStorage'.toJS) as JSObject;
    final v = ls.callMethod('getItem'.toJS, _kSchoolKey.toJS);
    return v.isUndefinedOrNull ? '' : (v as JSString).toDart;
  } catch (_) {
    return '';
  }
}

void _rememberSchool(String school) {
  try {
    final ls = globalContext.getProperty('localStorage'.toJS) as JSObject;
    ls.callMethod('setItem'.toJS, _kSchoolKey.toJS, school.toJS);
  } catch (_) {
    // Best-effort; the server keeps the subscription row regardless.
  }
}

const String _kSchoolKey = 'edumid.push.school';
