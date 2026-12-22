// ID card front/back face switch with 3D flip.
// Equivalent of .edumidfx-card-face / .edumidfx-card-switch.
//
// The prototype flips the whole `.idcard` on its Y axis when the side changes
// (`student_app_hermes.html:2689` → `.idcard.show-back`), so the outgoing face
// turns away and the incoming face turns in.
import 'dart:math' as math;

import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import 'edumid_motion_theme.dart';

/// Switch between front and back card faces with a 3D flip animation.
class EdumidCardSwitch extends StatelessWidget {
  const EdumidCardSwitch({
    super.key,
    required this.front,
    required this.back,
    required this.showFront,
    this.duration = EdumidMotion.emphasis,
  });

  final Widget front;
  final Widget back;
  final bool showFront;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    // AnimatedSwitcher only animates when the child's key changes — the two
    // card faces are the same widget TYPE, so without an explicit key the
    // switch never ran and the face just popped.
    final face = KeyedSubtree(
      key: ValueKey<bool>(showFront),
      child: showFront ? front : back,
    );
    if (mp.off) return face;
    return AnimatedSwitcher(
      duration: duration,
      transitionBuilder: (child, animation) {
        final turn =
            Tween<double>(begin: math.pi / 2, end: 0).animate(animation);
        return AnimatedBuilder(
          animation: turn,
          builder: (_, inner) => Transform(
            alignment: Alignment.center,
            transform: Matrix4.identity()
              ..setEntry(3, 2, 0.0015)
              ..rotateY(turn.value),
            child: inner,
          ),
          child: child,
        );
      },
      layoutBuilder: (current, previous) => Stack(
        alignment: Alignment.center,
        children: [...previous, if (current != null) current],
      ),
      child: face,
    );
  }
}
