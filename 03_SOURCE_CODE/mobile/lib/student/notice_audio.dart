// Cross-platform audio-playback facade for notice voice recordings.
//
// Compiles to the `dart:html` AudioElement player on the web build and to a
// stub that returns false on mobile/desktop (no audio-player package is wired
// in the native app yet; native receivers can still download the recording).
export 'notice_audio_io.dart'
    if (dart.library.html) 'notice_audio_web.dart';
