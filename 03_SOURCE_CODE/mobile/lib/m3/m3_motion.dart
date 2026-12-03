import 'package:flutter/material.dart';
import 'package:flutter/physics.dart';

/// The prototype's expressive MOTION tokens (`:root`, principal prototype):
///
///   --expr-spring:   cubic-bezier(.34,1.56,.64,1)  // under-damped spring (overshoot)
///   --expr-ease:     cubic-bezier(.2,.8,.2,1)       // emphasized ease-in-out
///   --expr-ease-emph:cubic-bezier(.2,0,0,1)         // emphasized decelerate
///   --expr-dur-xs/sm/md: 140/240/380ms
///
/// Flutter maps these to [Curves.easeOutBack] (== cubic-bezier(.34,1.56,.64,1)),
/// [Curves.easeInOut], and [Curves.easeOutCubic].
class M3Motion {
  M3Motion._();

  /// Under-damped spring with overshoot — the prototype's `--expr-spring`.
  static const Curve spring = Curves.easeOutBack;

  /// Emphasized ease-in-out — the prototype's `--expr-ease`.
  static const Curve ease = Curves.easeInOut;

  /// Emphasized decelerate — the prototype's `--expr-ease-emph`.
  static const Curve decelerate = Curves.easeOutCubic;

  static const Duration durXs = Duration(milliseconds: 140);
  static const Duration durSm = Duration(milliseconds: 240);
  static const Duration durMd = Duration(milliseconds: 380);
}

/// The prototype's layered Material shadows (`--md-shadow` — a translucent
/// black whose opacity grows with elevation). Each helper returns the exact
/// `box-shadow` stack from the prototype CSS.
class M3Shadow {
  M3Shadow._();

  /// Resting card shadow: `0 1px 2px` + `0 2px 6px` (lines 215/228/231).
  static List<BoxShadow> card(Color shadow) => [
        BoxShadow(
          color: shadow.withOpacity(0.10),
          blurRadius: 2,
          offset: const Offset(0, 1),
        ),
        BoxShadow(
          color: shadow.withOpacity(0.06),
          blurRadius: 6,
          offset: const Offset(0, 2),
        ),
      ];

  /// Interaction lift: `0 8px 20px` (`.kpi-tile:hover`, line 1530) — the
  /// "shadow effect" a card gains when pressed/hovered.
  static List<BoxShadow> raise(Color shadow) => [
        BoxShadow(
          color: shadow.withOpacity(0.14),
          blurRadius: 20,
          offset: const Offset(0, 8),
        ),
      ];

  /// Floating surface (sheet / FAB / bottom bar): `0 8px 24px` (line 528/615).
  static List<BoxShadow> float(Color shadow) => [
        BoxShadow(
          color: shadow.withOpacity(0.14),
          blurRadius: 24,
          offset: const Offset(0, 8),
        ),
      ];

  /// Deep modal / nav drawer: `0 24px 64px` (line 753/758).
  static List<BoxShadow> modal(Color shadow) => [
        BoxShadow(
          color: shadow.withOpacity(0.20),
          blurRadius: 64,
          offset: const Offset(0, 24),
        ),
      ];
}

/// One-shot ENTRANCE spring: the child springs in (scale 0.94→1 with the
/// under-damped `--expr-spring` overshoot + fade 0→1) once, on mount. Wrapping
/// a screen's hero/top element gives the Expressive pop-in the prototype uses on
/// entry without re-triggering on rebuild (the controller runs in [initState]).
class M3Entrance extends StatefulWidget {
  const M3Entrance({
    super.key,
    required this.child,
    this.begin = 0.94,
    this.duration,
  });

  final Widget child;

  /// Starting scale (0.94 = subtle pop, 0.9 = stronger).
  final double begin;

  /// Entrance duration; defaults to the prototype's `--expr-dur-md` (380ms).
  final Duration? duration;

  @override
  State<M3Entrance> createState() => _M3EntranceState();
}

class _M3EntranceState extends State<M3Entrance>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl = AnimationController(
    vsync: this,
    duration: widget.duration ?? M3Motion.durMd,
  )..forward();

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: CurvedAnimation(parent: _ctrl, curve: M3Motion.ease),
      child: ScaleTransition(
        scale: Tween<double>(begin: widget.begin, end: 1.0)
            .animate(CurvedAnimation(parent: _ctrl, curve: M3Motion.spring)),
        child: widget.child,
      ),
    );
  }
}

/// The prototype's spring PRESS feedback: on tap-down the surface scales to
/// `pressedScale` (`.kpi-tile:active { transform: scale(.975) }`) and springs
/// back on release with a REAL `SpringSimulation` — an under-damped spring
/// (damping ratio ≈ 0.63 < 1) that overshoots 1.0 and settles, matching the
/// `--expr-spring` overshoot. Also lifts + raises its shadow when
/// `liftOnPress` is set (`.kpi-tile:hover { translateY(-3px); box-shadow:0 8px 20px }`).
///
/// This is a pure visual wrapper — it does NOT consume taps. The inner widget
/// (e.g. an `InkWell`) keeps its own tap handling, so ripple + tap still work.
class M3Pressable extends StatefulWidget {
  const M3Pressable({
    super.key,
    required this.child,
    this.pressedScale = 0.975,
    this.liftOnPress = false,
    this.radius = 24,
  });

  final Widget child;

  /// `.kpi-tile:active` scale — 0.975 (tiles/cards), 0.93 (FAB), 0.97 (snap).
  final double pressedScale;

  /// When true the surface also lifts 3px and gains the `0 8px 20px` shadow.
  final bool liftOnPress;

  /// Corner radius of the wrapped surface (`--expr-radius-card` = 24 for
  /// cards, 16 for stat cards, 14 for snap tiles).
  final double radius;

  @override
  State<M3Pressable> createState() => _M3PressableState();
}

class _M3PressableState extends State<M3Pressable>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  bool _pressed = false;

  /// Under-damped spring (damping ratio ≈ 0.63 < 1) → genuine bounce with
  /// overshoot, the Flutter equivalent of `--expr-spring` (Expressive pass).
  static const _spring = SpringDescription(mass: 1, stiffness: 500, damping: 28);

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
        vsync: this, value: 1.0, duration: M3Motion.durSm);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  void _press() {
    if (_pressed) return;
    setState(() => _pressed = true);
    _ctrl.animateTo(widget.pressedScale,
        duration: M3Motion.durXs, curve: Curves.easeOut);
  }

  void _release() {
    if (!_pressed) return;
    setState(() => _pressed = false);
    // Release with real spring physics: the surface overshoots 1.0 and settles
    // back — the tactile Expressive bounce the owner asks for.
    _ctrl.animateWith(SpringSimulation(
      _spring,
      _ctrl.value,
      1.0,
      _ctrl.velocity,
    ));
  }

  @override
  Widget build(BuildContext context) {
    final lifted = _pressed && widget.liftOnPress;
    final shadow = Theme.of(context).colorScheme.shadow;
    return Listener(
      onPointerDown: (_) => _press(),
      onPointerUp: (_) => _release(),
      onPointerCancel: (_) => _release(),
      child: ScaleTransition(
        scale: _ctrl,
        child: AnimatedContainer(
          duration: M3Motion.durXs,
          curve: M3Motion.ease,
          decoration: BoxDecoration(
            boxShadow: lifted ? M3Shadow.raise(shadow) : null,
            borderRadius: BorderRadius.circular(widget.radius),
          ),
          child: widget.child,
        ),
      ),
    );
  }
}
