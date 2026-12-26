// ID card front/back face switch with slide transition.
// Equivalent of .edumidfx-card-face / .edumidfx-card-switch.
//
// The prototype flips faces by sliding left/right with opacity
// (`student_app_hermes.html:2689` → `.idcard.show-back`):
//   .ic-face { transition:opacity .3s ease, transform .3s ease; }
//   .ic-face.back { transform:translateX(8px); }
//   .show-back .ic-face.front { opacity:0; transform:translateX(-8px); }
//   .show-back .ic-face.back { opacity:1; transform:translateX(0); }
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import 'edumid_motion_theme.dart';

/// Switch between front and back card faces with a slide transition.
/// Outgoing face slides left and fades out; incoming face slides right from
//  an 8px offset and fades in — matching the prototype exactly.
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
    if (mp.off) return showFront ? front : back;

    final offset = Tween<Offset>(begin: Offset.zero, end: const Offset(-0.12, 0));
    final incoming = Tween<Offset>(begin: const Offset(0.12, 0), end: Offset.zero);

    return AnimatedSwitcher(
      duration: duration,
      transitionBuilder: (child, animation) {
        final isShowingFront = child == front;
        final slide = isShowingFront ? offset : incoming;
        final fade = Tween<double>(begin: 0.0, end: 1.0).animate(animation);
        return AnimatedBuilder(
          animation: animation,
          builder: (_, inner) {
            return Opacity(
              opacity: fade.value,
              child: Transform.translate(
                offset: slide.evaluate(animation),
                child: inner,
              ),
            );
          },
          child: child,
        );
      },
      layoutBuilder: (current, previous) => Stack(
        alignment: Alignment.center,
        children: [...previous, if (current != null) current],
      ),
      child: KeyedSubtree(
        key: ValueKey<bool>(showFront),
        child: showFront ? front : back,
      ),
    );
  }
}
