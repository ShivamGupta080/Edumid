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

  /// Low is the MID-RANGE tier: it must still visibly animate (icon loops, a
  /// short count-up, a light stagger, a soft glow). Only Ultra is zero motion.
  bool get off => !enabled || reduce || tier == PerfTier.ultra; // zero motion: no PerfScope (tests/static), reduce-motion, or Ultra tier
  bool get iconLoops => enabled && !off;                        // Full + Low keep icon animations
  bool get scrollBar => !off;
  bool get countUp => !reduce && tier != PerfTier.ultra;        // short count-up on Low
  bool get stagger => !reduce && tier != PerfTier.ultra;        // light stagger on Low
  bool get aurora => !reduce && tier != PerfTier.ultra;          // Full + Low (light drift on Low)
  bool get blur => tier != PerfTier.ultra;                       // BackdropFilter on Full + Low
  bool get glow => !off;                                        // soft glow on Full + Low
  bool get confetti => !reduce && tier == PerfTier.full;        // Full only
  bool get flatSurfaces => tier == PerfTier.ultra;              // no shadows, hairline borders
  SplashStyle get splash => off ? (reduce || tier == PerfTier.ultra ? SplashStyle.none : SplashStyle.brief)
      : (tier == PerfTier.full ? SplashStyle.full : SplashStyle.brief);

  Duration d(int ms) => off ? Duration.zero : Duration(milliseconds: ms);

  /// Low runs the same motion shorter (count-up 650 ms -> 420 ms, stagger
  /// ~60% of Full) so a mid-range phone still feels alive without the jank.
  Duration dScaled(int ms) => off
      ? Duration.zero
      : Duration(milliseconds: tier == PerfTier.full ? ms : (ms * 0.65).round());

  Curve get ease => off ? Curves.linear : const Cubic(.2, .8, .2, 1);
  Curve get spring => off ? Curves.linear : const Cubic(.34, 1.56, .64, 1);
}
