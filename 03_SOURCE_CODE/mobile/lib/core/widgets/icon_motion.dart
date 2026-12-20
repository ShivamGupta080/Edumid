// Animated icons: exact ports of the prototype's hmIc* CSS keyframes. Wrap any Icon / SvgPicture.
import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';

enum IconMotionKind { float, stamp, shake, sway, pulse, drive, spin, wiggle, pop }

/// Same routing as the prototype CSS ([data-act]/[data-nav] rules). `key` = route or action name.
/// Default for dashboard stat icons = float. Active bottom-nav icon = pop. Quick-card press = wiggle.
IconMotionKind motionForKey(String key) {
  final k = key.toLowerCase();
  if (k.contains('proof')) return IconMotionKind.stamp;
  if (k.contains('complaint')) return IconMotionKind.shake;
  if (k.contains('project')) return IconMotionKind.sway;
  if (k.contains('deliver') || k.contains('order')) return IconMotionKind.drive;
  if (k.contains('reprint')) return IconMotionKind.spin;
  if (k.contains('attend') || k.contains('data') || k.contains('social')) return IconMotionKind.pulse;
  return IconMotionKind.float;
}

const _r = math.pi / 180;
class _P { const _P({this.rot = 0, this.s = 1, this.dx = 0, this.dy = 0});
  final double rot, s, dx, dy; }
class _K { const _K(this.t, this.p); final double t; final _P p; }
class _Spec { const _Spec(this.ms, this.k, {this.linear = false}); final int ms; final List<_K> k; final bool linear; }

const _specs = <IconMotionKind, _Spec>{
  IconMotionKind.float: _Spec(3600, [_K(0, _P()), _K(.5, _P(dy: -3)), _K(1, _P())]),
  IconMotionKind.stamp: _Spec(3400, [_K(0, _P()), _K(.68, _P()), _K(.78, _P(s: 1.32, rot: -10 * _r)),
      _K(.88, _P(s: .92)), _K(.94, _P(s: 1.04)), _K(1, _P())]),
  IconMotionKind.shake: _Spec(4000, [_K(0, _P()), _K(.78, _P()), _K(.82, _P(rot: -16 * _r)),
      _K(.86, _P(rot: 14 * _r)), _K(.90, _P(rot: -10 * _r)), _K(.94, _P(rot: 7 * _r)), _K(1, _P())]),
  IconMotionKind.sway: _Spec(3600, [_K(0, _P(rot: -9 * _r)), _K(.5, _P(rot: 9 * _r, dy: -2)), _K(1, _P(rot: -9 * _r))]),
  IconMotionKind.pulse: _Spec(2400, [_K(0, _P()), _K(.5, _P(s: 1.18)), _K(1, _P())]),
  IconMotionKind.drive: _Spec(4200, [_K(0, _P(dx: -1.35)), _K(.25, _P()), _K(.78, _P()), _K(1, _P(dx: 1.35))]),
  IconMotionKind.spin: _Spec(5000, [_K(0, _P()), _K(1, _P(rot: 2 * math.pi))], linear: true),
  IconMotionKind.wiggle: _Spec(700, [_K(0, _P()), _K(.25, _P(rot: -14 * _r, s: 1.1)), _K(.5, _P(rot: 12 * _r, s: 1.1)),
      _K(.75, _P(rot: -6 * _r)), _K(1, _P())]),
  IconMotionKind.pop: _Spec(2800, [_K(0, _P()), _K(.5, _P(s: 1.14, dy: -1)), _K(1, _P())]),
};

_P _eval(_Spec sp, double t) {
  final k = sp.k;
  for (var i = 0; i < k.length - 1; i++) {
    if (t <= k[i + 1].t) {
      var u = (t - k[i].t) / (k[i + 1].t - k[i].t);
      if (!sp.linear) u = Curves.easeInOut.transform(u.clamp(0.0, 1.0));
      final a = k[i].p, b = k[i + 1].p;
      double l(double x, double y) => x + (y - x) * u;
      return _P(rot: l(a.rot, b.rot), s: l(a.s, b.s), dx: l(a.dx, b.dx), dy: l(a.dy, b.dy));
    }
  }
  return k.last.p;
}

class IconMotion extends StatefulWidget {
  const IconMotion({super.key, required this.kind, required this.child, this.playToken = 0});
  final IconMotionKind kind;
  final Widget child;
  /// For IconMotionKind.wiggle: change this value (e.g. on tap) to play the wiggle once.
  final int playToken;
  @override
  State<IconMotion> createState() => _IconMotionState();
}

class _IconMotionState extends State<IconMotion> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: Duration(milliseconds: _spec.ms));
  _Spec get _spec => _specs[widget.kind]!;
  bool get _once => widget.kind == IconMotionKind.wiggle;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final mp = MotionProfile.of(context);       // Ultra / OS reduce-motion: static icons
    if (!mp.iconLoops) { _c.stop(); _c.value = 0; }
    else if (!_once && !_c.isAnimating) { _c.repeat(); }
  }

  @override
  void didUpdateWidget(IconMotion old) {
    super.didUpdateWidget(old);
    if (_once && old.playToken != widget.playToken && !MotionProfile.of(context).off) _c.forward(from: 0);
  }

  @override
  void dispose() { _c.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    final drive = widget.kind == IconMotionKind.drive;
    Widget w = AnimatedBuilder(
      animation: _c,
      child: widget.child,
      builder: (_, child) {
        final p = _eval(_spec, _c.value);
        Widget x = Transform.scale(scale: p.s, child: child);
        x = Transform.rotate(angle: p.rot, child: x);
        x = Transform.translate(offset: Offset(0, p.dy), child: x);
        return drive ? FractionalTranslation(translation: Offset(p.dx, 0), child: x) : x;
      },
    );
    if (drive) w = ClipRect(child: w);
    return RepaintBoundary(child: w);
  }
}
