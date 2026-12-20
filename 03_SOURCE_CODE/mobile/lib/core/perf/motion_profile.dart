// One place that decides WHAT may animate. Widgets never check device specs; they ask this.
import 'package:flutter/material.dart';
import 'perf_governor.dart';

enum SplashStyle { full, brief, none }

class MotionProfile {
  const MotionProfile(this.tier, {this.reduce = false, this.enabled = true});
  final PerfTier tier;
  final bool reduce; // OS "remove animations" setting

  /// True only when a real [PerfScope] is mounted above the widget. Widget
  /// tests and previews mount screens standalone, so they render static icons
  /// (an endless looping controller would also hang `pumpAndSettle`).
  final bool enabled;

  static MotionProfile of(BuildContext c) {
    final gov = PerfScope.maybeOf(c);
    return MotionProfile(
      gov?.tier ?? PerfTier.full,
      reduce: MediaQuery.maybeDisableAnimationsOf(c) ?? false,
      enabled: gov != null,
    );
  }

  bool get off => reduce || tier == PerfTier.ultra;          // zero motion
  bool get iconLoops => enabled && !off;                       // Full + Low keep icon animations
  bool get scrollBar => !off;
  bool get countUp => !reduce && tier == PerfTier.full;
  bool get stagger => !reduce && tier == PerfTier.full;
  bool get aurora => !reduce && tier == PerfTier.full;
  bool get blur => tier == PerfTier.full;                      // BackdropFilter only in Full
  bool get confetti => !reduce && tier == PerfTier.full;
  bool get flatSurfaces => tier == PerfTier.ultra;             // no shadows, hairline borders
  SplashStyle get splash => off ? (reduce || tier == PerfTier.ultra ? SplashStyle.none : SplashStyle.brief)
      : (tier == PerfTier.full ? SplashStyle.full : SplashStyle.brief);

  Duration d(int ms) => off ? Duration.zero : Duration(milliseconds: ms);
  Curve get ease => off ? Curves.linear : const Cubic(.2, .8, .2, 1);
  Curve get spring => off ? Curves.linear : const Cubic(.34, 1.56, .64, 1);
}
