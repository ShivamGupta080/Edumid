// EdumID Motion System v2 — Flutter translation of the CSS specification
// in Downloads/edumid-ui-effects-v2-hermes.zip.
//
// Centralized duration/curve tokens. Widgets never hardcode values; they ask
// this class. Respects MotionProfile (device capability + user Settings tier).

import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import '../perf/perf_governor.dart';

/// Centralized motion tokens (from EDUMID UI Effects v2).
class EdumidMotion {
  const EdumidMotion._();

  /// Instant: tap highlight / micro feedback.
  static const Duration instant = Duration(milliseconds: 90);
  /// Fast: button press, toggle, small state change.
  static const Duration fast = Duration(milliseconds: 140);
  /// Standard: card hover, sheet/snackbar entrance, progress change.
  static const Duration standard = Duration(milliseconds: 240);
  /// Screen: route entry, new page reveal.
  static const Duration screen = Duration(milliseconds: 380);
  /// Emphasis: spring pop, hero reveal, ID-card flip.
  static const Duration emphasis = Duration(milliseconds: 520);
  /// List stagger between consecutive children.
  static const Duration stagger = Duration(milliseconds: 45);
  /// Prototype stagger step: `calc(var(--i)*50ms)` — used by the new
  /// Edumid* cards on the student dashboard.
  static const Duration exprStagger = Duration(milliseconds: 50);

  static const Curve easeStandard = Curves.easeInOut;   // cubic-bezier(.2,.8,.2,1)
  static const Curve easeEmphasized = Curves.decelerate; // cubic-bezier(.2,0,0,1)
  static const Curve easeSpring = Curves.elasticIn;      // spring/overshoot
  /// Expressive spring from the prototype: `cubic-bezier(.32,1.7,.6,1)`.
  static const Curve exprSpring = Cubic(0.32, 1.7, 0.6, 1);
  static const Curve easeDecelerate = Curves.decelerate;

  /// Radius constants.
  static const double radiusCard = 24;
  static const double radiusSheet = 28;
  static const double radiusDialog = 28;
  static const double radiusPill = 999;

  /// Return zero duration if animations are off (reduced motion / Ultra tier).
  static Duration of(BuildContext context, Duration base) {
    final mp = MotionProfile.of(context);
    if (mp.off) return Duration.zero;
    if (mp.tier == PerfTier.low) {
      // Low tier runs the same motion shorter (~65% of full).
      return Duration(milliseconds: (base.inMilliseconds * 0.65).round());
    }
    return base;
  }

  /// Curve, respecting reduced motion.
  static Curve curve(BuildContext context, Curve base) {
    final mp = MotionProfile.of(context);
    return mp.off ? Curves.linear : base;
  }
}
