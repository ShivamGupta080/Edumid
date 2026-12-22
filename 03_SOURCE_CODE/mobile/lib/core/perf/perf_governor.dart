// Automatic Full / Low / Ultra tier selection from DEVICE CAPABILITY.
// Owner ruling: higher score = better device = Full tier; lower = Ultra.
// Deps: shared_preferences, device_info_plus, battery_plus
//
// Web-safe: no `dart:io` here (a web build cannot import it). Platform checks use
// `defaultTargetPlatform`, CPU count comes from the conditional-import shim, and
// device_info_plus 11.x exposes no Android RAM number — the Android low-RAM flag is
// the RAM signal (handoff §11 anticipated this API gap). The browser's own hints
// (navigator.hardwareConcurrency / deviceMemory) come from perf_web.dart.
import 'package:battery_plus/battery_plus.dart';
import 'package:device_info_plus/device_info_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'perf_platform_stub.dart' if (dart.library.io) 'perf_platform_io.dart';
import 'perf_web_stub.dart' if (dart.library.js_interop) 'perf_web.dart';

enum PerfPref { auto, full, low, ultra }          // what the user picked
enum PerfTier { full, low, ultra }                // what the app actually uses

/// Capability facts the tier decision is made from. Pure data so the rubric is
/// unit-testable without a device.
@immutable
class DeviceSpecs {
  const DeviceSpecs({
    this.platform = 'Device',
    this.platformLabel = '',
    this.ramGb,
    this.cores = 0,
    this.lowRamDevice = false,
    this.sdkInt,
    this.batterySaver = false,
    this.isWeb = false,
  });

  final String platform;        // 'Android' | 'Windows' | 'iOS' | 'Web' | 'Linux' | ...
  final String platformLabel;   // 'Android 13', 'Windows', ...
  final double? ramGb;          // total RAM in GB, null when the platform hides it
  final int cores;              // logical CPUs, 0 = unknown
  final bool lowRamDevice;      // Android ActivityManager.isLowRamDevice()
  final int? sdkInt;            // Android SDK level
  final bool batterySaver;
  final bool isWeb;
}

@immutable
class DeviceClass {
  const DeviceClass(this.tier, this.note, {this.score = 0});
  final PerfTier tier;
  final String note;
  final int score;
}

class PerfGovernor extends ChangeNotifier {
  static const _key = 'hermesPerfPref';
  PerfPref _pref = PerfPref.auto;
  PerfTier _auto = PerfTier.full;
  String deviceNote = '';
  DeviceSpecs _specs = const DeviceSpecs();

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
    _specs = await _readSpecs();
    final c = classifyDevice(_specs);
    _auto = c.tier;
    deviceNote = c.note;
    notifyListeners();
    // Only a device that is not already flat gets a jank probe (auto mode only).
    if (_pref == PerfPref.auto && _auto != PerfTier.ultra) _scheduleProbe();
  }

  Future<void> setPref(PerfPref p) async {
    _pref = p;
    final sp = await SharedPreferences.getInstance();
    await sp.setString(_key, p.name);
    notifyListeners();
  }

  /// Collect the facts, never throw.
  Future<DeviceSpecs> _readSpecs() async {
    final info = DeviceInfoPlugin();
    var platform = 'Device';
    var label = '';
    double? ramGb;
    var lowRam = false;
    int? sdk;
    var webCores = 0;
    double? webRam;
    try {
      if (kIsWeb) {
        platform = 'Web';
        final wp = readWebPerf();
        webCores = wp.cores;
        webRam = wp.ramGb;
        label = 'Web · ${webCores > 0 ? '$webCores cores' : 'cores ?'}';
      } else if (defaultTargetPlatform == TargetPlatform.android) {
        platform = 'Android';
        final a = await info.androidInfo;
        lowRam = a.isLowRamDevice;
        sdk = a.version.sdkInt;
        label = 'Android ${a.version.release}${lowRam ? ' · low-RAM' : ''}';
      } else if (defaultTargetPlatform == TargetPlatform.iOS) {
        platform = 'iOS';
        final i = await info.iosInfo;
        label = 'iOS ${i.systemVersion}';
      } else if (defaultTargetPlatform == TargetPlatform.windows) {
        platform = 'Windows';
        ramGb = (await info.windowsInfo).systemMemoryInMegabytes / 1024;
        label = 'Windows ${ramGb.toStringAsFixed(1)} GB';
      } else if (defaultTargetPlatform == TargetPlatform.macOS) {
        platform = 'macOS';
        ramGb = (await info.macOsInfo).memorySize / (1024 * 1024 * 1024);
        label = 'macOS';
      } else if (defaultTargetPlatform == TargetPlatform.linux) {
        platform = 'Linux';
        label = 'Linux';
      }
    } catch (_) {}
    var cores = cpuCount();
    if (kIsWeb) {
      cores = webCores > 0 ? webCores : cores;
      ramGb = webRam;
    }
    var saver = false;
    try {
      saver = await Battery().isInBatterySaveMode;
    } catch (_) {}
    return DeviceSpecs(
      platform: platform,
      platformLabel: label,
      ramGb: ramGb,
      cores: cores,
      lowRamDevice: lowRam,
      sdkInt: sdk,
      batterySaver: saver,
      isWeb: kIsWeb,
    );
  }

  /// Live frame-time probe. Only ever DEMOTES, and only one step (Full -> Low,
  /// Low -> Ultra). Ultra is never inferred from the probe, and a manual
  /// Full/Low/Ultra choice in Settings is never overridden. Skipped in debug
  /// builds and on web: browser jank (background tab, devtools, busy machine) is
  /// not a low-end device.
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
      // Sustained, heavy jank only. Low keeps icon loops + light stagger alive,
      // so a demotion here is still a visibly animated app.
      if (slow > .85 && avg > 55) _demote();
    };
    SchedulerBinding.instance.addTimingsCallback(cb);
  }

  /// One step down from the device-derived tier. Never promotes.
  void _demote() {
    final next = switch (_auto) {
      PerfTier.full => PerfTier.low,
      PerfTier.low => PerfTier.ultra,
      PerfTier.ultra => PerfTier.ultra,
    };
    if (next.index > _auto.index) {
      _auto = next;
      deviceNote = '$deviceNote · frame probe demoted to ${_tierName(next)}';
      notifyListeners();
    }
  }
}

/// Capability rubric. Score starts at 3 (a plain mid device) and every
/// weakness costs points; higher = better device.
///
///   RAM    <=2 GB -3 · <=4 GB -2          (unknown RAM: no penalty)
///   cores  <=2 -2 · 3-4 -1 · 5+ 0
///   Android isLowRamDevice -3 (hard low-end, wins over any core count)
///   Android SDK <= 24 -1
///   battery saver -1                      (never below Ultra)
///   web +1                                (browsers throttle anyway; hardwareConcurrency
///                                          under-reports vs a native build)
///
///   >=5 Full · 2-4 Low · <=1 Ultra
DeviceClass classifyDevice(DeviceSpecs s) {
  var score = 3;
  final notes = <String>[];
  if (s.platformLabel.isNotEmpty) notes.add(s.platformLabel);
  if (s.ramGb != null) notes.add('${_fmtGb(s.ramGb!)} RAM');
  if (s.cores > 0) notes.add('${s.cores} cores');

  if (s.lowRamDevice) {
    score -= 3;
    if (!notes.any((n) => n.contains('low-RAM'))) notes.add('low-RAM device');
  }
  if (s.ramGb != null) {
    if (s.ramGb! <= 2) {
      score -= 3;
    } else if (s.ramGb! <= 4) {
      score -= 2;
    }
  }
  if (s.cores > 0) {
    if (s.cores <= 2) {
      score -= 2;
    } else if (s.cores <= 4) {
      score -= 1;
    }
  }
  if (s.sdkInt != null && s.sdkInt! <= 24) score -= 1;
  if (s.batterySaver) score -= 1;
  if (s.isWeb) score += 1;

  final tier = score >= 5
      ? PerfTier.full
      : (score >= 2 ? PerfTier.low : PerfTier.ultra);
  final reason = switch (tier) {
    PerfTier.full => 'flagship class',
    PerfTier.low => 'mid-range',
    PerfTier.ultra => 'low-end',
  };
  if (notes.isEmpty) notes.add('Unknown device');
  return DeviceClass(tier, '${notes.join(' · ')} → ${_tierName(tier)} tier ($reason)', score: score);
}

String _tierName(PerfTier t) => switch (t) {
      PerfTier.full => 'Full',
      PerfTier.low => 'Low',
      PerfTier.ultra => 'Ultra',
    };

String _fmtGb(double gb) {
  final r = gb.roundToDouble();
  return (gb - r).abs() < 0.05 ? '${r.toInt()}GB' : '${gb.toStringAsFixed(1)}GB';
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
