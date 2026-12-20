// Automatic Full / Low / Ultra tier selection. Mirrors the prototype's "perf governor".
// Deps: shared_preferences, device_info_plus, battery_plus
import 'dart:io';
import 'package:battery_plus/battery_plus.dart';
import 'package:device_info_plus/device_info_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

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
  ///  phone ~1 GB RAM +3 | phone 2-3 GB +2 | Android low-RAM flag +2 | Android 7.0 or older +1
  ///  desktop with <=2 logical CPUs (Core 2 Duo class) +3 | desktop <=1 GB +3, <=3 GB +2 | battery saver +1
  Future<int> _score() async {
    var score = 0;
    final info = DeviceInfoPlugin();
    try {
      if (Platform.isAndroid) {
        final a = await info.androidInfo;
        final ram = a.physicalRamSize; // MB. If your device_info_plus is older, use a.isLowRamDevice only.
        if (ram > 0 && ram <= 1100) {
          score += 3;
        } else if (ram > 0 && ram <= 3200) {
          score += 2;
        } else if (a.isLowRamDevice) {
          score += 2;
        }
        if (a.version.sdkInt <= 24) score += 1;
        deviceNote = 'Android · ${ram > 0 ? '${(ram / 1024).toStringAsFixed(1)} GB' : 'RAM n/a'}';
      } else if (Platform.isWindows) {
        final w = await info.windowsInfo;
        final ram = w.systemMemoryInMegabytes;
        if (ram <= 1100) {
          score += 3;
        } else if (ram <= 3200) {
          score += 2;
        }
        deviceNote = 'Windows · ${(ram / 1024).toStringAsFixed(1)} GB';
      }
      if (Platform.isWindows || Platform.isLinux || Platform.isMacOS) {
        if (Platform.numberOfProcessors <= 2) score += 3;
      }
    } catch (_) {}
    try {
      if (await Battery().isInBatterySaveMode) score += 1;
    } catch (_) {}
    return score;
  }

  /// Live frame-time probe. Only ever DEMOTES (full -> low -> ultra). Skipped in debug builds.
  void _scheduleProbe() {
    if (kDebugMode) return;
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
      if (ms < 2500) return;
      if (frames.length < 20 && ms < 8000) return; // idle screen: keep waiting for real frames
      SchedulerBinding.instance.removeTimingsCallback(cb);
      if (frames.isEmpty) return;
      final slow = frames.where((f) => f.totalSpan.inMilliseconds > 34).length / frames.length;
      final avg = frames.fold<int>(0, (s, f) => s + f.totalSpan.inMicroseconds) / frames.length / 1000;
      if (slow > .6 || avg > 40) {
        _demote(PerfTier.ultra);
      } else if (slow > .35 || avg > 24) {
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
}
