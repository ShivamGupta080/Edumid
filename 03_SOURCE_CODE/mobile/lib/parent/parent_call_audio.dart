// Platform-neutral audio contract for the parent voice-call surface.
//
// WHY THIS FILE EXISTS (owner bugs 1+3, 2026-12-20)
//   • the call screen needs to RING (ringtone loop + vibration) until the
//     parent accepts / declines / the 45 s timeout fires, and the ring must
//     stop the moment the screen goes away — no audio loop left running;
//   • the notice's voice clip must play INLINE (play / pause / seek / progress
//     / duration) instead of only offering a download.
//
// The implementation is picked by conditional import:
//   native / VM  → `parent_call_audio_io.dart`  (audioplayers)
//   web          → `parent_call_audio_web.dart` (HTML5 Audio + Blob URL)
//
// Both report honestly: `load()`/`resume()` return false when playback is
// impossible (browser autoplay refusal, missing platform implementation), and
// the UI then shows "Audio blocked — tap to play" — never a fake playing state.
import 'dart:typed_data';

/// One voice clip, played inline.
abstract class CallClipPlayer {
  /// Loads [bytes] and starts playing from 0. `false` = playback impossible.
  Future<bool> load(Uint8List bytes, String mime);

  /// Resumes from the current position (after a pause). `false` = refused.
  Future<bool> resume();

  Future<void> pause();

  /// Stops and rewinds to 0 (End call / screen dismissed).
  Future<void> stop();

  Future<void> seek(Duration at);

  Future<void> setVolume(double volume);

  /// Sends the clip to the loudspeaker (true) or the earpiece (false).
  /// Returns false when this platform cannot change the audio route — the UI
  /// then hides the Speaker button instead of shipping a dead one.
  Future<bool> routeToSpeaker(bool speaker);

  /// True while audio is actually playing (never optimistically true).
  bool get isPlaying;

  Duration get position;

  /// 0 when the platform has not reported a duration yet.
  Duration get duration;

  /// Whether [routeToSpeaker] can do anything on this platform.
  bool get supportsRoute;

  void dispose();
}

/// The in-app call ringtone + vibration, looped until stopped.
abstract class CallRinger {
  Future<void> start();

  Future<void> stop();

  void dispose();
}

/// `0:07` / `1:12` — the countdown and elapsed-clock format the call screen
/// shows ("Ringing · 0:32", "Connected · 0:07").
String callClock(Duration d) {
  final total = d.isNegative ? 0 : d.inSeconds;
  final m = total ~/ 60;
  final s = (total % 60).toString().padLeft(2, '0');
  return '$m:$s';
}
