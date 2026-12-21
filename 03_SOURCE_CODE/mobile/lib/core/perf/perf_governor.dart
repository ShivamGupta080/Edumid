// Automatic Full / Low / Ultra tier selection. Mirrors the prototype's "perf governor".
// Deps: shared_preferences, device_info_plus, battery_plus
//
// Web-safe: no `dart:io` here (a web build cannot import it). Platform checks use
// `defaultTargetPlatform`, CPU count comes from the conditional-import shim, and
// device_info_plus 11.x exposes no Android RAM number — the Android low-RAM flag is
// the RAM signal (handoff §11 anticipated this API gap).
import 'package:battery_plus/battery_plus.dart';
import 'package:device_info_plus/device_info_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'perf_platform_stub.dart' if (dart.library.io) 'perf_platform_io.dart';

enum PerfPref { auto, full, low, ultra }          // what the user picked
enum PerfTier { full, low, ultra }                // what the app actually uses

class PerfGovernor extends ChangeNotifier {
  static const _key = 'hermesPerfPref';
  PerfPref _pref = PerfPref.auto;
  PerfTier _auto = PerfTier.full;
  String deviceNote = '';

  PerfPref get pref => _pref;
  PerfTier get tier => switch (_pref) {
        PerfPref.full => PerfTier.full,
        PerfPref.low => PerfTier.low,
        PerfPref.ultra => PerfTier.ultra,
        PerfPref.auto => _auto,
      };

  Future<void> init() async {
    final sp = await SharedPreferences.getInstance();
    final saved = sp.getString(_key);
    _pref = PerfPref.values.firstWhere((p) => p.name == saved, orElse: () => PerfPref.auto);
    final score = await _score();
    _auto = score >= 3 ? PerfTier.ultra : (score >= 1 ? PerfTier.low : PerfTier.full);
    notifyListeners();
    if (_pref == PerfPref.auto && _auto != PerfTier.ultra) _scheduleProbe();
  }

  Future<void> setPref(PerfPref p) async {
    _pref = p;
    final sp = await SharedPreferences.getInstance();
    await sp.setString(_key, p.name);
    notifyListeners();
  }

  /// Score >=3 ultra, 1-2 low, 0 full  (same rules as the web prototype).
  ///  Android low-RAM flag +2 | Android 7.0 or older +1
  ///  desktop <=2 logical CPUs (Core 2 Duo class) +3 | desktop <=1 GB +3, <=3 GB +2 | battery saver +1
  Future<int> _score() async {
    var score = 0;
    final info = DeviceInfoPlugin();
    try {
      if (kIsWeb) {
        deviceNote = 'Web';
      } else if (defaultTargetPlatform == TargetPlatform.android) {
        final a = await info.androidInfo;
        if (a.isLowRamDevice) {
          score += 2;
        }
        if (a.version.sdkInt <= 24) score += 1;
        deviceNote = 'Android ${a.version.release}${a.isLowRamDevice ? ' · low-RAM' : ''}';
      } else if (defaultTargetPlatform == TargetPlatform.windows) {
        final w = await info.windowsInfo;
        final ram = w.systemMemoryInMegabytes;
        if (ram <= 1100) {
          score += 3;
        } else if (ram <= 3200) {
          score += 2;
        }
        deviceNote = 'Windows · ${(ram / 1024).toStringAsFixed(1)} GB';
      }
      final cpu = cpuCount();
      if (cpu > 0 && cpu <= 2) score += 3;
    } catch (_) {}
    try {
      if (await Battery().isInBatterySaveMode) score += 1;
    } catch (_) {}
    return score;
  }

  /// Live frame-time probe. Only ever DEMOTES, and only to Low — Ultra is an
  /// explicit user choice (Settings), never inferred. Skipped in debug builds
  /// and on web: browser jank (background tabs, devtools, busy machine) is not
  /// a low-end device, and demoting on it silently killed every animation.
  void _scheduleProbe() {
    if (kDebugMode || kIsWeb) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      Future.delayed(const Duration(seconds: 1), _probe); // skip first-frame shader warm-up
    });
  }

  void _probe() {
    final frames = <FrameTiming>[];
    final start = DateTime.now();
    late TimingsCallback cb;
    cb = (timings) {
      frames.addAll(timings);
      final ms = DateTime.now().difference(start).inMilliseconds;
      if (ms < 5000) return;
      if (frames.length < 30 && ms < 9000) return; // idle screen: keep waiting for real frames
      SchedulerBinding.instance.removeTimingsCallback(cb);
      if (frames.isEmpty) return;
      final slow = frames.where((f) => f.totalSpan.inMilliseconds > 34).length / frames.length;
      final avg = frames.fold<int>(0, (s, f) => s + f.totalSpan.inMicroseconds) / frames.length / 1000;
      // Sustained, heavy jank only. Low keeps icon loops + haptics alive, so a
      // demotion here is still a visibly animated app.
      if (slow > .85 && avg > 55) {
        _demote(PerfTier.low);
      }
    };
    SchedulerBinding.instance.addTimingsCallback(cb);
  }

  void _demote(PerfTier t) {
    if (t.index > _auto.index) {
      _auto = t;
      notifyListeners();
    }
  }
}

/// Put once above MaterialApp:  PerfScope(governor: gov, child: HermesApp())
class PerfScope extends InheritedNotifier<PerfGovernor> {
  const PerfScope({super.key, required PerfGovernor governor, required super.child}) : super(notifier: governor);
  static PerfGovernor of(BuildContext c) => c.dependOnInheritedWidgetOfExactType<PerfScope>()!.notifier!;

  /// Null-safe read: widget tests / previews that mount a screen without the
  /// scope keep working (they fall back to the Full tier, no crash).
  static PerfGovernor? maybeOf(BuildContext c) =>
      c.dependOnInheritedWidgetOfExactType<PerfScope>()?.notifier;
}
