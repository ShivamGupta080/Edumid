// Web implementation of the parent call audio contract — see
// `parent_call_audio.dart` for the why.
//
// The clip bytes come from the app's own API call (GET /school/notices/asset/
// <url-encoded assetId>) and are played through an HTML5 `Audio` element fed by
// a `Blob` object URL — nothing about the clip is left in the page after stop().
//
// IMPORTANT (web interop, proven 2026-12-20 — same class of bug as
// principal/voice_web.dart): browser host methods must be called through
// `JSObject.callMethod(...)`, never by pulling the method out with
// `getProperty(...)` and then `callAsFunction()` (a detached call loses `this`
// and Chrome throws "TypeError: Illegal invocation"). DOM *constructors*
// (`Blob`, `Audio`) need `callAsConstructor`, not `callAsFunction`.
//
// HONESTY: `play()` can be refused by the browser's autoplay policy. We await
// the promise and report false — the UI shows "Audio blocked — tap to play".
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'package:flutter/foundation.dart';

import 'parent_call_audio.dart';

/// The ringtone asset as Flutter web serves it (`assets/` + the pubspec key).
const String kRingtoneAssetUrl = 'assets/assets/audio/ringtone.wav';

/// Builds the browser clip player.
CallClipPlayer createCallClipPlayer() => WebCallClipPlayer();

/// Builds the browser ringer (HTML5 Audio loop; the browser has no vibration
/// API, so the ring is audio-only here).
CallRinger createCallRinger() => WebCallRinger();

double _numProp(JSObject o, String name) {
  try {
    final v = o.getProperty(name.toJS);
    if (v.isA<JSNumber>()) return (v as JSNumber).toDartDouble;
  } catch (_) {
    // A missing / unreadable property is 0, never a crash.
  }
  return 0;
}

bool _boolProp(JSObject o, String name) {
  try {
    final v = o.getProperty(name.toJS);
    if (v.isA<JSBoolean>()) return (v as JSBoolean).toDart;
  } catch (_) {
    // Same as above.
  }
  return false;
}

void _setProp(JSObject o, String name, JSAny? value) {
  try {
    o.setProperty(name.toJS, value);
  } catch (_) {
    // Best effort — an unsupported property must not break playback.
  }
}

/// `new Audio(url)`.
JSObject? _newAudio(String url) {
  final ctor = globalContext.getProperty('Audio'.toJS);
  if (ctor is! JSFunction) return null;
  return ctor.callAsConstructor(url.toJS) as JSObject;
}

class WebCallClipPlayer implements CallClipPlayer {
  JSObject? _audio;
  JSObject? _urlApi;
  String? _objectUrl;
  Duration _duration = Duration.zero;
  bool _disposed = false;

  @override
  bool get supportsRoute => false; // browsers do not expose audio routing

  @override
  bool get isPlaying {
    final a = _audio;
    if (a == null) return false;
    return !_boolProp(a, 'paused') && !_boolProp(a, 'ended');
  }

  @override
  Duration get position {
    final a = _audio;
    if (a == null) return Duration.zero;
    final t = _numProp(a, 'currentTime');
    if (t.isNaN || t.isInfinite || t <= 0) return Duration.zero;
    return Duration(milliseconds: (t * 1000).round());
  }

  @override
  Duration get duration {
    final a = _audio;
    if (a != null) {
      final d = _numProp(a, 'duration');
      if (!d.isNaN && !d.isInfinite && d > 0) {
        _duration = Duration(milliseconds: (d * 1000).round());
      }
    }
    return _duration;
  }

  @override
  Future<bool> load(Uint8List bytes, String mime) async {
    if (_disposed) return false;
    await stop();
    try {
      // new Blob([bytes], {type: mime})
      final blobCtor = globalContext.getProperty('Blob'.toJS);
      if (blobCtor is! JSFunction) return false;
      final opts = JSObject();
      opts.setProperty('type'.toJS, mime.toJS);
      final blob =
          blobCtor.callAsConstructor(<JSAny>[bytes.toJS].toJS, opts) as JSObject;
      // URL.createObjectURL(blob)
      final urlApi = globalContext.getProperty('URL'.toJS);
      if (urlApi == null || urlApi.isUndefinedOrNull || urlApi.isNull) {
        return false;
      }
      final urlObj = urlApi as JSObject;
      final url =
          (urlObj.callMethod('createObjectURL'.toJS, blob) as JSString).toDart;
      final audio = _newAudio(url);
      if (audio == null) return false;
      _audio = audio;
      _urlApi = urlObj;
      _objectUrl = url;
      await (audio.callMethod('play'.toJS) as JSPromise<JSAny>).toDart;
      return true;
    } catch (e) {
      // Autoplay refusal / decode error — honest false, the UI says
      // "Audio blocked — tap to play".
      debugPrint('[EdumID CALL] web clip play refused: $e');
      await stop();
      return false;
    }
  }

  @override
  Future<bool> resume() async {
    final a = _audio;
    if (a == null) return false;
    try {
      await (a.callMethod('play'.toJS) as JSPromise<JSAny>).toDart;
      return true;
    } catch (e) {
      debugPrint('[EdumID CALL] web clip resume refused: $e');
      return false;
    }
  }

  @override
  Future<void> pause() async {
    try {
      _audio?.callMethod('pause'.toJS);
    } catch (_) {
      // Pausing a never-started element is not an error worth surfacing.
    }
  }

  @override
  Future<void> seek(Duration at) async {
    final a = _audio;
    if (a == null) return;
    try {
      a.callMethod('fastSeek'.toJS, (at.inMilliseconds / 1000).toJS);
    } catch (_) {
      _setProp(a, 'currentTime', (at.inMilliseconds / 1000).toJS);
    }
  }

  @override
  Future<void> setVolume(double volume) async {
    final a = _audio;
    if (a == null) return;
    _setProp(a, 'volume', volume.clamp(0.0, 1.0).toJS);
  }

  @override
  Future<bool> routeToSpeaker(bool speaker) async => false;

  @override
  Future<void> stop() async {
    final audio = _audio;
    final urlApi = _urlApi;
    final url = _objectUrl;
    _audio = null;
    _urlApi = null;
    _objectUrl = null;
    try {
      audio?.callMethod('pause'.toJS);
    } catch (_) {
      // Pausing a never-started element is not an error worth surfacing.
    }
    if (urlApi != null && url != null) {
      try {
        urlApi.callMethod('revokeObjectURL'.toJS, url.toJS);
      } catch (_) {
        // Revoking is best-effort cleanup.
      }
    }
  }

  @override
  void dispose() {
    _disposed = true;
    stop();
  }
}

class WebCallRinger implements CallRinger {
  JSObject? _audio;

  @override
  Future<void> start() async {
    await stop();
    final audio = _newAudio(kRingtoneAssetUrl);
    if (audio == null) return;
    _audio = audio;
    _setProp(audio, 'loop', true.toJS);
    _setProp(audio, 'volume', 1.0.toJS);
    try {
      await (audio.callMethod('play'.toJS) as JSPromise<JSAny>).toDart;
    } catch (e) {
      // Autoplay policy: a ring started without a user gesture is silent. The
      // screen still rings visually; Accept (a real tap) plays the clip.
      debugPrint('[EdumID CALL] web ringtone blocked: $e');
    }
  }

  @override
  Future<void> stop() async {
    final audio = _audio;
    _audio = null;
    try {
      audio?.callMethod('pause'.toJS);
      if (audio != null) _setProp(audio, 'currentTime', 0.0.toJS);
    } catch (_) {
      // Nothing to stop.
    }
  }

  @override
  void dispose() => stop();
}
