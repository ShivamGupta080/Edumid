// Screen entrance: FadeTransition + SlideTransition with spring curve.
// Equivalent of .edumidfx-enter / @keyframes edumidfx-screen-enter.
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import 'edumid_motion_theme.dart';

/// Wrap a newly shown screen root so it fades + rises on route entry.
class EdumidScreenEnter extends StatefulWidget {
  const EdumidScreenEnter({
    super.key,
    required this.child,
    this.duration = EdumidMotion.screen,
    this.delay = Duration.zero,
    this.onEnd,
  });

  final Widget child;
  final Duration duration;
  final Duration delay;
  final VoidCallback? onEnd;

  @override
  State<EdumidScreenEnter> createState() => _EdumidScreenEnterState();
}

class _EdumidScreenEnterState extends State<EdumidScreenEnter>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c;
  late final Animation<double> _opacity;
  late final Animation<Offset> _offset;

  @override
  void initState() {
    super.initState();
    // NOTE: `MotionProfile.of(context)` / `EdumidMotion.curve(context)` must NOT
    // be called here — both depend on inherited widgets (PerfScope, MediaQuery)
    // and touching them before initState completes throws. The controller always
    // runs with the nominal duration; build() returns the child unwrapped when
    // the profile says zero-motion.
    _c = AnimationController(
        vsync: this, duration: widget.duration + widget.delay);
    _opacity = Tween<double>(begin: 0.0, end: 1.0)
        .animate(CurvedAnimation(parent: _c, curve: Curves.easeOutCubic));
    _offset = Tween<Offset>(begin: const Offset(0, 0.14), end: Offset.zero)
        .animate(CurvedAnimation(
            parent: _c, curve: const Cubic(.34, 1.56, .64, 1)));
    _c.forward().whenComplete(() => widget.onEnd?.call());
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    if (mp.off) return widget.child;
    return FadeTransition(
      opacity: _opacity,
      child: SlideTransition(position: _offset, child: widget.child),
    );
  }
}

/// Container variant: apply entrance delay to direct children.
class EdumidStaggered extends StatelessWidget {
  const EdumidStaggered({
    super.key,
    required this.children,
    this.stagger = EdumidMotion.stagger,
    this.duration = EdumidMotion.standard,
  });

  final List<Widget> children;
  final Duration stagger;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    if (mp.off) return Column(children: children);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: List.generate(children.length, (i) {
        return EdumidScreenEnter(
          duration: duration,
          delay: Duration(milliseconds: (stagger.inMilliseconds * i).round()),
          child: children[i],
        );
      }),
    );
  }
}

/// Entrance for nav-active selection pop (scale down then up).
class EdumidNavActive extends StatefulWidget {
  const EdumidNavActive({super.key, required this.child, this.duration = EdumidMotion.standard});

  final Widget child;
  final Duration duration;

  @override
  State<EdumidNavActive> createState() => _EdumidNavActiveState();
}

class _EdumidNavActiveState extends State<EdumidNavActive>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c;
  late final Animation<double> _scale;

  @override
  void initState() {
    super.initState();
    // No inherited-widget reads here (see _EdumidScreenEnterState.initState).
    _c = AnimationController(vsync: this, duration: widget.duration);
    _scale = Tween<double>(begin: 0.92, end: 1.0).animate(
        CurvedAnimation(parent: _c, curve: const Cubic(.34, 1.56, .64, 1)));
    _c.forward();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    if (mp.off) return widget.child;
    return ScaleTransition(scale: _scale, child: widget.child);
  }
}
